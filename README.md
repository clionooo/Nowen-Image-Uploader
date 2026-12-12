# Nowen 通用图床上传插件

一个 [Nowen Note](https://github.com/cropflre/nowen-note) 图片上传插件：在笔记中粘贴、拖拽或插入图片时，自动把图片二进制上传到自定义图床，并把正文中的图片替换为图床返回的链接。行为参考 Obsidian 的 PastePic 插件。

插件本身不绑定任何图床服务，接口地址、字段名、认证、返回结构都在设置页填写，适用于自建或公共的绝大多数图床。

## 前置要求

- Nowen Note 版本 `>=1.6.5`（图片上传处理器扩展点是 1.6.5 引入的）
- 一个接受 `multipart/form-data` 上传、返回图片 URL 的图床接口

## 安装

1. 在 Nowen：设置 → 插件 → 安装插件 → 上传 `.nowen-plugin` 包。
2. 进入插件设置，填写上传接口相关参数（见下）。
3. 设置 → 插件 → 图片上传处理器 → 切换到「图床（自动上传并替换）」。

之后在富文本 / Markdown 中粘贴、拖拽、插入图片都会自动上传并换成图床链接。

## 设置项

| 设置项 | 说明 | 默认值 |
|---|---|---|
| 上传接口 URL (endpoint) | 图床上传接口完整地址，留空需手动填写 | 空 |
| 文件表单字段名 (fieldName) | multipart 文件字段名 | `image` |
| 图片 URL 路径 (urlJsonPath) | 返回 JSON 中图片链接的点号路径，数组用数字下标；留空自动探测 | `items.0.url` |
| 图片标签 (tagNames) | 可选，需图床支持 | 空 |
| 使用 API Token 连接凭证 | 开启后通过连接以自定义请求头注入 Token | 开启 |

### 认证

插件通过 Nowen 的 `api-key-header` 连接注入认证头，**Token 不明文写进插件设置**。默认请求头名为 `Auth-Token`；如果你的图床用的是别的头名（如 `Authorization: Bearer xxx`），在 `manifest.json` 的 `connections[0].headerName` 处修改后重新打包。

## 返回格式

`index.js` 会自动尝试以下常见结构（按优先级）：

- `items[0].url` / `items[0].link`
- `data.items[0].url` / `data.links.url` / `data.url`
- 顶层 `url` / `link`
- 纯文本 URL

也支持图床用 `success:false` + `errors` 表达失败的情况。

## 从源码打包

把 `manifest.json` 和 `index.js` 放进同一目录，打成 zip 后把扩展名改为 `.nowen-plugin`，确保两个文件在压缩包**根目录**：

```bash
zip -r nowen-image-uploader.nowen-plugin manifest.json index.js
```

## License

MIT
