# dsh-wujie-canvas（DSH 无界画布插件）

DeepSeek Harness（DSH）插件：在 DSH 中嵌入本机无界画布工作台，为画布内的内置创作助手提供 DSH 模型桥接，并把 **15 个 `wujie_*` 工具**薄转发给无界画布里的 **画布代理与同步** 插件（`canvas-agent`，当前验证版本 **v2.6.1**）执行；另提供 3 个本机画布生命周期工具。

> 版本：**1.7.1**。
> - 1.7.1：移除工具栏的「新窗口」按钮（原本只是打开独立的 `/wujie/` 页面），嵌入页现在只保留启动/刷新/全屏、状态条与离线启动封面。
> - 1.7.0：**移除旧的自定义右侧「DSH 对话」面板**、会话切换、消息折叠（工具调用 / 系统提醒 / Mnemon 快照）和官方语音输入按钮；DSH 侧栏只保留「无界画布」入口与嵌入页工具栏。画布内对话统一使用 `canvas-agent` 的内置创作助手，不再出现两套聊天界面。
> - 1.6.4：内置画布助手新增 `/__assistant/models`，可在画布助手里选择 DSH 可用模型（只影响画布助手）。
> - 1.6.3：新增本机 8294 同源的 `/__assistant/config`、`/__assistant/chat` DSH 模型桥，画布助手无需填写 API Key 即可使用 DSH 模型。

## 来源与致谢

本项目源自 **[1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas)**（v0.3.2，MIT License）——把无界画布带入 DeepSeek Harness 的原创 DSH 插件项目。

