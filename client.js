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

    const buttonStyle = {
      border: "1px solid #1e2833",
      background: "#111821",
      color: "#b9c7d6",
      borderRadius: 7,
      padding: "3px 8px",
      fontSize: 11,
      cursor: "pointer",
    };
    const primaryButtonStyle = {
      ...buttonStyle,
      borderColor: "#2f9c8c",
      background: "#1f7f72",
      color: "#eafffb",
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

    function textFromContent(content) {
      if (typeof content === "string") return content;
      if (!Array.isArray(content)) return "";
      const parts = [];
      for (const block of content) {
        if (!block || typeof block !== "object") continue;
        if (block.type === "text" && typeof block.text === "string" && block.text.trim()) parts.push(block.text);
        else if (block.type === "image") parts.push("[图片]");
        else if (block.type === "tool-call") parts.push("[调用工具 " + (block.name || "?") + "]");
      }
      return parts.join("\n").trim();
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
          const text = textFromContent(message && message.content);
          if (text) out.push({ key: String(ev.seq !== undefined ? ev.seq : "u" + i), role: "user", text });
        } else if (ev.type === "assistant/message") {
          const message = ev.data && ev.data.message;
          const text = textFromContent(message && message.content);
          if (text) out.push({ key: String(ev.seq !== undefined ? ev.seq : "a" + i), role: "assistant", text });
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
      if (!AudioCtor) throw new Error("当前环境不支持音频处理");
      const decoder = new AudioCtor();
      let decoded = null;
      try {
        decoded = await decoder.decodeAudioData(arrayBuffer.slice(0));
      } finally {
        try { await decoder.close(); } catch {}
      }
      const seconds = Math.min(Number(decoded && decoded.duration) || 0, 120);
      if (!(seconds > 0)) throw new Error("录音内容为空");
      const frames = Math.max(1, Math.ceil(seconds * 16000));
      const OfflineCtor = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineCtor) throw new Error("当前环境不支持音频重采样");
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
      const message = error && error.message ? String(error.message) : String(error || "未知错误");
      if (name === "NotAllowedError" || name === "SecurityError" || /permission|denied|not allowed/i.test(message)) return "麦克风权限被拒绝，请在系统/应用设置中允许后重试";
      if (name === "NotFoundError" || name === "DevicesNotFoundError" || /no.*microphone|device not found/i.test(message)) return "没有找到可用的麦克风设备";
      if (/empty|no speech|没有识别|未识别/i.test(message)) return "没有识别到文字，请靠近麦克风再试一次";
      return "语音识别失败：" + message;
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
          setLoad({ ready: false, error: "先在对话里发一条消息，再回到画布。", snapshot: null, eventWindow: null });
          return undefined;
        }
        const sessions = runtimeCtx && (runtimeCtx.sessions || (typeof runtimeCtx.get === "function" ? runtimeCtx.get("sessions") : null));
        if (!sessions || typeof sessions.retain !== "function") {
          setLoad({ ready: false, error: "DSH 会话服务不可用。", snapshot: null, eventWindow: null });
          return undefined;
        }
        try {
          reference = sessions.retain(sessionId, { source: "gateway" });
        } catch (error) {
          setLoad({ ready: false, error: "无法连接会话：" + (error && error.message ? error.message : String(error)), snapshot: null, eventWindow: null });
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
          if (!cancelled) setLoad({ ready: false, error: "会话加载失败：" + (error && error.message ? error.message : String(error)), snapshot: null, eventWindow: null });
        });
        return () => {
          cancelled = true;
          for (const stop of unsubs) { try { stop(); } catch {} }
          bindingRef.current = null;
          try { if (reference && typeof reference.release === "function") reference.release(); } catch {}
        };
      }, [sessionId]);

      const messages = React.useMemo(() => extractMessages(load.eventWindow), [load.eventWindow]);
      const running = Boolean(load.snapshot && load.snapshot.running);
      const messagesSignature = messages.length + "|" + messages.reduce((sum, item) => sum + String(item.text || "").length, 0);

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
            throw new Error((result.error && result.error.message) || "发送失败");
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
          setVoiceError("官方语音输入服务未就绪，请确认 DSH 的「语音输入」已启用");
          return;
        }
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder === "undefined") {
          setVoiceError("当前环境不支持麦克风录音");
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
              reject(new Error("录音失败"));
            };
            try { recorder.stop(); } catch (error) { settled = true; reject(error); }
          });
          try { current.stream.getTracks().forEach((track) => track.stop()); } catch {}
          if (!blob || !blob.size) throw new Error("没有录到声音，请重试");
          const speech = getSpeechRemote();
          if (!speech || typeof speech.transcribe !== "function") throw new Error("官方语音输入服务未就绪，请确认 DSH 的「语音输入」已启用");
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
                throw new Error(failure.message || detail || "语音识别服务返回失败");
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
            setVoiceError("没有识别到文字，请靠近麦克风再试一次");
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
      if (sessionId && !rows.some((row) => row.id === sessionId)) rows.unshift({ id: sessionId, title: "当前会话" });

      return h("div", {
        style: {
          width: 360,
          minWidth: 300,
          maxWidth: "45vw",
          display: "flex",
          flexDirection: "column",
          borderLeft: "1px solid #1e2833",
          background: "#0d131b",
          color: "#dbe6f1",
          height: "100%",
          minHeight: 0,
          flex: "0 0 auto",
        },
      },
        h("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", borderBottom: "1px solid #1e2833", fontSize: 12 } },
          h("span", { style: { fontWeight: 600 } }, "DSH 对话"),
          h("span", { style: { color: running ? "#e5b567" : load.ready ? "#39d3b8" : "#f08a7e", fontSize: 11, marginRight: "auto" } },
            load.error ? "未连接" : !load.ready ? "连接中…" : running ? "正在思考…" : "在线"
          ),
          h("button", { type: "button", onClick: stop, disabled: !running, style: { ...buttonStyle, opacity: running ? 1 : 0.45 } }, "停止")
        ),
        h("div", { style: { display: "flex", gap: 6, padding: "6px 10px", borderBottom: "1px solid #1e2833" } },
          h("select", {
            value: sessionId || "",
            onChange: (event) => onPickSession(event.target.value),
            style: { flex: 1, minWidth: 0, background: "#111821", color: "#dbe6f1", border: "1px solid #1e2833", borderRadius: 6, padding: "4px 6px", fontSize: 12 },
          }, rows.length === 0
            ? h("option", { value: "" }, "没有会话")
            : rows.map((row) => h("option", { key: row.id, value: row.id }, (row.title || row.id).slice(0, 48)))),
          h("button", { type: "button", onClick: () => { setDraft(""); setActionError(""); }, style: buttonStyle, title: "清空输入框" }, "清空")
        ),
        h("div", { ref: scrollerRef, style: { flex: 1, minHeight: 0, overflowY: "auto", padding: "10px", display: "flex", flexDirection: "column", gap: 8 } },
          !load.error && messages.length === 0 && load.ready
            ? h("div", { style: { color: "#6b7a89", fontSize: 12, lineHeight: 1.8 } }, "这个会话还没有消息。直接在下面输入，就会发送给 DSH Agent。")
            : null,
          messages.map((message) => h("div", {
            key: message.key,
            style: {
              alignSelf: message.role === "user" ? "flex-end" : "flex-start",
              maxWidth: "94%",
              padding: "8px 10px",
              borderRadius: 10,
              background: message.role === "user" ? "#1f4058" : "#172230",
              color: "#e7eef6",
              fontSize: 12.5,
              lineHeight: 1.65,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              border: "1px solid " + (message.role === "user" ? "#2a5b7c" : "#223346"),
            },
          }, message.text)),
          running ? h("div", { style: { color: "#e5b567", fontSize: 12, padding: "4px 2px" } }, "DSH 正在思考…回复完成后会出现在这里。") : null,
          load.error ? h("div", { style: { color: "#f08a7e", fontSize: 12, lineHeight: 1.7, marginTop: "auto" } }, load.error) : null,
          actionError ? h("div", { style: { color: "#f08a7e", fontSize: 12, lineHeight: 1.7 } }, actionError) : null
        ),
        h("div", { style: { display: "flex", gap: 6, padding: "8px 10px", borderTop: "1px solid #1e2833", alignItems: "flex-end" } },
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
            placeholder: "在这里直接对 DeepSeek 说话，Enter 发送，Shift+Enter 换行",
            rows: 2,
            style: { flex: 1, minWidth: 0, height: 72, minHeight: 72, boxSizing: "border-box", resize: "vertical", background: "#111821", color: "#e7eef6", border: "1px solid #1e2833", borderRadius: 8, padding: "6px 8px", fontSize: 12.5, lineHeight: 1.5, fontFamily: "inherit" },
          }),
          h("div", { style: { display: "flex", flexDirection: "column", gap: 6, alignItems: "center", flexShrink: 0 } },
            h("button", { type: "button", onClick: () => { void send(); }, disabled: sending || !draft.trim() || !load.ready, style: { ...primaryButtonStyle, height: 34, boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: sending || !draft.trim() || !load.ready ? 0.45 : 1, padding: "0 14px" } }, sending ? "发送中…" : "发送"),
            h("button", {
              type: "button",
              onClick: onVoiceClick,
              disabled: sending || !load.ready || voiceState === "requesting" || voiceState === "transcribing",
              title: voiceState === "recording" ? "点击停止并识别" : voiceState === "requesting" ? "等待麦克风授权…" : voiceState === "transcribing" ? "正在识别…" : "语音输入（使用 DSH 官方语音识别）",
              "aria-label": voiceState === "recording" ? "停止并识别" : "语音输入",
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
                background: voiceState === "recording" ? "rgba(240,138,126,0.16)" : "transparent",
                color: voiceState === "recording" ? "#f08a7e" : "var(--dsw-alias-label-secondary, #b9c7d6)",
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
          ? h("div", { style: { padding: "0 10px 6px", fontSize: 11, color: "#e5b567", lineHeight: 1.6 } },
              voiceState === "recording" ? "正在录音…再次点击麦克风按钮停止并识别到输入框" : voiceState === "requesting" ? "等待麦克风授权…" : "正在用 DSH 官方语音识别转换…")
          : null,
        voiceError
          ? h("div", { style: { padding: "0 10px 6px", fontSize: 11, color: "#f08a7e", lineHeight: 1.6 } }, voiceError)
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
            if (!stopped) setStatus((current) => current || { ok: false, error: "无法连接画布服务" });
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
          if (!response.ok || body.ok === false) throw new Error(body.error || "启动失败");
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
        ? "检查本机工作台…"
        : gatewayOk
          ? `网关在线${comfyOk ? " · ComfyUI 在线" : " · ComfyUI 离线"}`
          : status.starting
            ? "本机工作台启动中…"
            : "本机工作台未启动";
      const statusColor = gatewayOk ? (comfyOk ? "#39d3b8" : "#e5b567") : "#f08a7e";

      return h("div", {
        ref: boxRef,
        style: {
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
          background: "#0a0e13",
          color: "#e7eef6",
        },
      },
        h("div", {
          style: {
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 10px",
            borderBottom: "1px solid #1e2833",
            fontSize: 12,
            flex: "0 0 auto",
          },
        },
          h("span", { style: { color: "#dbe6f1", fontWeight: 600, marginRight: 4 } }, "无界画布"),
          h("span", { style: { color: statusColor, fontSize: 11, marginRight: "auto" } }, statusText),
          !gatewayOk && installed ? h("button", {
            type: "button",
            onClick: startWorkbench,
            disabled: busy,
            style: primaryButtonStyle,
          }, busy ? "正在启动…" : "启动工作台") : null,
          h("button", { type: "button", onClick: () => setNonce((value) => value + 1), style: buttonStyle }, "刷新"),
          h("button", { type: "button", onClick: toggleFullscreen, style: buttonStyle }, full ? "退出全屏" : "全屏"),
          h("button", { type: "button", onClick: () => setDockOpen((value) => !value), style: { ...buttonStyle, borderColor: dockOpen ? "#2f9c8c" : undefined } }, dockOpen ? "收起对话" : "对话"),
          h("a", {
            href: PANEL_URL,
            target: "_blank",
            rel: "noreferrer",
            style: { ...buttonStyle, textDecoration: "none", color: "#7fc9bd" },
          }, "新窗口")
        ),
        h("div", {
          style: { position: "relative", flex: 1, minHeight: 0, display: "flex", minWidth: 0 },
        },
          h("div", { style: { position: "relative", flex: 1, minWidth: 0, minHeight: 0 } },
            h("iframe", {
              key: nonce,
              src: PANEL_URL,
              title: "无界画布",
              allow: "clipboard-read; clipboard-write; fullscreen",
              style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "#0a0e13" },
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
                background: "rgba(5,8,11,.86)",
                backdropFilter: "blur(4px)",
              },
            },
              h("div", {
                style: {
                  width: 460,
                  maxWidth: "90%",
                  padding: "28px 30px",
                  border: "1px solid #1e2833",
                  borderRadius: 16,
                  background: "#0f151d",
                  boxShadow: "0 20px 60px rgba(0,0,0,.45)",
                },
              },
                h("div", { style: { fontSize: 12, letterSpacing: 2, color: "#8593a5", marginBottom: 10 } }, "无界画布"),
                h("h2", { style: { margin: "0 0 10px", fontSize: 20 } }, installed ? "本机工作台未启动" : "未找到无界工作台"),
                h("p", { style: { margin: "0 0 12px", color: "#9aa6b8", fontSize: 13, lineHeight: 1.8 } },
                  installed
                    ? "无界画布需要本机网关和 ComfyUI。启动会运行你已安装的工作台（含 ComfyUI），不会重复安装。"
                    : `没有找到工作台目录：${status && status.workbenchRoot ? status.workbenchRoot : "—"}。请先安装，或在插件配置里填写 workbenchRoot。`
                ),
                launcherOk ? h("p", { style: { margin: "0 0 16px", color: "#7fc9bd", fontSize: 12 } }, "检测到启动器已在运行，可直接启动画布。") : null,
                startError ? h("p", { style: { margin: "0 0 12px", color: "#f08a7e", fontSize: 12 } }, startError) : null,
                h("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } },
                  installed ? h("button", {
                    type: "button",
                    onClick: startWorkbench,
                    disabled: busy,
                    style: primaryButtonStyle,
                  }, busy ? "正在启动…" : "启动本机工作台") : null,
                  h("button", {
                    type: "button",
                    onClick: () => setDismissed(true),
                    style: buttonStyle,
                  }, "仅浏览画布")
                ),
                h("div", { style: { marginTop: 14, fontSize: 11, color: "#5c6a7a", lineHeight: 1.7 } },
                  "启动后会自动检测网关；ComfyUI 准备好后即可生成。",
                  h("br", null),
                  "本页画布数据与浏览器里直接打开的画布互不相通（不同源），传输请用画布内的导入/导出。"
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
      }, WujiePage));
      ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
        name: "sidebar.panellist",
        id: MAIN_ID,
        order: 30,
        label: () => "无界画布",
      }, WujieIcon));
    }

    return { inject: ["slots", "sessions", "remote"], apply };
  },
});
