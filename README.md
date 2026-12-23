# dsh-wujie-canvas（DSH 无界画布插件）

DeepSeek Harness（DSH）插件：在 DSH 中嵌入无界画布页面，提供右侧对话面板、官方语音输入入口，并把 7 个无界画布工具转发给无界画布里的 **画布代理与同步** 插件（`canvas-agent` v2.0.x）执行。

> 版本：1.3.0（薄连接版）。DSH 侧保留界面、工具声明与参数渲染；实际的生图、编辑、视频生成、任务队列和画布节点回写由无界画布插件负责。

## 功能

- **无界画布嵌入页**：通过 DSH 左侧「无界画布」进入；画布页由本机服务器（默认 `127.0.0.1:8294`）提供，读取你本机安装的无界画布前端（`<workbenchRoot>\infinite-canvas\web\dist`），不打包旧版前端快照；`/gateway/*`、`/api/*`、`/v1/*`、`/files/*` 同源代理到本机网关。
- **右侧 DSH 对话面板**：在嵌入页右侧显示当前 DSH 会话、可切换会话、直接发送/停止/清空输入；助手流式输出时自动滚动跟随到底部（监听内容变化并等待排版完成）。
- **官方语音输入**：输入框右侧竖排「发送」+ 圆形麦克风按钮；使用 DSH 官方 `ctx.remote.speech.transcribe`，识别文本自动追加到输入框草稿。
- **无界画布工具（薄转发）**：DSH 模型仍看到与原来一致的 7 个工具，但 `execute` 只向画布插件网关 `POST /api/plugins/canvas-agent/tools/execute` 转发工具名和参数：
  - `wujie_list_models`
  - `wujie_model_schema`
  - `wujie_generate_image`
  - `wujie_edit_image`
  - `wujie_generate_video`
  - `wujie_video_status`
  - `wujie_video_cancel`
- **画布生命周期工具**：`wujie_canvas_status`、`wujie_canvas_deploy_check`、`wujie_canvas_start`（来自 `canvas-host.js`）。

配套的无界画布插件仓库：**wujie-canvas-agent-sync**（`canvas-agent` v2.0.x）。如果无界画布中没有安装/启用该插件，DSH 里的工具会明确提示未找到工具执行接口。

## 安装

1. 在无界画布中安装并启用配套插件 `canvas-agent`（画布代理与同步），版本要求 `>= 2.0.0`。
2. 把本仓库放到本机目录，例如 `D:\plugins\dsh-wujie-canvas`。
3. 以 DSH 插件（bundle）方式安装或链接到 DSH profile。`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`，其中注册 `wujie-bridge` 行。
4. 按你的本机路径修改配置（见下节）；重启/重新加载 DSH 插件后刷新 DSH 页面。
5. 首次使用前在无界画布页面同意一次《使用协议》。插件不会代替你同意，也不会自动启动工作台。

## 配置

`cordis.patch.yml` 中的 `wujie-bridge` 行（本仓库里是脱敏占位值，请填本机实际路径）：

```yaml
- insert:
    - id: wujie-bridge
      name: 'dsh-wujie-bridge'
      config:
        workbenchRoot: ''          # 无界画布安装目录，例如 D:\wujie
        gateway: ''                # 留空自动探测；可填 http://127.0.0.1:8190
        outputDir: ''              # 生成结果保存目录；留空使用系统临时目录/wujie-output
        requestTimeoutMs: 900000   # 同步生图超时
        pollIntervalMs: 2500       # 视频状态轮询间隔
        clientId: ''               # 留空复用最近同意协议的客户端 id
        prefix: /wujie
        launcherPort: 8290
        port: 8294
```

- `workbenchRoot` 用来读取无界画布前端、运行时网关地址和协议同意记录；嵌入页的 `canvasDist` 默认取 `<workbenchRoot>\infinite-canvas\web\dist`。
- 运行前提：本机已安装无界画布工作台（网关 8190、ComfyUI 8188 或实际配置端口等）、DSH `0.3.x`、Node `>=22`，且无界画布页面同意过使用协议。
- 依赖：仅 Node 内置模块；无第三方 npm 依赖。DSH 侧需要启用官方语音输入插件/远程服务才能使用麦克风按钮。
- 生成结果文件的保存目录、工具超时和模型参数以 `workbenchRoot/gateway` 实际可用的无界网关为准；工具执行与任务队列现在由画布插件处理。

## 目录结构

| 文件 | 说明 |
|---|---|
| `index.js` | DSH Host 插件：7 个画布工具（schema + 渲染 + 薄转发）、画布生命周期工具、导出公共配置辅助 |
| `client.js` | DSH 客户端插件：无界画布嵌入页、右侧对话面板、自动滚动、官方语音输入按钮 |
| `canvas-host.js` | 本机画布服务器（8294 等）和生命周期工具，来源于 MIT 的 `dsh-wujie-canvas` 并适配 DSH 0.3.x |
| `cordis.patch.yml` | DSH bundle 配置示例（仓库中为脱敏占位） |
| `locale/`、`icon.svg` | 插件语言/图标 |
| `test/smoke.mjs` | 仅供手工冒烟测试，不随运行路径自动加载 |
| `LICENSE` / `LICENSE-wujie-canvas` / `NOTICE-wujie-canvas.md` | 本项目与上游派生部分许可说明 |

## 开发说明

- DSH 侧不直接调用 `/v1/images/*`、`/v1/videos*`，只通过画布插件网关的 `/api/plugins/canvas-agent/tools/execute` 执行，使同一套工具能力可以被 DSH、本地其他浏览器或后续 Pi Agent 等外部调用方复用。
- 旧业务实现暂时以未调用代码保留在 `index.js` 内，便于回滚；实际 `register()` 已用转发包装覆盖 `execute`。
- 所有更改前请备份本机 DSH profile、无界画布插件目录和数据目录。工具调用不会自动提交到外部平台。

## 许可与来源

- 本插件代码：MIT（见 `LICENSE`）。
- `client.js`、`canvas-host.js` 的 UI/本机服务器部分衍生自 MIT 许可的 [1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas) v0.3.2，并按 DSH 0.3.x API 适配；详见 `LICENSE-wujie-canvas` 与 `NOTICE-wujie-canvas.md`。
- 无界画布前端、ComfyUI、模型及用户数据不在本仓库中，也不随本仓库分发。