衷心感谢原作者 **[GitHub @1314521gjy](https://github.com/1314521gjy)** 以及上游项目的所有贡献者：你们完成了最初的设计、DSH 插件骨架、嵌入画布与本机服务等基础工作并选择以 MIT 许可开源，本项目才能在此基础上继续演进。上游的原创思路与开源贡献应得到完整认可；本仓库是社区衍生/适配版本，并非上游官方仓库，与上游的差异由本仓库维护者负责。

上游版权与许可文本原样保留在 [`LICENSE-wujie-canvas`](LICENSE-wujie-canvas)；本仓库的派生范围、修改与第三方声明见 [`NOTICE-wujie-canvas.md`](NOTICE-wujie-canvas.md)。

## 功能

- **无界画布嵌入页**：通过 DSH 左侧「无界画布」进入；画布页由本机服务器（默认 `127.0.0.1:8294`）提供，读取你本机安装的无界画布前端（`<workbenchRoot>\infinite-canvas\web\dist`），不打包旧版前端快照；`/gateway/*`、`/api/*`、`/v1/*`、`/files/*` 同源代理到本机网关。
- **DSH 模型直连（1.6.3 起，1.6.4 增加模型选择）**：嵌入画布的内置创作助手会自动发现同源 `/__assistant/config`，默认使用 DSH 当前默认模型，并可通过 `/__assistant/models` 列出 DSH 可用模型，在画布助手里按 `provider/model` 选择（只影响画布助手，不修改 DSH 默认或会话模型）；模型调用由本插件通过 DSH `llm` 服务完成，模型凭据不离开 DSH，无需在画布助手设置里填写 Base URL、API Key 或模型名。
- **不再提供 DSH 侧边对话窗口（1.7.0/1.7.1）**：画布嵌入页占满可用区域，不再有右侧 DSH 对话面板、会话下拉、输入框、发送/停止按钮、折叠消息组、麦克风按钮或独立的「新窗口」按钮。画布内的生图、改图、图生视频与对话由 `canvas-agent` 内置创作助手在画布页面内完成；其生成走画布原生 `host.generateNode`，实时预览、进度、结果节点和引用连线都复用无界画布自身流程。本插件原有的右侧面板、折叠、语音与独立窗口相关代码、文案和运行时依赖已删除。
- **无界画布工具（薄转发）**：DSH 模型可看到 15 个 `wujie_*` 转发工具，但 `execute` 只向画布插件网关 `POST /api/plugins/canvas-agent/tools/execute` 转发工具名和参数：
  - `wujie_list_models`
  - `wujie_model_schema`
  - `wujie_generate_image`
  - `wujie_edit_image`
  - `wujie_generate_video`
  - `wujie_video_status`
  - `wujie_video_cancel`
  - `wujie_list_loras`、`wujie_image_upscale`、`wujie_four_view`、`wujie_image_transform`
  - `wujie_video_interpolate`、`wujie_video_upscale`、`wujie_video_frame`、`wujie_video_reference_prepare`
  - 生成工具支持 `loras` 参数（或 `params.loras`）叠加最多 10 个 LoRA。
  - 注意：DSH 模型直接调用这些 `wujie_*` 工具时仍经过网关任务队列（支持画布未打开时先生成、打开后补节点）；画布内置创作助手的生成不经过该队列。
- **画布生命周期工具**：`wujie_canvas_status`、`wujie_canvas_deploy_check`、`wujie_canvas_start`（来自 `canvas-host.js`）。

配套的无界画布插件仓库：**wujie-canvas-agent-sync**。当前推荐并已验证 **`canvas-agent` v2.6.1**；完整 15 个转发工具最低以 v2.0.7 为基线（v2.0.4 新增 8 个适配器，v2.0.6 起支持异步视频后台看门狗，v2.5.0 起网关入口对 `tool-runtime.js`、`video-supervisor.js` 使用带 `?rev=` 的静态导入）。若升级后工具运行时行为仍像旧版，请重启一次无界网关/工作台；画布客户端脚本更新后刷新画布页面。

## 按 DSH 插件 skill 的实现说明

- **包/清单**：package name、bundle patch 行名和 Client factory id 均为 `dsh-wujie-bridge`（仓库名可不同），保持已安装 profile 的链接依赖可用。`exports` 导出 `.`、`./client`、`./locale/*.json`、`./icon`；`files` 包含全部运行时文件、patch、locale、README、LICENSE 与来源说明；`engines.dsh` 为 `>=0.3.0-rc.4`。
- **显示元数据**：`locale/en.json`、`locale/zh.json` 提供 `meta.title` 与 `meta.description`，说明入口位置、功能、依赖、限制和关闭影响；不声明 `meta.detail`，让插件详情页使用本 README。图标 `icon.svg` 为仓库内自绘/已有的资源。
- **宿主/客户端边界**：`index.js` 仍是 DSH Host 插件导出（`name` + `inject` + `apply`，不使用 default export）；slot 注册与 locale 字典通过 `ctx.slots.inject` 管理清理。`client.js` 客户端现在只注入 `slots`、`locale`；旧的 `sessions` 会话面板与 `remote.speech` 语音订阅已随右侧对话窗口一起移除。工具转发接口地址、输出路径和超时均由配置或网关返回驱动。
- **界面合规范围与例外**：skill 建议 DSH 插件页面用原生 React slot 与主题 token，不建议由 Host 提供 HTML 再用 iframe 嵌入。本插件为了保留无界画布工作台和全部画布插件，**画布主体仍是 iframe 加载无界画布前端**（它属于无界画布自己的界面，不接收 DSH 主题/locale，这是已知且有意保留的例外）；DSH 自己实现的工具栏、状态条和离线启动封面使用 DSH 主题 token 和 locale 字典，画布内的创作助手界面与主题属于无界画布。
- **不引入 Harness Client 包**：`client.js` 只通过模块加载器 `require("react")`，不 `require('@deepseek-ai/dsh-client-ui-primitives')` 或其他 Client 包；控件为自绘/自实现。

## 安装

1. 在无界画布中安装并启用配套插件 `canvas-agent`（画布代理与同步），完整工具面要求 `>= 2.0.7`，当前推荐并已验证版本为 **`v2.6.1`**。安装或更新 `canvas-agent` 后如运行时行为仍像旧版，请重启一次无界网关/工作台。
2. 把本仓库放到本机目录，例如 `D:\plugins\dsh-wujie-canvas`，或直接从 GitHub 安装。
3. 以 DSH 插件（bundle）方式安装或链接到 DSH profile。`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`，其中注册 `wujie-bridge` 行。
4. 按你的本机路径修改配置（见下节）；重新加载或重启 DSH 插件后刷新 DSH 页面。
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
        outputDir: ''              # 生成结果保存目录；留空使用系统临时目录
        requestTimeoutMs: 900000   # 同步生图超时
        pollIntervalMs: 2500       # 视频状态轮询间隔
        clientId: ''               # 留空复用最近同意协议的客户端 id
        prefix: /wujie
        launcherPort: 8290
        port: 8294
```

- `workbenchRoot` 用来读取无界画布前端、运行时网关地址和协议同意记录；嵌入页的 `canvasDist` 默认取 `<workbenchRoot>\infinite-canvas\web\dist`。
- 运行前提：本机已安装无界画布工作台（网关 8190、ComfyUI 8188 或实际配置端口等）、DSH `>=0.3.0-rc.4`、Node `>=22`，且无界画布页面同意过使用协议。
- 依赖：仅 Node 内置模块，无第三方 npm 依赖；不再依赖 DSH 官方语音输入服务。
- 生成结果文件的保存目录、工具超时和模型参数以 `workbenchRoot/gateway` 实际可用的无界网关为准；工具执行与任务队列由画布插件处理。

## 目录结构

| 文件 | 说明 |
|---|---|
| `index.js` | DSH Host 插件：15 个 `wujie_*` 薄转发工具声明（7 个基础工具 + 8 个适配器、共享 `wujie-canvas-tools` guidance、参数 schema 与渲染器）、网关发现/协议同意头/转发传输；旧直连业务实现已于 1.6.0 移除 |
| `client.js` | DSH 客户端插件：无界画布嵌入页、工具栏、状态条与离线启动封面、中英文 locale；旧右侧对话面板、消息折叠和语音入口已于 1.7.0 移除 |
| `canvas-host.js` | 本机画布服务器（8294 等）和生命周期工具，来源于 MIT 的 `dsh-wujie-canvas` 并适配 DSH 0.3.x；保留 `/__assistant/*` 助手桥接 |
| `assistant-bridge.js` | 1.6.3 新增、1.6.4 扩展：提供 DSH 模型信息/可用模型列表，把嵌入画布助手的 OpenAI 风格消息/工具调用转换为 DSH `llm` 请求，并流式回收文本与工具调用 |
| `cordis.patch.yml` | DSH bundle 配置示例（仓库中为脱敏占位） |
| `locale/`、`icon.svg` | 插件语言/图标 |
| `test/smoke.mjs`、`test/tools-contract.mjs` | 手工冒烟与静态工具契约测试，不随运行路径自动加载 |
| `LICENSE` / `LICENSE-wujie-canvas` / `NOTICE-wujie-canvas.md` | 本项目与上游派生部分许可说明 |

## 开发说明

- DSH 侧不直接调用 `/v1/images/*`、`/v1/videos*`，只通过画布插件网关的 `/api/plugins/canvas-agent/tools/execute` 执行，使同一套工具能力可以被 DSH、本地其他浏览器或后续外部调用方复用。
- 1.6.0 已物理删除旧的直连工具 `execute` 实现及其专用辅助函数；`index.js` 只保留界面宿主、静态工具声明、渲染器、协议/网关发现与统一的 `POST /api/plugins/canvas-agent/tools/execute` 薄转发。无界画布插件 `canvas-agent` 2.5.0 起对 `tool-runtime.js`、`video-supervisor.js` 使用带 `?rev=` 的静态导入，画布插件入口热重载时会加载对应运行时版本；`toolkit-adapters.js` 等仍可能受模块缓存影响，若升级后行为仍像旧版，请重启一次无界网关/工作台。
- 所有更改前请备份本机 DSH profile、无界画布插件目录和数据目录。工具调用不会自动提交到外部平台。

## 许可与来源

- 本插件代码：MIT（见 `LICENSE`）。
- 上游项目：[1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas) v0.3.2（MIT），感谢原作者 [@1314521gjy](https://github.com/1314521gjy) 与所有贡献者。
- `client.js`、`canvas-host.js` 的 UI/本机服务器部分衍生自该上游项目，并按 DSH 0.3.x API 适配；DSH 0.3.x 适配、工具栏/状态/启动封面、薄转发工具、画布助手 DSH 模型桥接与 canvas-agent 网关集成是本仓库在上游基础上的后续改动。原右侧 DSH 对话面板、消息折叠和语音入口已在 1.7.0 移除。详见 `LICENSE-wujie-canvas` 与 `NOTICE-wujie-canvas.md`。
- 无界画布前端、ComfyUI、模型及用户数据不在本仓库中，也不随本仓库分发。
