# dsh-wujie-canvas（DSH 无界画布插件）

DeepSeek Harness（DSH）插件：在 DSH 中嵌入本机无界画布工作台，提供 DSH 主题右侧对话面板、官方语音输入入口，并把 **15 个 `wujie_*` 工具**薄转发给无界画布里的 **画布代理与同步** 插件（`canvas-agent` v2.1.x，当前验证版本 v2.1.4）执行；另提供 3 个本机画布生命周期工具。

> 版本：1.6.2。1.6.2 修正部署配置示例与诊断提示：profile 的 `cordis.patch.yml` 覆盖项必须指向插件实际注册的 `wujie-bridge` / `dsh-wujie-bridge`，不再使用旧的 `dsh-wujie-canvas`；同时将推荐搭配的 `canvas-agent` 更新为 v2.1.4。运行行为与 1.6.1 相同，无需重新投稿。DSH 侧保留界面、工具声明与参数渲染；实际的生图、编辑、视频生成、工具适配、任务队列和画布节点回写由无界画布插件负责。1.5.1 将 15 个转发工具面向 Agent 的使用说明与 `canvas-agent` 2.0.7 同步；1.5.2 将说明拆成“每个工具 1–2 句短描述 + 一份共享 `wujie-canvas-tools` guidance”；1.5.3 清理过时模型举例；1.6.0 删除已不会再执行的旧直连 `execute` 实现与 27 个失联辅助函数/映射，仅保留插件发现、协议同意头、薄转发、渲染器与画布界面宿主代码；1.6.1 将宿主声明放宽为 `dsh >=0.3.0-rc.4`（已实测 0.3.0-rc.4，仍要求 Node >=22）。当前验证的配套网关插件为 `canvas-agent` v2.1.4（15 个转发工具、共享 guidance 与 `canvas-agent` 2.1.x 实际行为一致；2.1.4 修复全新浏览器/内嵌 WebView 缺少素材仓库时的画布双向同步）。

## 来源与致谢

本项目源自 **[1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas)**（v0.3.2，MIT License）——把无界画布带入 DeepSeek Harness 的原创 DSH 插件项目。

