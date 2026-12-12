/*
 * 通用图床上传器 — Nowen Note 图片上传处理器
 * 参考 Obsidian PastePic 行为：粘贴/拖拽/插入图片时自动上传，
 * 由宿主机将正文中的本地图片替换为图床返回的 URL。
 *
 * 图床接口：POST {endpoint}  multipart/form-data
 *   - 文件字段名由设置 fieldName 指定（默认 image）
 *   - 认证通过 manifest 中的 api-key-header Connection 以请求头注入
 *   - 响应支持常见 JSON 结构（items[0].url / data.url / url 等）或纯文本 URL
 */

/** 按点号路径读取对象值，支持 items.0.url 这类数组下标。 */
function readPath(obj, dotPath) {
  if (!obj || typeof obj !== "object") return undefined;
  return String(dotPath || "")
    .split(".")
    .filter(Boolean)
    .reduce((acc, key) => (acc && typeof acc === "object" ? acc[key] : undefined), obj);
}

/** 将可能的 URL 值规整为 http(s) 字符串，否则返回空串。 */
function normalizeUrl(value) {
  if (typeof value !== "string") return "";
  const url = value.trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

/** 从图床响应中提取图片 URL，按优先级尝试多种常见结构。 */
function extractUrl(payload, configuredPath) {
  const candidates = [
    configuredPath ? readPath(payload, configuredPath) : undefined,
    readPath(payload, "items.0.url"),
    readPath(payload, "items.0.link"),
    readPath(payload, "data.items.0.url"),
    readPath(payload, "data.links.url"),
    readPath(payload, "data.url"),
    readPath(payload, "url"),
    readPath(payload, "link"),
  ];
  for (const candidate of candidates) {
    const url = normalizeUrl(candidate);
    if (url) return url;
  }
  // 部分图床直接返回纯文本 URL
  if (typeof payload === "string") {
    return normalizeUrl(payload);
  }
  return "";
}

/** 从返回体中拼装可读的错误信息。 */
function errorMessage(payload, response) {
  const parts = [];
  const message = readPath(payload, "message") || readPath(payload, "error") || readPath(payload, "msg");
  if (message) parts.push(String(message));
  const errors = readPath(payload, "errors");
  if (Array.isArray(errors) && errors.length) {
    parts.push(errors.map((e) => (typeof e === "string" ? e : readPath(e, "message") || readPath(e, "error") || JSON.stringify(e))).join("; "));
  }
  if (!parts.length && response && response.status) {
    parts.push(`HTTP ${response.status}`);
  }
  return parts.join(" — ") || "图床返回失败，且未提供错误信息";
}

globalThis.__nowenPluginModule = {
  actions: {
    async "upload-image"({ input, nowen }) {
      const settings = input.settings || {};

      const endpoint = String(settings.endpoint || "").trim();
      if (!endpoint) {
        throw new Error("请先在插件设置中填写上传接口 URL（endpoint）");
      }

      const fieldName = String(settings.fieldName || "image").trim() || "image";
      const configuredPath = String(settings.urlJsonPath || "").trim();

      const fetchArgs = {
        url: endpoint,
        method: "POST",
        headers: { Accept: "application/json" },
        multipartFile: {
          handle: input.uploadHandle,
          fieldName,
          filename: input.filename,
          contentType: input.mimeType,
        },
      };

      // API Token 通过 Connection 以请求头自动注入，沙箱内不接触明文密钥
      if (settings.useAuthConnection !== false) {
        fetchArgs.connection = "pichost-token";
      }

      // 部分图床接受标签字段（JSON 数组或逗号分隔字符串）
      const tagNames = String(settings.tagNames || "").trim();
      if (tagNames) {
        fetchArgs.multipartFile.extraFields = { tagNames };
      }

      const response = await nowen.external.fetch(fetchArgs);

      let payload;
      if (typeof response.body === "string") {
        try {
          payload = JSON.parse(response.body);
        } catch {
          // 非 JSON：可能是纯文本 URL
          payload = response.body;
        }
      } else {
        payload = response.body;
      }

      // 先判定业务层面的失败（部分图床用 success:false + errors）
      const successFlag = readPath(payload, "success");
      if (successFlag === false) {
        throw new Error(`上传失败：${errorMessage(payload, response)}`);
      }
      if (response.ok === false || (response.status && (response.status < 200 || response.status >= 300))) {
        throw new Error(`图床返回错误状态码 ${response.status || "未知"}：${errorMessage(payload, response)}`);
      }

      const url = extractUrl(payload, configuredPath);
      if (!url) {
        throw new Error("未能从图床响应中解析到图片 URL，请检查「图片 URL 路径」设置是否正确，或查看图床是否允许匿名上传");
      }

      return {
        url,
        filename: input.filename,
        alt: input.filename,
      };
    },
  },
};