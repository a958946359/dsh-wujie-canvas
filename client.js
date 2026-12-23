window.__ModuleLoader__.load({
  id: "dsh-wujie-bridge",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const MAIN_ID = "wujie-canvas";
    const PANEL_URL = "/wujie/";
    const LAST_SESSION_KEY = "dsh-wujie-last-session";
    let runtimeCtx = null;
    let capturedSessionId = "";
    let speechRemote = null;
    const LOCALE_NS = "dsh-wujie-bridge";
    const STRINGS = {
      zh: {
        "app.title": "无界画布",
        "content.image": "[图片]",
        "content.toolCall": "[调用工具 {name}]",
        "tool.group": "已折叠 {count} 次工具调用",
        "tool.expand": "展开查看工具调用",
        "tool.collapse": "收起工具调用",
        "reminder.group": "已折叠 {count} 条系统提醒",
        "reminder.expand": "展开查看系统提醒",
        "reminder.collapse": "收起系统提醒",
        "err.unknown": "未知错误",
        "err.audioUnsupported": "当前环境不支持音频处理",
        "err.emptyAudio": "录音内容为空",
        "err.resampleUnsupported": "当前环境不支持音频重采样",
        "err.micDenied": "麦克风权限被拒绝，请在系统/应用设置中允许后重试",
        "err.micNotFound": "没有找到可用的麦克风设备",
        "err.noSpeech": "没有识别到文字，请靠近麦克风再试一次",
        "err.voiceFailed": "语音识别失败：{message}",
        "err.needSession": "先在对话里发一条消息，再回到画布。",
        "err.sessionService": "DSH 会话服务不可用。",
        "err.connect": "无法连接会话：{message}",
        "err.load": "会话加载失败：{message}",
        "err.send": "发送失败",
        "err.voiceUnavailable": "官方语音输入服务未就绪，请确认 DSH 的「语音输入」已启用",
        "err.noMicSupport": "当前环境不支持麦克风录音",
        "err.recordFailed": "录音失败",
        "err.emptyRecording": "没有录到声音，请重试",
        "err.transcribeFailed": "语音识别服务返回失败",
        "err.canvasUnavailable": "无法连接画布服务",
        "err.startFailed": "启动失败",
        "session.current": "当前会话",
        "session.none": "没有会话",
        "dock.title": "DSH 对话",
        "status.disconnected": "未连接",
        "status.connecting": "连接中…",
        "status.thinking": "正在思考…",
        "status.online": "在线",
        "action.stop": "停止",
        "action.clear": "清空",
        "action.clearTitle": "清空输入框",
        "action.send": "发送",
        "action.sending": "发送中…",
        "chat.empty": "这个会话还没有消息。直接在下面输入，就会发送给 DSH Agent。",
        "chat.thinking": "DSH 正在思考…回复完成后会出现在这里。",
        "input.placeholder": "在这里直接对 DeepSeek 说话，Enter 发送，Shift+Enter 换行",
        "voice.titleIdle": "语音输入（使用 DSH 官方语音识别）",
        "voice.titleRecording": "点击停止并识别",
        "voice.titleRequesting": "等待麦克风授权…",
        "voice.titleTranscribing": "正在识别…",
        "voice.ariaIdle": "语音输入",
        "voice.ariaRecording": "停止并识别",
        "voice.hintRecording": "正在录音…再次点击麦克风按钮停止并识别到输入框",
        "voice.hintRequesting": "等待麦克风授权…",
        "voice.hintTranscribing": "正在用 DSH 官方语音识别转换…",
        "bar.starting": "正在启动…",
        "bar.start": "启动工作台",
        "bar.refresh": "刷新",
        "bar.fullscreen": "全屏",
        "bar.exitFullscreen": "退出全屏",
        "bar.collapseDock": "收起对话",
        "bar.openDock": "对话",
        "bar.newWindow": "新窗口",
        "bar.checking": "检查本机工作台…",
        "bar.gatewayOnline": "网关在线",
        "bar.comfyOnline": "ComfyUI 在线",
        "bar.comfyOffline": "ComfyUI 离线",
        "bar.startingWorkbench": "本机工作台启动中…",
        "bar.notStarted": "本机工作台未启动",
        "cover.notStarted": "本机工作台未启动",
        "cover.notFound": "未找到无界工作台",
        "cover.bodyInstalled": "无界画布需要本机网关和 ComfyUI。启动会运行你已安装的工作台（含 ComfyUI），不会重复安装。",
        "cover.bodyMissing": "没有找到工作台目录：{root}。请先安装，或在插件配置里填写 workbenchRoot。",
        "cover.launcherOk": "检测到启动器已在运行，可直接启动画布。",
        "cover.startLocal": "启动本机工作台",
        "cover.browseOnly": "仅浏览画布",
        "cover.footDetect": "启动后会自动检测网关；ComfyUI 准备好后即可生成。",
        "cover.footSync": "若已在无界画布启用「画布代理与同步」插件，本页画布会和同一网关下其他本地浏览器的画布共享同步；否则数据仅保存在本页浏览器中。",
      },
      en: {
        "app.title": "Wujie Canvas",
        "content.image": "[Image]",
        "content.toolCall": "[Tool call {name}]",
        "tool.group": "{count} tool calls hidden",
        "tool.expand": "Show tool calls",
        "tool.collapse": "Hide tool calls",
        "reminder.group": "{count} system reminders hidden",
        "reminder.expand": "Show system reminders",
        "reminder.collapse": "Hide system reminders",
        "err.unknown": "Unknown error",
        "err.audioUnsupported": "Audio processing is not supported in this environment",
        "err.emptyAudio": "The recording is empty",
        "err.resampleUnsupported": "Audio resampling is not supported in this environment",
        "err.micDenied": "Microphone permission was denied. Allow it in system/app settings and try again.",
        "err.micNotFound": "No available microphone was found",
        "err.noSpeech": "No speech was recognized. Move closer to the microphone and try again.",
        "err.voiceFailed": "Speech recognition failed: {message}",
        "err.needSession": "Send a message in a chat first, then come back to the canvas.",
        "err.sessionService": "The DSH session service is unavailable.",
        "err.connect": "Cannot connect to the session: {message}",
        "err.load": "Failed to load the session: {message}",
        "err.send": "Send failed",
        "err.voiceUnavailable": "The official voice input service is not ready. Make sure DSH Voice Input is enabled.",
        "err.noMicSupport": "Microphone recording is not supported in this environment",
        "err.recordFailed": "Recording failed",
        "err.emptyRecording": "No audio was recorded. Please try again.",
        "err.transcribeFailed": "The speech recognition service returned an error",
        "err.canvasUnavailable": "Cannot connect to the canvas service",
        "err.startFailed": "Start failed",
        "session.current": "Current session",
        "session.none": "No sessions",
        "dock.title": "DSH chat",
        "status.disconnected": "Disconnected",
        "status.connecting": "Connecting…",
        "status.thinking": "Thinking…",
        "status.online": "Online",
        "action.stop": "Stop",
        "action.clear": "Clear",
        "action.clearTitle": "Clear input",
        "action.send": "Send",
        "action.sending": "Sending…",
        "chat.empty": "No messages in this session yet. Type below to send to the DSH agent.",
        "chat.thinking": "DSH is thinking… The reply will appear here when ready.",
        "input.placeholder": "Message DeepSeek here. Enter to send, Shift+Enter for a new line",
        "voice.titleIdle": "Voice input (DSH official speech recognition)",
        "voice.titleRecording": "Click to stop and transcribe",
        "voice.titleRequesting": "Waiting for microphone permission…",
        "voice.titleTranscribing": "Transcribing…",
        "voice.ariaIdle": "Voice input",
        "voice.ariaRecording": "Stop and transcribe",
        "voice.hintRecording": "Recording… Click the microphone button again to stop and transcribe into the input box",
        "voice.hintRequesting": "Waiting for microphone permission…",
        "voice.hintTranscribing": "Transcribing with DSH official speech recognition…",
        "bar.starting": "Starting…",
        "bar.start": "Start workbench",
        "bar.refresh": "Refresh",
        "bar.fullscreen": "Fullscreen",
        "bar.exitFullscreen": "Exit fullscreen",
        "bar.collapseDock": "Hide chat",
        "bar.openDock": "Chat",
        "bar.newWindow": "New window",
        "bar.checking": "Checking local workbench…",
        "bar.gatewayOnline": "Gateway online",
        "bar.comfyOnline": "ComfyUI online",
        "bar.comfyOffline": "ComfyUI offline",
        "bar.startingWorkbench": "Local workbench starting…",
        "bar.notStarted": "Local workbench not started",
        "cover.notStarted": "Local workbench not started",
        "cover.notFound": "Wujie workbench not found",
        "cover.bodyInstalled": "Wujie Canvas needs the local gateway and ComfyUI. Starting it runs your installed workbench (including ComfyUI) without reinstalling anything.",
        "cover.bodyMissing": "Workbench directory not found: {root}. Install it first, or set workbenchRoot in the plugin config.",
        "cover.launcherOk": "The launcher is already running; you can start the canvas directly.",
        "cover.startLocal": "Start local workbench",
        "cover.browseOnly": "Browse canvas only",
        "cover.footDetect": "The gateway is detected automatically after startup; generation is available once ComfyUI is ready.",
        "cover.footSync": "With the Wujie Canvas Agent & Sync plugin enabled, this canvas shares edits with other local browsers using the same gateway; otherwise data stays only in this browser page.",
      },
    };
    let translateFn = null;
    function tr(key, params) {
      if (typeof translateFn === "function") {
        try {
          const value = translateFn(key, params);
          if (typeof value === "string" && value !== key) return value;
        } catch {}
      }
      let text = (STRINGS.zh && STRINGS.zh[key]) || key;
      if (params && typeof params === "object") {
        for (const name of Object.keys(params)) text = text.split("{" + name + "}").join(String(params[name]));
      }
      return text;
    }

    const buttonStyle = {
      border: "1px solid var(--dsw-alias-border-l1)",
      background: "var(--dsw-alias-bg-layer-2)",
      color: "var(--dsw-alias-label-primary)",
      borderRadius: 7,
      padding: "3px 8px",
      fontSize: 11,
      cursor: "pointer",
    };
    const primaryButtonStyle = {
      ...buttonStyle,
      borderColor: "var(--dsw-alias-brand-primary)",
      background: "var(--dsw-alias-button-primary-fill)",
      color: "var(--dsw-alias-label-primary-inverted)",
      fontWeight: 600,
      padding: "7px 14px",
      fontSize: 12,
    };

    function selectMainSessionId(state) {
      if (!state || !state.byId) return null;
      const ids = Array.isArray(state.ids) ? state.ids : Object.keys(state.byId);
      for (const id of ids) {
        const row = state.byId[id];
        if (row && row.retainedBy && row.retainedBy.mainView > 0) return id;
      }
      return null;
    }

    const MNEMON_VIEW_TOOLS_HEADER = "MNEMON VIEW TOOLS (available in this View):";

    // Consume only the tool-name list after the header. User text may be glued
    // directly after the last tool name (for example "mnemon_remember这类信息").
    function consumeMnemonToolList(text, start) {
      const tokenRe = /^(?:mnemon_[A-Za-z0-9_]+|[A-Za-z_][A-Za-z0-9_-]*)(?:[ \t]*\/[ \t]*(?:mnemon_[A-Za-z0-9_]+|[A-Za-z_][A-Za-z0-9_-]*))*/;
      let pos = start + MNEMON_VIEW_TOOLS_HEADER.length;
      while (pos < text.length && (text[pos] === " " || text[pos] === "\t")) pos += 1;
      let lastGood = pos;
      while (pos < text.length) {
        const match = tokenRe.exec(text.slice(pos));
        if (!match) break;
        pos += match[0].length;
        lastGood = pos;
        const separator = /^[ \t]*,[ \t]*/.exec(text.slice(pos));
        if (!separator) break;
        pos += separator[0].length;
      }
      return lastGood;
    }

    function splitReminderText(rawText) {
      const reminders = [];
      const source = String(rawText || "").replace(/^\uFEFF/, "").trim();
      if (!source) return { text: "", reminders };

      // Mnemon can prepend a runtime snapshot (possibly containing view-tools
      // lines) to the same text block as the user's actual message. Keep the
      // injected prefix folded and preserve any glued user text as visible.
      if (/^MNEMON RUNTIME MEMORY SNAPSHOT\r?\n/.test(source)) {
        const closeTag = "</runtime-memory-file>";
        const lastClose = source.lastIndexOf(closeTag);
        let pos = lastClose >= 0 ? lastClose + closeTag.length : 0;
        for (let guard = 0; guard < 6; guard += 1) {
          let cursor = pos;
          while (cursor < source.length && /\s/.test(source[cursor])) cursor += 1;
          const rest = source.slice(cursor);
          if (rest.startsWith(MNEMON_VIEW_TOOLS_HEADER)) {
            const end = consumeMnemonToolList(source, cursor);
            if (end <= cursor) break;
            pos = end;
            continue;
          }
          if (/^MNEMON VIEW (?:ROUTES|AVAILABILITY) \(/.test(rest)) {
            const newline = rest.indexOf("\n");
            pos = newline >= 0 ? cursor + newline : source.length;
            continue;
          }
          break;
        }
        const snapshot = source.slice(0, pos).trim();
        if (snapshot) reminders.push(snapshot);
        const visible = source.slice(pos).trim();
        if (!visible) return { text: "", reminders };
        return { text: visible, reminders };
      }

      let rest = source;
      if (rest.startsWith(MNEMON_VIEW_TOOLS_HEADER)) {
        const end = consumeMnemonToolList(rest, 0);
        reminders.push(rest.slice(0, end).trim());
        rest = rest.slice(end).trim();
      } else if (/^MNEMON VIEW (?:ROUTES|AVAILABILITY) \(/.test(rest)) {
        const newline = rest.indexOf("\n");
        const end = newline >= 0 ? newline : rest.length;
        reminders.push(rest.slice(0, end).trim());
        rest = rest.slice(end).trim();
      }
      const visible = rest.replace(/^MNEMON VIEW (?:TOOLS|ROUTES|AVAILABILITY)[^\n]*(?:\n|$)/gm, (match) => {
        const line = String(match || "").trim();
        if (line) reminders.push(line);
        return "";
      }).replace(/<system-reminder\b[^>]*>[\s\S]*?<\/system-reminder>/gi, (match) => {
        const text = String(match || "").trim();
        if (text) reminders.push(text);
        return "";
      }).trim();
      return { text: visible, reminders };
    }

    function parseMessageContent(content) {
      if (typeof content === "string") return { ...splitReminderText(content), tools: [] };
      if (!Array.isArray(content)) return { text: "", tools: [], reminders: [] };
      const parts = [];
      const tools = [];
      const reminders = [];
      for (const block of content) {
        if (!block || typeof block !== "object") continue;
        if (block.type === "text" && typeof block.text === "string" && block.text.trim()) {
          const split = splitReminderText(block.text);
          if (split.text) parts.push(split.text);
          reminders.push(...split.reminders);
        }
        else if (block.type === "image") parts.push(tr("content.image"));
        else if (block.type === "tool-call") tools.push(block.name || "?");
        else if (block.type === "system-reminder" || block.type === "system_reminder") {
          const text = String(block.text || block.content || "").trim();
          if (text) reminders.push(text);
        }
      }
      return { text: parts.join("\n").trim(), tools, reminders };
    }

    function extractMessages(eventWindow) {
      const out = [];
      const entries = (eventWindow && eventWindow.entries) || [];
      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i];
        if (!entry || entry.type !== "event" || !entry.event) continue;
        const ev = entry.event;
        if (ev.type === "user/message") {
          const message = ev.data;
          const parsed = parseMessageContent(message && message.content);
          if (parsed.text || parsed.reminders.length > 0) {
            out.push({
              key: String(ev.seq !== undefined ? ev.seq : "u" + i),
              role: "user",
              text: parsed.text,
              reminders: parsed.reminders,
            });
          }
        } else if (ev.type === "assistant/message") {
          const message = ev.data && ev.data.message;
          const parsed = parseMessageContent(message && message.content);
          if (parsed.text || parsed.tools.length > 0 || parsed.reminders.length > 0) {
            out.push({
              key: String(ev.seq !== undefined ? ev.seq : "a" + i),
              role: "assistant",
              text: parsed.text,
              tools: parsed.tools,
              reminders: parsed.reminders,
            });
          }
        }
      }
      return out.slice(-60);
    }

    function encodeWave16k(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2);
      const view = new DataView(bytes.buffer);
      const writeText = (at, value) => { for (let i = 0; i < value.length; i += 1) bytes[at + i] = value.charCodeAt(i); };
      writeText(0, "RIFF");
      view.setUint32(4, bytes.length - 8, true);
      writeText(8, "WAVE");
      writeText(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, 16000, true);
      view.setUint32(28, 32000, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeText(36, "data");
      view.setUint32(40, samples.length * 2, true);
      for (let i = 0; i < samples.length; i += 1) {
        const value = Math.max(-1, Math.min(1, samples[i]));
        view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
      }
      return bytes;
    }

    function voiceBytesToBase64(bytes) {
      let text = "";
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      return btoa(text);
    }

    async function voiceBlobToWavBase64(blob) {
      const arrayBuffer = await blob.arrayBuffer();
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) throw new Error(tr("err.audioUnsupported"));
      const decoder = new AudioCtor();
      let decoded = null;
      try {
        decoded = await decoder.decodeAudioData(arrayBuffer.slice(0));
      } finally {
        try { await decoder.close(); } catch {}
      }
      const seconds = Math.min(Number(decoded && decoded.duration) || 0, 120);
      if (!(seconds > 0)) throw new Error(tr("err.emptyAudio"));
      const frames = Math.max(1, Math.ceil(seconds * 16000));
      const OfflineCtor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineCtor) throw new Error(tr("err.resampleUnsupported"));
      const offline = new OfflineCtor(1, frames, 16000);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      return voiceBytesToBase64(encodeWave16k(rendered.getChannelData(0)));
    }

    function voiceErrorMessage(error) {
      const name = error && error.name ? String(error.name) : "";
      const message = error && error.message ? String(error.message) : String(error || tr("err.unknown"));
      if (name === "NotAllowedError" || name === "SecurityError" || /permission|denied|not allowed/i.test(message)) return tr("err.micDenied");
      if (name === "NotFoundError" || name === "DevicesNotFoundError" || /no.*microphone|device not found/i.test(message)) return tr("err.micNotFound");
      if (/empty|no speech|没有识别|未识别/i.test(message)) return tr("err.noSpeech");
      return tr("err.voiceFailed", { message });
    }

    function getSpeechRemote() {
      if (speechRemote) return speechRemote;
      try {
        const remote = runtimeCtx && (runtimeCtx.remote || (typeof runtimeCtx.get === "function" ? runtimeCtx.get("remote") : null));
        if (remote && remote.speech) return remote.speech;
      } catch {}
      return null;
    }

    function CanvasChatDock({ sessionId, sessionsState, onPickSession }) {
      const [load, setLoad] = React.useState({ ready: false, error: "", snapshot: null, eventWindow: null });
      const [draft, setDraft] = React.useState("");
      const [sending, setSending] = React.useState(false);
      const [actionError, setActionError] = React.useState("");
      const [voiceState, setVoiceState] = React.useState("idle");
      const [voiceError, setVoiceError] = React.useState("");
      const [openTools, setOpenTools] = React.useState({});
      const bindingRef = React.useRef(null);
      const scrollerRef = React.useRef(null);
      const voiceRef = React.useRef(null);
      const voiceAbortRef = React.useRef(null);

      React.useEffect(() => {
        let cancelled = false;
        let reference = null;
        const unsubs = [];
        bindingRef.current = null;
        setLoad({ ready: false, error: "", snapshot: null, eventWindow: null });
        if (!sessionId) {
          setLoad({ ready: false, error: tr("err.needSession"), snapshot: null, eventWindow: null });
          return undefined;
        }
        const sessions = runtimeCtx && (runtimeCtx.sessions || (typeof runtimeCtx.get === "function" ? runtimeCtx.get("sessions") : null));
        if (!sessions || typeof sessions.retain !== "function") {
          setLoad({ ready: false, error: tr("err.sessionService"), snapshot: null, eventWindow: null });
          return undefined;
        }
        try {
          reference = sessions.retain(sessionId, { source: "gateway" });
        } catch (error) {
          setLoad({ ready: false, error: tr("err.connect", { message: error && error.message ? error.message : String(error) }), snapshot: null, eventWindow: null });
          return undefined;
        }
        Promise.resolve(reference.ready).then((binding) => {
          if (cancelled) return;
          bindingRef.current = binding;
          const update = () => {
            if (cancelled) return;
            let snapshot = null;
            let eventWindow = null;
            try { snapshot = binding.session.getSnapshot(); } catch {}
            try { eventWindow = binding.eventSource.getSnapshot(); } catch {}
            setLoad({ ready: true, error: "", snapshot: snapshot || null, eventWindow: eventWindow || null });
          };
          try {
            unsubs.push(binding.session.subscribe(update));
            unsubs.push(binding.eventSource.subscribe(update));
          } catch {}
          update();
        }).catch((error) => {
          if (!cancelled) setLoad({ ready: false, error: tr("err.load", { message: error && error.message ? error.message : String(error) }), snapshot: null, eventWindow: null });
        });
        return () => {
          cancelled = true;
          for (const stop of unsubs) { try { stop(); } catch {} }
          bindingRef.current = null;
          try { if (reference && typeof reference.release === "function") reference.release(); } catch {}
        };
      }, [sessionId]);

      React.useEffect(() => { setOpenTools({}); }, [sessionId]);

      const messages = React.useMemo(() => extractMessages(load.eventWindow), [load.eventWindow]);
      const displayItems = React.useMemo(() => {
        const items = [];
        let toolGroup = null;
        let reminderGroup = null;
        for (const message of messages) {
          const tools = Array.isArray(message.tools) ? message.tools : [];
          const reminders = Array.isArray(message.reminders) ? message.reminders : [];
          const hasText = Boolean(message.text);
          const toolOnly = !hasText && tools.length > 0 && reminders.length === 0;
          const reminderOnly = !hasText && tools.length === 0 && reminders.length > 0;
          if (toolOnly) {
            reminderGroup = null;
            if (!toolGroup) {
              toolGroup = { kind: "toolGroup", key: "tool-group-" + message.key, count: 0, tools: [] };
              items.push(toolGroup);
            }
            toolGroup.count += tools.length;
            toolGroup.tools.push(...tools);
          } else if (reminderOnly) {
            toolGroup = null;
            if (!reminderGroup) {
              reminderGroup = { kind: "reminderGroup", key: "reminder-group-" + message.key, count: 0, reminders: [] };
              items.push(reminderGroup);
            }
            reminderGroup.count += reminders.length;
            reminderGroup.reminders.push(...reminders);
          } else {
            toolGroup = null;
            reminderGroup = null;
            items.push({ ...message, kind: "message" });
          }
        }
        return items;
      }, [messages]);
      const running = Boolean(load.snapshot && load.snapshot.running);
      const messagesSignature = messages.length + "|" + messages.reduce((sum, item) => sum + String(item.text || "").length + (Array.isArray(item.tools) ? item.tools.length * 16 : 0) + (Array.isArray(item.reminders) ? item.reminders.reduce((n, reminder) => n + String(reminder || "").length, 0) : 0), 0);

      React.useEffect(() => {
        const el = scrollerRef.current;
        if (!el) return undefined;
        let frame = null;
        let timer = null;
        const scrollToBottom = () => {
          const node = scrollerRef.current;
          if (node) node.scrollTop = node.scrollHeight;
        };
        const scheduleScroll = () => {
          if (frame !== null) return;
          if (typeof requestAnimationFrame === "function") {
            frame = requestAnimationFrame(() => {
              frame = null;
              scrollToBottom();
            });
          } else {
            frame = setTimeout(() => {
              frame = null;
              scrollToBottom();
            }, 16);
          }
        };
        // Effects may run before layout/paint finishes; scroll now, on the next
        // animation frame, and once more after fonts/content settle.
        scrollToBottom();
        scheduleScroll();
        timer = setTimeout(scheduleScroll, 80);
        let mutationObserver = null;
        if (typeof MutationObserver === "function") {
          // Streaming replies mutate the last message's text in place without
          // changing the message count; observe DOM changes to keep following.
          mutationObserver = new MutationObserver(scheduleScroll);
          mutationObserver.observe(el, { childList: true, subtree: true, characterData: true });
        }
        let resizeObserver = null;
        if (typeof ResizeObserver === "function") {
          resizeObserver = new ResizeObserver(scheduleScroll);
          try { resizeObserver.observe(el); } catch {}
        }
        return () => {
          if (timer !== null) clearTimeout(timer);
          if (mutationObserver) mutationObserver.disconnect();
          if (resizeObserver) resizeObserver.disconnect();
          if (frame !== null) {
            if (typeof cancelAnimationFrame === "function") {
              try { cancelAnimationFrame(frame); } catch {}
            } else {
              clearTimeout(frame);
            }
          }
        };
      }, [messagesSignature, messages.length, running, load.ready, load.error, actionError]);

      const send = async () => {
        const text = draft.trim();
        const binding = bindingRef.current;
        if (!text || sending || !binding || !binding.session) return;
        setSending(true);
        setActionError("");
        try {
          const snapshot = binding.session.getSnapshot ? binding.session.getSnapshot() : null;
          const mode = snapshot && snapshot.running ? "steer" : "queue";
          const result = await binding.session.prompt([{ type: "text", text }], mode);
          if (result && result.ok === false) {
            throw new Error((result.error && result.error.message) || tr("err.send"));
          }
          setDraft("");
        } catch (error) {
          setActionError(error && error.message ? error.message : String(error));
        } finally {
          setSending(false);
          setLoad((prev) => ({ ...prev, error: prev.error }));
        }
      };

      const stop = async () => {
        const binding = bindingRef.current;
        if (!binding || !binding.session || typeof binding.session.cancel !== "function") return;
        try { await binding.session.cancel(); } catch (error) { setActionError(error && error.message ? error.message : String(error)); }
      };

      const releaseVoiceCapture = () => {
        const current = voiceRef.current;
        voiceRef.current = null;
        if (current) {
          try { if (current.recorder && current.recorder.state !== "inactive") current.recorder.stop(); } catch {}
          try { current.stream.getTracks().forEach((track) => track.stop()); } catch {}
        }
        if (voiceAbortRef.current) {
          try { voiceAbortRef.current.abort(); } catch {}
          voiceAbortRef.current = null;
        }
      };

      React.useEffect(() => () => {
        releaseVoiceCapture();
      }, [sessionId]);

      const startVoice = async () => {
        setVoiceError("");
        const speech = getSpeechRemote();
        if (!speech || typeof speech.transcribe !== "function") {
          setVoiceError(tr("err.voiceUnavailable"));
          return;
        }
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
          setVoiceError(tr("err.noMicSupport"));
          return;
        }
        setVoiceState("requesting");
        let stream = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
          const preferred = typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
          const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
          const chunks = [];
          recorder.ondataavailable = (event) => { if (event.data && event.data.size > 0) chunks.push(event.data); };
          recorder.start();
          voiceRef.current = { stream, recorder, chunks };
          setVoiceState("recording");
        } catch (error) {
          if (stream) { try { stream.getTracks().forEach((track) => track.stop()); } catch {} }
          setVoiceState("idle");
          setVoiceError(voiceErrorMessage(error));
        }
      };

      const finishVoice = async () => {
        const current = voiceRef.current;
        if (!current) { setVoiceState("idle"); return; }
        voiceRef.current = null;
        setVoiceState("transcribing");
        setVoiceError("");
        try {
          const blob = await new Promise((resolve, reject) => {
            const recorder = current.recorder;
            if (!recorder || recorder.state === "inactive") {
              resolve(new Blob(current.chunks, { type: (recorder && recorder.mimeType) || "audio/webm" }));
              return;
            }
            let settled = false;
            recorder.onstop = () => {
              if (settled) return;
              settled = true;
              resolve(new Blob(current.chunks, { type: recorder.mimeType || "audio/webm" }));
            };
            recorder.onerror = () => {
              if (settled) return;
              settled = true;
              reject(new Error(tr("err.recordFailed")));
            };
            try { recorder.stop(); } catch (error) { settled = true; reject(error); }
          });
          try { current.stream.getTracks().forEach((track) => track.stop()); } catch {}
          if (!blob || !blob.size) throw new Error(tr("err.emptyRecording"));
          const speech = getSpeechRemote();
          if (!speech || typeof speech.transcribe !== "function") throw new Error(tr("err.voiceUnavailable"));
          const audioBase64 = await voiceBlobToWavBase64(blob);
          const controller = new AbortController();
          voiceAbortRef.current = controller;
          let transcript;
          try {
            const rawResult = await speech.transcribe({ audioBase64 }, controller.signal);
            // Official speech Remote returns a RemoteResult: { ok, value | error }.
            if (rawResult && typeof rawResult === "object" && Object.prototype.hasOwnProperty.call(rawResult, "ok")) {
              if (!rawResult.ok) {
                const failure = rawResult.error || {};
                const detail = failure.details && (failure.details.reason || failure.details.code);
                throw new Error(failure.message || detail || tr("err.transcribeFailed"));
              }
              transcript = rawResult.value;
            } else {
              transcript = rawResult;
            }
          } finally {
            if (voiceAbortRef.current === controller) voiceAbortRef.current = null;
          }
          const text = transcript && typeof transcript.text === "string" ? transcript.text.trim() : "";
          if (!text) {
            setVoiceError(tr("err.noSpeech"));
            setVoiceState("idle");
            return;
          }
          setDraft((prev) => {
            const base = String(prev || "");
            if (!base) return text;
            return /\s$/.test(base) ? base + text : base + " " + text;
          });
          setVoiceState("idle");
        } catch (error) {
          try { current.stream.getTracks().forEach((track) => track.stop()); } catch {}
          setVoiceState("idle");
          setVoiceError(voiceErrorMessage(error));
        }
      };

      const onVoiceClick = () => {
        if (voiceState === "recording") { void finishVoice(); return; }
        if (voiceState === "requesting" || voiceState === "transcribing") return;
        void startVoice();
      };

      const allRows = sessionsState && sessionsState.ids
        ? sessionsState.ids.map((id) => ({ id, title: (sessionsState.byId && sessionsState.byId[id] && sessionsState.byId[id].title) || String(id) }))
        : [];
      // Hide background/helper sessions (untitled UUIDs, Mnemon idle-review runs); always keep the current one.
      const rows = allRows.filter((row) => {
        if (row.id === sessionId) return true;
        const title = String(row.title || "");
        if (title === String(row.id)) return false;
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(title)) return false;
        if (title.startsWith("Mnemon · Idle review")) return false;
        return true;
      });
      if (sessionId && !rows.some((row) => row.id === sessionId)) rows.unshift({ id: sessionId, title: tr("session.current") });

      const toggleTools = (key) => {
        setOpenTools((prev) => ({ ...prev, [key]: !prev[key] }));
      };
      const groupToggle = (key, count, kind) => {
        const expanded = Boolean(openTools[key]);
        const isReminder = kind === "reminders";
        return h("button", {
          type: "button",
          "aria-expanded": expanded,
          title: isReminder ? (expanded ? tr("reminder.collapse") : tr("reminder.expand")) : (expanded ? tr("tool.collapse") : tr("tool.expand")),
          onClick: () => toggleTools(key),
          style: {
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "2px 7px",
            border: "1px solid var(--dsw-alias-border-l1)",
            borderRadius: 8,
            background: "var(--dsw-alias-bg-layer-2)",
            color: "var(--dsw-alias-label-secondary)",
            cursor: "pointer",
            fontSize: 11.5,
            lineHeight: 1.5,
            fontFamily: "inherit",
            whiteSpace: "normal",
          },
          },
          h("span", { "aria-hidden": true }, expanded ? "▾" : "▸"),
          h("span", null, tr(isReminder ? "reminder.group" : "tool.group", { count }))
        );
      };
      const toolList = (key, tools) => {
        if (!openTools[key]) return null;
        return h("div", { style: { display: "flex", flexDirection: "column", gap: 4, marginTop: 4 } },
          tools.map((name, index) => h("div", {
            key: key + "-tool-" + index,
            style: {
              padding: "4px 8px",
              borderRadius: 8,
              background: "var(--dsw-alias-bg-base)",
              border: "1px solid var(--dsw-alias-border-l1)",
              color: "var(--dsw-alias-label-secondary)",
              fontSize: 12,
              whiteSpace: "normal",
            },
          }, tr("content.toolCall", { name })))
        );
      };
      const reminderList = (key, reminders) => {
        if (!openTools[key]) return null;
        return h("div", { style: { display: "flex", flexDirection: "column", gap: 4, marginTop: 4 } },
          reminders.map((text, index) => h("div", {
            key: key + "-reminder-" + index,
            style: {
              padding: "5px 8px",
              borderRadius: 8,
              background: "var(--dsw-alias-bg-base)",
              border: "1px solid var(--dsw-alias-border-l1)",
              color: "var(--dsw-alias-label-secondary)",
              fontSize: 11.5,
              lineHeight: 1.6,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            },
          }, text))
        );
      };

      return h("div", {
        style: {
          width: 360,
          minWidth: 300,
          maxWidth: "45vw",
          display: "flex",
          flexDirection: "column",
          borderLeft: "1px solid var(--dsw-alias-border-l1)",
          background: "var(--dsw-alias-bg-layer-1)",
          color: "var(--dsw-alias-label-primary)",
          height: "100%",
          minHeight: 0,
          flex: "0 0 auto",
        },
      },
        h("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", borderBottom: "1px solid var(--dsw-alias-border-l1)", fontSize: 12 } },
          h("span", { style: { fontWeight: 600 } }, tr("dock.title")),
          h("span", { style: { color: running ? "var(--dsw-alias-state-business-primary)" : load.ready ? "var(--dsw-alias-state-success-primary)" : "var(--dsw-alias-state-error-primary)", fontSize: 11, marginRight: "auto" } },
            load.error ? tr("status.disconnected") : !load.ready ? tr("status.connecting") : running ? tr("status.thinking") : tr("status.online")
          ),
          h("button", { type: "button", onClick: stop, disabled: !running, style: { ...buttonStyle, opacity: running ? 1 : 0.45 } }, tr("action.stop"))
        ),
        h("div", { style: { display: "flex", gap: 6, padding: "6px 10px", borderBottom: "1px solid var(--dsw-alias-border-l1)" } },
          h("select", {
            value: sessionId || "",
            onChange: (event) => onPickSession(event.target.value),
            style: { flex: 1, minWidth: 0, background: "var(--dsw-alias-bg-base)", color: "var(--dsw-alias-label-primary)", border: "1px solid var(--dsw-alias-border-l1)", borderRadius: 6, padding: "4px 6px", fontSize: 12 },
          }, rows.length === 0
            ? h("option", { value: "" }, tr("session.none"))
            : rows.map((row) => h("option", { key: row.id, value: row.id }, (row.title || row.id).slice(0, 48)))),
          h("button", { type: "button", onClick: () => { setDraft(""); setActionError(""); }, style: buttonStyle, title: tr("action.clearTitle") }, tr("action.clear"))
        ),
        h("div", { ref: scrollerRef, style: { flex: 1, minHeight: 0, overflowY: "auto", padding: "10px", display: "flex", flexDirection: "column", gap: 8 } },
          !load.error && messages.length === 0 && load.ready
            ? h("div", { style: { color: "var(--dsw-alias-label-tertiary)", fontSize: 12, lineHeight: 1.8 } }, tr("chat.empty"))
            : null,
          displayItems.map((item) => {
            if (item.kind === "toolGroup") {
              return h("div", {
                key: item.key,
                style: { alignSelf: "flex-start", maxWidth: "94%" },
              },
                groupToggle(item.key, item.count, "tools"),
                toolList(item.key, item.tools)
              );
            }
            if (item.kind === "reminderGroup") {
              return h("div", {
                key: item.key,
                style: { alignSelf: "flex-start", maxWidth: "94%" },
              },
                groupToggle(item.key, item.count, "reminders"),
                reminderList(item.key, item.reminders)
              );
            }
            const message = item;
            const hasTools = Array.isArray(message.tools) && message.tools.length > 0;
            const hasReminders = Array.isArray(message.reminders) && message.reminders.length > 0;
            return h("div", {
              key: message.key,
              style: {
                alignSelf: message.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "94%",
                padding: "8px 10px",
                borderRadius: 10,
                background: message.role === "user" ? "var(--dsw-alias-bg-layer-2)" : "var(--dsw-alias-bg-base)",
                color: "var(--dsw-alias-label-primary)",
                fontSize: 12.5,
                lineHeight: 1.65,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                border: "1px solid " + (message.role === "user" ? "var(--dsw-alias-border-l2)" : "var(--dsw-alias-border-l1)"),
              },
            },
              message.text ? message.text : null,
              hasTools ? h("div", { style: { marginTop: message.text ? 6 : 0 } },
                groupToggle(message.key, message.tools.length, "tools"),
                toolList(message.key, message.tools)
              ) : null,
              hasReminders ? h("div", { style: { marginTop: (message.text || hasTools) ? 6 : 0 } },
                groupToggle("reminders-" + message.key, message.reminders.length, "reminders"),
                reminderList("reminders-" + message.key, message.reminders)
              ) : null
            );
          }),
          running ? h("div", { style: { color: "var(--dsw-alias-state-business-primary)", fontSize: 12, padding: "4px 2px" } }, tr("chat.thinking")) : null,
          load.error ? h("div", { style: { color: "var(--dsw-alias-state-error-primary)", fontSize: 12, lineHeight: 1.7, marginTop: "auto" } }, load.error) : null,
          actionError ? h("div", { style: { color: "var(--dsw-alias-state-error-primary)", fontSize: 12, lineHeight: 1.7 } }, actionError) : null
        ),
        h("div", { style: { display: "flex", gap: 6, padding: "8px 10px", borderTop: "1px solid var(--dsw-alias-border-l1)", alignItems: "flex-end" } },
          h("textarea", {
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                if (event.nativeEvent && event.nativeEvent.isComposing) return;
                event.preventDefault();
                void send();
              }
            },
            placeholder: tr("input.placeholder"),
            rows: 2,
            style: { flex: 1, minWidth: 0, height: 72, minHeight: 72, boxSizing: "border-box", resize: "vertical", background: "var(--dsw-alias-bg-base)", color: "var(--dsw-alias-label-primary)", border: "1px solid var(--dsw-alias-border-l1)", borderRadius: 8, padding: "6px 8px", fontSize: 12.5, lineHeight: 1.5, fontFamily: "inherit" },
          }),
          h("div", { style: { display: "flex", flexDirection: "column", gap: 6, alignItems: "center", flexShrink: 0 } },
            h("button", { type: "button", onClick: () => { void send(); }, disabled: sending || !draft.trim() || !load.ready, style: { ...primaryButtonStyle, height: 34, boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: sending || !draft.trim() || !load.ready ? 0.45 : 1, padding: "0 14px" } }, sending ? tr("action.sending") : tr("action.send")),
            h("button", {
              type: "button",
              onClick: onVoiceClick,
              disabled: sending || !load.ready || voiceState === "requesting" || voiceState === "transcribing",
              title: voiceState === "recording" ? tr("voice.titleRecording") : voiceState === "requesting" ? tr("voice.titleRequesting") : voiceState === "transcribing" ? tr("voice.titleTranscribing") : tr("voice.titleIdle"),
              "aria-label": voiceState === "recording" ? tr("voice.ariaRecording") : tr("voice.ariaIdle"),
              style: {
                width: 32,
                height: 32,
                boxSizing: "border-box",
                padding: 0,
                borderRadius: "50%",
                flex: "none",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "none",
                background: voiceState === "recording" ? "var(--dsw-alias-interactive-bg-hover-danger)" : "transparent",
                color: voiceState === "recording" ? "var(--dsw-alias-state-error-primary)" : "var(--dsw-alias-label-secondary)",
                cursor: sending || !load.ready || voiceState === "requesting" || voiceState === "transcribing" ? "default" : "pointer",
                opacity: sending || !load.ready || voiceState === "requesting" || voiceState === "transcribing" ? 0.45 : 1,
              },
            },
              voiceState === "recording"
                ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true }, h("rect", { x: 5, y: 5, width: 14, height: 14, rx: 2 }))
                : voiceState === "transcribing"
                  ? h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", "aria-hidden": true },
                      h("circle", { cx: 12, cy: 12, r: 8, opacity: 0.35 }),
                      h("path", { d: "M12 4a8 8 0 0 1 8 8" }))
                  : h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
                      h("rect", { x: 9, y: 3, width: 6, height: 11, rx: 3 }),
                      h("path", { d: "M5 11a7 7 0 0 0 14 0" }),
                      h("path", { d: "M12 18v3" }),
                      h("path", { d: "M8.5 21h7" }))
            )
          )
        ),
        voiceState === "recording" || voiceState === "requesting" || voiceState === "transcribing"
          ? h("div", { style: { padding: "0 10px 6px", fontSize: 11, color: "var(--dsw-alias-state-business-primary)", lineHeight: 1.6 } },
              voiceState === "recording" ? tr("voice.hintRecording") : voiceState === "requesting" ? tr("voice.titleRequesting") : tr("voice.hintTranscribing"))
          : null,
        voiceError
          ? h("div", { style: { padding: "0 10px 6px", fontSize: 11, color: "var(--dsw-alias-state-error-primary)", lineHeight: 1.6 } }, voiceError)
          : null
      );
    }

    function WujieIcon(props) {
      const size = (props && props.size) || 16;
      const useSessions = props && props.useSessions;
      const active = typeof useSessions === "function" ? useSessions(selectMainSessionId) : null;
      React.useEffect(() => {
        if (!active) return;
        capturedSessionId = active;
        try { window.localStorage.setItem(LAST_SESSION_KEY, active); } catch {}
      }, [active]);
      return h("svg", {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        "aria-hidden": true,
      }, h("path", {
        d: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
        fill: "currentColor",
      }));
    }

    function WujiePage(props) {
      const boxRef = React.useRef(null);
      const [nonce, setNonce] = React.useState(0);
      const [full, setFull] = React.useState(false);
      const [status, setStatus] = React.useState(null);
      const [starting, setStarting] = React.useState(false);
      const [startError, setStartError] = React.useState("");
      const [dismissed, setDismissed] = React.useState(false);
      const [dockOpen, setDockOpen] = React.useState(true);
      const useSessions = props && props.useSessions;
      const sessionsState = typeof useSessions === "function" ? useSessions((state) => state) : null;
      const [sessionId, setSessionIdState] = React.useState(() => {
        try { return capturedSessionId || window.localStorage.getItem(LAST_SESSION_KEY) || ""; }
        catch { return capturedSessionId; }
      });
      const pickSession = (id) => {
        const value = String(id || "");
        capturedSessionId = value;
        setSessionIdState(value);
        try { window.localStorage.setItem(LAST_SESSION_KEY, value); } catch {}
      };

      React.useEffect(() => {
        if (sessionId) return;
        const fallback = sessionsState && Array.isArray(sessionsState.ids) ? sessionsState.ids[0] : "";
        if (fallback) pickSession(fallback);
      }, [sessionsState, sessionId]);

      React.useEffect(() => {
        const onChange = () => setFull(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
      }, []);

      React.useEffect(() => {
        let stopped = false;
        const tick = async () => {
          try {
            const response = await fetch("/wujie/__status", { cache: "no-store" });
            const body = await response.json();
            if (!stopped) setStatus(body);
          } catch {
            if (!stopped) setStatus((current) => current || { ok: false, error: tr("err.canvasUnavailable") });
          }
        };
        tick();
        const timer = window.setInterval(tick, 5000);
        return () => {
          stopped = true;
          window.clearInterval(timer);
        };
      }, []);

      React.useEffect(() => {
        if (status && status.gatewayOk) setDismissed(false);
      }, [status && status.gatewayOk]);

      const toggleFullscreen = () => {
        const el = boxRef.current;
        if (!el) return;
        if (document.fullscreenElement) void document.exitFullscreen();
        else void el.requestFullscreen?.();
      };

      const startWorkbench = async () => {
        if (starting || (status && status.starting)) return;
        setStarting(true);
        setStartError("");
        try {
          const response = await fetch("/wujie/__start", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          });
          const body = await response.json();
          if (!response.ok || body.ok === false) throw new Error(body.error || tr("err.startFailed"));
        } catch (error) {
          setStartError(error && error.message ? error.message : String(error));
        } finally {
          setStarting(false);
        }
      };

      const gatewayOk = Boolean(status && status.gatewayOk === true);
      const comfyOk = Boolean(status && status.comfyOk === true);
      const launcherOk = Boolean(status && status.launcherOk === true);
      const installed = !status || status.installed !== false;
      const busy = starting || Boolean(status && status.starting === true);
      const showCover = status !== null && !gatewayOk && !dismissed;
      const statusText = status === null
        ? tr("bar.checking")
        : gatewayOk
          ? tr("bar.gatewayOnline") + (comfyOk ? " · " + tr("bar.comfyOnline") : " · " + tr("bar.comfyOffline"))
          : status.starting
            ? tr("bar.startingWorkbench")
            : tr("bar.notStarted");
      const statusColor = gatewayOk ? (comfyOk ? "var(--dsw-alias-state-success-primary)" : "var(--dsw-alias-state-business-primary)") : "var(--dsw-alias-state-error-primary)";

      return h("div", {
        ref: boxRef,
        style: {
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
          background: "var(--dsw-alias-bg-base)",
          color: "var(--dsw-alias-label-primary)",
        },
      },
        h("div", {
          style: {
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 10px",
            borderBottom: "1px solid var(--dsw-alias-border-l1)",
            fontSize: 12,
            flex: "0 0 auto",
          },
        },
          h("span", { style: { color: "var(--dsw-alias-label-primary)", fontWeight: 600, marginRight: 4 } }, tr("app.title")),
          h("span", { style: { color: statusColor, fontSize: 11, marginRight: "auto" } }, statusText),
          !gatewayOk && installed ? h("button", {
            type: "button",
            onClick: startWorkbench,
            disabled: busy,
            style: primaryButtonStyle,
          }, busy ? tr("bar.starting") : tr("bar.start")) : null,
          h("button", { type: "button", onClick: () => setNonce((value) => value + 1), style: buttonStyle }, tr("bar.refresh")),
          h("button", { type: "button", onClick: toggleFullscreen, style: buttonStyle }, full ? tr("bar.exitFullscreen") : tr("bar.fullscreen")),
          h("button", { type: "button", onClick: () => setDockOpen((value) => !value), style: { ...buttonStyle, borderColor: dockOpen ? "var(--dsw-alias-brand-primary)" : undefined } }, dockOpen ? tr("bar.collapseDock") : tr("bar.openDock")),
          h("a", {
            href: PANEL_URL,
            target: "_blank",
            rel: "noreferrer",
            style: { ...buttonStyle, textDecoration: "none", color: "var(--dsw-alias-link)" },
          }, tr("bar.newWindow"))
        ),
        h("div", {
          style: { position: "relative", flex: 1, minHeight: 0, display: "flex", minWidth: 0 },
        },
          h("div", { style: { position: "relative", flex: 1, minWidth: 0, minHeight: 0 } },
            h("iframe", {
              key: nonce,
              src: PANEL_URL,
              title: tr("app.title"),
              allow: "clipboard-read; clipboard-write; fullscreen",
              style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "var(--dsw-alias-bg-base)" },
            }),
            showCover ? h("div", {
              style: {
                position: "absolute",
                inset: 0,
                zIndex: 5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                background: "var(--dsw-alias-bg-mask-1)",
                backdropFilter: "blur(4px)",
              },
            },
              h("div", {
                style: {
                  width: 460,
                  maxWidth: "90%",
                  padding: "28px 30px",
                  border: "1px solid var(--dsw-alias-border-l1)",
                  borderRadius: 16,
                  background: "var(--dsw-alias-bg-overlay)",
                  
                },
              },
                h("div", { style: { fontSize: 12, letterSpacing: 2, color: "var(--dsw-alias-label-tertiary)", marginBottom: 10 } }, tr("app.title")),
                h("h2", { style: { margin: "0 0 10px", fontSize: 20 } }, installed ? tr("bar.notStarted") : tr("cover.notFound")),
                h("p", { style: { margin: "0 0 12px", color: "var(--dsw-alias-label-secondary)", fontSize: 13, lineHeight: 1.8 } },
                  installed
                    ? tr("cover.bodyInstalled")
                    : tr("cover.bodyMissing", { root: status && status.workbenchRoot ? status.workbenchRoot : "—" })
                ),
                launcherOk ? h("p", { style: { margin: "0 0 16px", color: "var(--dsw-alias-link)", fontSize: 12 } }, tr("cover.launcherOk")) : null,
                startError ? h("p", { style: { margin: "0 0 12px", color: "var(--dsw-alias-state-error-primary)", fontSize: 12 } }, startError) : null,
                h("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } },
                  installed ? h("button", {
                    type: "button",
                    onClick: startWorkbench,
                    disabled: busy,
                    style: primaryButtonStyle,
                  }, busy ? tr("bar.starting") : tr("cover.startLocal")) : null,
                  h("button", {
                    type: "button",
                    onClick: () => setDismissed(true),
                    style: buttonStyle,
                  }, tr("cover.browseOnly"))
                ),
                h("div", { style: { marginTop: 14, fontSize: 11, color: "var(--dsw-alias-label-tertiary)", lineHeight: 1.7 } },
                  tr("cover.footDetect"),
                  h("br", null),
                  tr("cover.footSync")
                )
              )
            ) : null
          ),
          dockOpen ? h(CanvasChatDock, {
            sessionId,
            sessionsState,
            onPickSession: pickSession,
          }) : null
        )
      );
    }

    function apply(ctx) {
      runtimeCtx = ctx;
      try {
        if (ctx.locale && typeof ctx.locale.bind === "function") {
          translateFn = ctx.locale.bind(LOCALE_NS);
          ctx.effect(() => ctx.locale.register(LOCALE_NS, STRINGS));
        }
      } catch (error) {
        console.warn("[dsh-wujie-bridge] locale registration failed", error && error.message ? error.message : error);
      }
      try {
        if (typeof ctx.inject === "function") {
          ctx.inject(["remote.speech"], (scope) => {
            const service = scope && scope.remote && scope.remote.speech ? scope.remote.speech : null;
            if (!service) return;
            speechRemote = service;
            if (typeof scope.effect === "function") {
              scope.effect(() => () => {
                if (speechRemote === service) speechRemote = null;
              });
            }
          });
        }
      } catch {}
      ctx.slots.inject("main", () => ctx.slots.register({
        name: "main",
        key: MAIN_ID,
        locale: LOCALE_NS,
      }, WujiePage));
      ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
        name: "sidebar.panellist",
        id: MAIN_ID,
        order: 30,
        locale: LOCALE_NS,
        label: () => tr("app.title"),
      }, WujieIcon));
    }

    return { inject: ["slots", "sessions", "remote", "locale"], apply };
  },
});