衷心感谢原作者 **[GitHub @1314521gjy](https://github.com/1314521gjy)** 以及上游项目的所有贡献者：你们完成了最初的设计、DSH 插件骨架、嵌入画布与本机服务等基础工作并选择以 MIT 许可开源，本项目才能在此基础上继续演进。上游的原创思路与开源贡献应得到完整认可；本仓库是社区衍生/适配版本，并非上游官方仓库，与上游的差异由本仓库维护者负责。

上游版权与许可文本原样保留在 [`LICENSE-wujie-canvas`](LICENSE-wujie-canvas)；本仓库的派生范围、修改与第三方声明见 [`NOTICE-wujie-canvas.md`](NOTICE-wujie-canvas.md)。

## 功能

- **无界画布嵌入页**：通过 DSH 左侧「无界画布」进入；画布页由本机服务器（默认 `127.0.0.1:8294`）提供，读取你本机安装的无界画布前端（`<workbenchRoot>\infinite-canvas\web\dist`），不打包旧版前端快照；`/gateway/*`、`/api/*`、`/v1/*`、`/files/*` 同源代理到本机网关。
- **右侧 DSH 对话面板**：在嵌入页右侧显示当前 DSH 会话、可切换会话、直接发送/停止/清空输入；助手流式输出时自动滚动跟随到底部（监听内容变化并等待排版完成）。面板使用 DSH 主题 token（`--dsw-alias-*`），文案通过 DSH Client locale 注册的中英文 namespace 渲染，并随 DSH 语言切换。
- **工具调用默认折叠**：纯工具调用的助手消息会按连续段合并为一行可点击的「已折叠 N 次工具调用」，默认隐藏具体工具名；点击后展开查看每条 `[调用工具 xxx]`，再点收起。带正文的助手消息仍显示正文，附带的工具调用折在正文下方的同一开关里。切换会话会重置折叠状态。
- **系统提醒默认折叠**：消息文本中的 `<system-reminder>…</system-reminder>`（以及 `system-reminder` 类型块）会从可见正文中剥离，单独收起为「已折叠 N 条系统提醒」按钮；连续的纯系统提醒合并为一个分组，点击才展开查看原始内容。带正文的消息仍显示正文，系统提醒折在正文下方；中英文均有对应词条。
- **Mnemon 运行时记忆快照默认折叠**：`MNEMON RUNTIME MEMORY SNAPSHOT` 开头的 `USER.md`/`MEMORY.md` 快照块，以及 `MNEMON VIEW TOOLS …`、`MNEMON VIEW ROUTES …`、`MNEMON VIEW AVAILABILITY …` 上下文行，会和系统提醒一起收入可折叠分组，不再占据聊天正文；点击才展开查看原文。兼容 CRLF；当 DSH 把快照/工具清单直接拼接到用户正文前面或同一文本块时，会按快照闭合标签和工具名清单边界切分，折叠快照部分并保留用户实际输入的文字。
- **官方语音输入**：输入框右侧竖排「发送」+ 圆形麦克风按钮；使用 DSH 官方 `ctx.remote.speech.transcribe`，识别文本自动追加到输入框草稿。按钮文案和状态提示同样走 DSH locale 与主题 token。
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
  - 生成工具支持 `loras` 参数（或 `params.loras`）叠加最多 10 个 LoRA
- **画布生命周期工具**：`wujie_canvas_status`、`wujie_canvas_deploy_check`、`wujie_canvas_start`（来自 `canvas-host.js`）。

配套的无界画布插件仓库：**wujie-canvas-agent-sync**。当前推荐并已验证 **`canvas-agent` v2.1.4**；完整 15 个转发工具最低以 v2.0.7 为基线（v2.0.4 新增 8 个适配器，v2.0.6 起支持异步视频后台看门狗，v2.1.2 起为通过安全扫描改为普通静态 ESM 导入）。安装或更新 `canvas-agent` 后请重启一次无界网关/工作台，确保它重新加载 `tool-runtime.js` 与 `toolkit-adapters.js`；只影响插件代码热更新，不影响画布快照与素材同步。如果无界画布中没有安装/启用该插件，DSH 里的工具会明确提示未找到工具执行接口。

## 按 DSH 插件 skill 的实现说明

- **包/清单**：package name、bundle patch 行名和 Client factory id 均为 `dsh-wujie-bridge`（仓库名可不同），保持已安装 profile 的链接依赖可用。`exports` 导出 `.`、`./client`、`./locale/*.json`、`./icon`；`files` 包含全部运行时文件、patch、locale、README、LICENSE 与来源说明；`engines.dsh` 为 `>=0.3.0-rc.4`（无上界，当前已实测 DSH `0.3.0-rc.4`；更高版本允许尝试安装，但仍需验证工具注册与界面 API 兼容性），`engines.node` 为 `>=22`。
- **显示元数据**：`locale/en.json`、`locale/zh.json` 提供 `meta.title` 与 `meta.description`，说明入口位置、功能、依赖、限制和关闭影响；不声明 `meta.detail`，让插件详情页使用本 README。图标 `icon.svg` 为仓库内自绘/已有的资源。
- **宿主/客户端边界**：`index.js` 仍是 DSH Host 插件导出（`name` + `inject` + `apply`，不使用 default export），工具注册、slot 注册、locale 字典和语音 Remote 订阅都通过 `ctx.effect`/`ctx.slots.inject`/`ctx.inject` 管理清理。工具转发接口地址、输出路径和超时均由配置或网关返回驱动。
- **界面合规范围与例外**：skill 建议 DSH 插件页面用原生 React slot 与主题 token，不建议由 Host 提供 HTML 再用 iframe 嵌入。本插件为了保留你现在使用的无界画布工作台和全部画布插件，**画布主体仍是 iframe 加载无界画布前端**（它属于无界画布自己的界面，不接收 DSH 主题/locale，这是已知且有意保留的例外）；DSH 自己实现的工具栏、状态条、离线启动封面、右侧对话面板、输入框、发送与语音按钮全部使用 DSH 主题 token 和 locale 字典。若将来要完全去掉 iframe，需要把画布整体重写成 DSH 原生 UI，不在本插件的范围内。
- **不引入 Harness Client 包**：`client.js` 只通过模块加载器 `require("react")`，不 `require('@deepseek-ai/dsh-client-ui-primitives')` 或其他 Client 包；控件为自绘/自实现。

## 安装

1. 在无界画布中安装并启用配套插件 `canvas-agent`（画布代理与同步），完整工具面要求 `>= 2.0.7`，当前推荐并已验证版本为 **`2.1.4`**。安装或更新 `canvas-agent` 后请重启一次无界网关/工作台；原因见配套插件 README 的「升级后请重启一次网关/工作台」说明。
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
- 运行前提：本机已安装无界画布工作台（网关 8190、ComfyUI 8188 或实际配置端口等）、DSH `>=0.3.0-rc.4`（已实测 `0.3.0-rc.4`；更高版本需验证 DSH 工具/界面 API 兼容性）、Node `>=22`，且无界画布页面同意过使用协议。
- 依赖：仅 Node 内置模块；无第三方 npm 依赖。DSH 侧需要启用官方语音输入插件/远程服务才能使用麦克风按钮。
- 生成结果文件的保存目录、工具超时和模型参数以 `workbenchRoot/gateway` 实际可用的无界网关为准；工具执行与任务队列现在由画布插件处理。

## 目录结构

| 文件 | 说明 |
|---|---|
| `index.js` | DSH Host 插件：15 个 `wujie_*` 薄转发工具声明（7 个基础工具 + 8 个适配器，短描述、共享 `wujie-canvas-tools` guidance、参数 schema 与渲染器）、网关发现/协议同意头/转发传输；旧直连业务实现已于 1.6.0 移除 |
| `client.js` | DSH 客户端插件：无界画布嵌入页、DSH 主题对话面板、自动滚动、官方语音输入按钮、中英文 locale 字典 |
| `canvas-host.js` | 本机画布服务器（8294 等）和生命周期工具，来源于 MIT 的 `dsh-wujie-canvas` 并适配 DSH 0.3.x |
| `cordis.patch.yml` | DSH bundle 配置示例（仓库中为脱敏占位） |
| `locale/`、`icon.svg` | 插件语言/图标 |
| `test/smoke.mjs` | 仅供手工冒烟测试，不随运行路径自动加载 |
| `LICENSE` / `LICENSE-wujie-canvas` / `NOTICE-wujie-canvas.md` | 本项目与上游派生部分许可说明 |

## 开发说明

- DSH 侧不直接调用 `/v1/images/*`、`/v1/videos*`，只通过画布插件网关的 `/api/plugins/canvas-agent/tools/execute` 执行，使同一套工具能力可以被 DSH、本地其他浏览器或后续 Pi Agent 等外部调用方复用。
- 1.6.0 已物理删除旧的直连工具 `execute` 实现及其专用辅助函数；`index.js` 只保留界面宿主、静态工具声明、渲染器、协议/网关发现与统一的 `POST /api/plugins/canvas-agent/tools/execute` 薄转发。独立网关插件 `canvas-agent` 自 2.1.2 起使用普通静态 ESM 导入，安装/更新它后请重启无界网关/工作台以刷新运行时模块缓存；详见上文配套说明。
- 所有更改前请备份本机 DSH profile、无界画布插件目录和数据目录。工具调用不会自动提交到外部平台。

## 许可与来源

- 本插件代码：MIT（见 `LICENSE`）。
- 上游项目：[1314521gjy/dsh-wujie-canvas](https://github.com/1314521gjy/dsh-wujie-canvas) v0.3.2（MIT），感谢原作者 [@1314521gjy](https://github.com/1314521gjy) 与所有贡献者。
- `client.js`、`canvas-host.js` 的 UI/本机服务器部分衍生自该上游项目，并按 DSH 0.3.x API 适配；DSH-themed 对话面板、消息折叠、语音入口、薄转发工具与 canvas-agent 网关集成是本仓库在上游基础上的后续改动。详见 `LICENSE-wujie-canvas` 与 `NOTICE-wujie-canvas.md`。
- 无界画布前端、ComfyUI、模型及用户数据不在本仓库中，也不随本仓库分发。
