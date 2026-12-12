import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  AlertCircle
} from "lucide-react";

type VoiceOptionId = string;
type PersonaId = "director" | "khmer_coach" | "story_partner";

interface LiveVoiceItem {
  id: string;
  displayName: string;
  desc: string;
  gender?: string;
}

interface TranscriptEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

const CORE_VOICE_OPTIONS: LiveVoiceItem[] = [
  { id: "Zephyr", displayName: "Zephyr (ផ្អែមរលូន)", desc: "សំឡេងរស់រវើក ច្បាស់លាស់" },
  { id: "Kore", displayName: "Kore (នារីទន់ភ្លន់)", desc: "សំឡេងនារីសុភាព កក់ក្តៅ" },
  { id: "Puck", displayName: "Puck (យុវជនរហ័ស)", desc: "សំឡេងស្វាហាប់ មានថាមពល" },
  { id: "Charon", displayName: "Charon (ជ្រៅមាំ)", desc: "សំឡេងភាពយន្ត ធ្ងន់ទំនុកចិត្ត" },
  { id: "Fenrir", displayName: "Fenrir (វីរបុរស)", desc: "សំឡេងអង់អាច ក្លាហាន" }
];

const PERSONA_OPTIONS: Array<{ id: PersonaId; label: string; desc: string }> = [
  {
    id: "director",
    label: "អ្នកដឹកនាំភាពយន្ត AI",
    desc: "ពិភាក្សាសាច់រឿង ប្លង់កាមេរ៉ា និងអារម្មណ៍តួអង្គ"
  },
  {
    id: "khmer_coach",
    label: "គ្រូបង្រៀនបញ្ចូលសំឡេង",
    desc: "ហាត់ដកដង្ហើម លើកដាក់សំឡេង និងការបញ្ចេញសំឡេងខ្មែរ"
  },
  {
    id: "story_partner",
    label: "ដៃគូសន្ទនាតួអង្គ",
    desc: "សន្ទនាឆ្លើយឆ្លងបែបសម្ដែងរឿងផ្ទាល់តាមពេលវេលាជាក់ស្តែង"
  }
];

function float32ToPcm16Base64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

const INTERPRETER_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: "km", label: "ភាសាខ្មែរ (Khmer)" },
  { code: "en", label: "English" },
  { code: "zh", label: "中文 (Chinese)" },
  { code: "th", label: "ภาษาไทย (Thai)" },
  { code: "vi", label: "Tiếng Việt (Vietnamese)" },
  { code: "ja", label: "日本語 (Japanese)" },
  { code: "ko", label: "한국어 (Korean)" },
  { code: "fr", label: "Français (French)" }
];

export const LiveVoiceStudio: React.FC = () => {
  const [voiceOptions, setVoiceOptions] = useState<LiveVoiceItem[]>(CORE_VOICE_OPTIONS);
  const [liveMode, setLiveMode] = useState<"assistant" | "interpreter">("assistant");
  const [targetLang, setTargetLang] = useState<string>("km");
  const [selectedVoice, setSelectedVoice] = useState<VoiceOptionId>("Zephyr");
  const [selectedPersona, setSelectedPersona] = useState<PersonaId>("director");
  const [thinkingMode, setThinkingMode] = useState<"fast" | "deep">("fast");
  const [proactiveVideo, setProactiveVideo] = useState<boolean>(true);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected">("idle");
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isCameraOn, setIsCameraOn] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [textInput, setTextInput] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  // Mutable refs to prevent stale closures inside WebAudio / WebSocket callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const isMutedRef = useRef<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraIntervalRef = useRef<number | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  };

  const stopCamera = () => {
    if (cameraIntervalRef.current !== null) {
      window.clearInterval(cameraIntervalRef.current);
      cameraIntervalRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  };

  const disconnectSession = () => {
    stopCamera();
    stopPlaybackQueue();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setMicLevel(0);
    setIsAiThinking(false);
    setStatus("idle");
  };

  useEffect(() => {
    fetch("/api/live/voices")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.voices) && data.voices.length > 0) {
          setVoiceOptions(data.voices);
        }
      })
      .catch(() => {});
    return () => {
      disconnectSession();
    };
  }, []);

  const appendTranscript = (role: "user" | "assistant", text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const merged = `${last.text} ${clean}`.replace(/\s{2,}/g, " ");
        return [...prev.slice(0, -1), { ...last, text: merged, timestamp: nowLabel }];
      }
      return [
        ...prev.slice(-30),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: clean,
          timestamp: nowLabel
        }
      ];
    });
  };

  const play24kHzPcmChunk = (base64Audio: string) => {
    const outCtx = outputAudioCtxRef.current;
    if (!outCtx) return;
    if (outCtx.state === "suspended") {
      outCtx.resume().catch(() => {});
    }

    const floatSamples = pcm16Base64ToFloat32(base64Audio);
    if (floatSamples.length === 0) return;

    const buffer = outCtx.createBuffer(1, floatSamples.length, 24000);
    buffer.getChannelData(0).set(floatSamples);

    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);

    const startAt = Math.max(outCtx.currentTime + 0.015, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const handleConnect = async () => {
    if (status !== "idle") {
      disconnectSession();
      return;
    }

    setErrorMsg(null);
    setStatus("connecting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws/live?mode=${encodeURIComponent(
        liveMode
      )}&targetLang=${encodeURIComponent(targetLang)}&voice=${encodeURIComponent(
        selectedVoice
      )}&persona=${encodeURIComponent(selectedPersona)}&thinking=${encodeURIComponent(
        thinkingMode
      )}&proactiveVideo=${proactiveVideo ? "1" : "0"}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        sourceNodeRef.current = source;
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          const inputData = ev.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < inputData.length; i++) {
            sumSq += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sumSq / Math.max(1, inputData.length));
          setMicLevel(isMutedRef.current ? 0 : Math.min(1, rms * 4.5));

          if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const b64 = float32ToPcm16Base64(inputData);
          ws.send(JSON.stringify({ audio: b64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.status === "connected") {
          setStatus("connected");
        } else if (msg.error) {
          setErrorMsg(String(msg.error));
          disconnectSession();
        } else if (msg.interactionStatus) {
          setIsAiThinking(msg.interactionStatus === "IN_PROGRESS");
        } else if (msg.interrupted) {
          stopPlaybackQueue();
        } else if (msg.audio) {
          play24kHzPcmChunk(msg.audio);
        } else if (msg.inputTranscript) {
          appendTranscript("user", msg.inputTranscript);
        } else if (msg.outputTranscript) {
          appendTranscript("assistant", msg.outputTranscript);
        }
      };

      ws.onerror = () => {
        setErrorMsg("ការភ្ជាប់ WebSocket សន្ទនាផ្ទាល់បានរអាក់រអួល។ សូមព្យាយាមម្តងទៀត។");
        disconnectSession();
      };

      ws.onclose = () => {
        disconnectSession();
      };
    } catch (err: any) {
      setErrorMsg(
        err?.message || "មិនអាចបើកមីក្រូហ្វូនបានទេ។ សូមអនុញ្ញាត Microphone ក្នុង Browser ជាមុនសិន។"
      );
      disconnectSession();
    }
  };

  const toggleCamera = async () => {
    if (isCameraOn) {
      stopCamera();
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }
      });
      cameraStreamRef.current = camStream;
      if (videoRef.current) {
        videoRef.current.srcObject = camStream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraOn(true);

      // Stream camera JPEG frames <= 1 FPS (every 1200ms)
      cameraIntervalRef.current = window.setInterval(() => {
        const ws = wsRef.current;
        const vid = videoRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN || !vid || vid.readyState < 2) return;

        if (!captureCanvasRef.current) {
          captureCanvasRef.current = document.createElement("canvas");
        }
        const canvas = captureCanvasRef.current;
        canvas.width = 480;
        canvas.height = 360;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
        ws.send(JSON.stringify({ video: base64 }));
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err?.message || "មិនអាចបើកកាមេរ៉ាបានទេ");
      stopCamera();
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !textInput.trim()) return;
    const clean = textInput.trim();
    ws.send(JSON.stringify({ text: clean }));
    appendTranscript("user", clean);
    setTextInput("");
  };

  return (
    <div className="alen-panel rounded-2xl p-6 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-cyan-400/20 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/40">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-angkor text-luminous-cyan">
              ស្ទូឌីយោសន្ទនាសំឡេងផ្ទាល់ (Real-Time Voice Partner)
            </h2>
            <p className="text-xs text-slate-200 font-khmer mt-0.5">
              និយាយឆ្លើយឆ្លងផ្ទាល់ 16kHz/24kHz PCM ជាមួយអ្នកដឹកនាំភាពយន្ត និងគ្រូសំឡេង AI ភ្លាមៗ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
              status === "connected"
                ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                : status === "connecting"
                ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
                : "bg-[#060C1C] text-slate-300 border-cyan-400/25"
            }`}
          >
            {status === "connected"
              ? "កំពុងភ្ជាប់ផ្ទាល់ (Live Audio)"
              : status === "connecting"
              ? "កំពុងភ្ជាប់..."
              : "រង់ចាំការភ្ជាប់"}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-bold px-2 py-0.5 rounded hover:bg-rose-900/60 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Controls */}
        <div className="space-y-4 bg-[#060C1C] rounded-xl p-5 border border-cyan-400/25">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={status !== "idle"}
              onClick={() => setLiveMode("assistant")}
              className={`px-2.5 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                liveMode === "assistant"
                  ? "bg-cyan-500/25 border-cyan-300 text-white"
                  : "bg-[#091227] border-cyan-400/20 text-slate-300"
              }`}
            >
              Director Partner
            </button>
            <button
              type="button"
              disabled={status !== "idle"}
              onClick={() => setLiveMode("interpreter")}
              className={`px-2.5 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                liveMode === "interpreter"
                  ? "bg-amber-400/20 border-amber-300 text-amber-200"
                  : "bg-[#091227] border-cyan-400/20 text-slate-300"
              }`}
            >
              បកប្រែសំឡេងផ្ទាល់
            </button>
          </div>

          {liveMode === "interpreter" ? (
            <div className="space-y-3 p-3 rounded-xl bg-[#091227] border border-amber-400/30">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-amber-200">
                  បកប្រែសំឡេងនិយាយទៅជា (Target Speech)
                </label>
                <span className="text-[10px] font-mono text-cyan-300">gemini-4-live-translate</span>
              </div>
              <select
                disabled={status !== "idle"}
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#050A17] border border-amber-400/35 text-xs text-white outline-none cursor-pointer disabled:opacity-60"
              >
                {INTERPRETER_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                និយាយជាភាសាណាក៏បាន ប្រព័ន្ធនឹងបកប្រែជាសំឡេងនិយាយផ្ទាល់ទៅកាន់ភាសាដែលបានជ្រើសរើសភ្លាមៗ។
              </p>
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold text-cyan-100 block mb-2">
                តួនាទីសន្ទនា (Studio Role)
              </label>
              <div className="space-y-2">
                {PERSONA_OPTIONS.map((p) => {
                  const active = selectedPersona === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={status !== "idle"}
                      onClick={() => setSelectedPersona(p.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer disabled:opacity-60 ${
                        active
                          ? "bg-cyan-500/20 border-cyan-300 text-white"
                          : "bg-[#091227] hover:bg-[#0D1936] border-cyan-400/20 text-slate-200"
                      }`}
                    >
                      <div className="text-xs font-bold text-amber-200">{p.label}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{p.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-cyan-100">
                ជ្រើសរើសសំឡេងឆ្លើយតប ({voiceOptions.length} Voices)
              </label>
              <span className="text-[10px] font-mono text-amber-300">
                {liveMode === "interpreter" ? "live-translate" : "gemini-4-live"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto pr-1">
              {liveMode === "interpreter" && (
                <button
                  type="button"
                  disabled={status !== "idle"}
                  onClick={() => setSelectedVoice("mirror")}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer disabled:opacity-60 ${
                    selectedVoice === "mirror"
                      ? "bg-amber-400/20 border-amber-300 text-white font-bold"
                      : "bg-[#091227] hover:bg-[#0D1936] border-cyan-400/20 text-slate-200"
                  }`}
                >
                  <span>Mirror Speaker Tone</span>
                  <span className="text-[10px] text-cyan-200 font-normal shrink-0">ដូចសំឡេងដើមអ្នកនិយាយ</span>
                </button>
              )}
              {voiceOptions.map((v) => {
                const active = selectedVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={status !== "idle"}
                    onClick={() => setSelectedVoice(v.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer disabled:opacity-60 ${
                      active
                        ? "bg-amber-400/20 border-amber-300 text-white font-bold"
                        : "bg-[#091227] hover:bg-[#0D1936] border-cyan-400/20 text-slate-200"
                    }`}
                  >
                    <span className="truncate">{v.displayName}</span>
                    <span className="text-[10px] text-cyan-200 font-normal shrink-0">{v.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {liveMode === "assistant" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={status !== "idle"}
                onClick={() => setThinkingMode((prev) => (prev === "fast" ? "deep" : "fast"))}
                className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                  thinkingMode === "deep"
                    ? "bg-cyan-500/25 border-cyan-300 text-cyan-100"
                    : "bg-[#091227] border-cyan-400/20 text-slate-300"
                }`}
              >
                {thinkingMode === "deep" ? "Deep Think (HIGH)" : "Fast Live Mode"}
              </button>
              <button
                type="button"
                disabled={status !== "idle"}
                onClick={() => setProactiveVideo((prev) => !prev)}
                className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                  proactiveVideo
                    ? "bg-amber-400/20 border-amber-300/60 text-amber-200"
                    : "bg-[#091227] border-cyan-400/20 text-slate-300"
                }`}
              >
                {proactiveVideo ? "Camera Proactive" : "Manual Camera"}
              </button>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={handleConnect}
              className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                status === "idle"
                  ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 hover:brightness-110 shadow-[0_0_20px_rgba(34,211,238,0.3)]"
                  : "bg-rose-500 hover:bg-rose-600 text-white"
              }`}
            >
              {status === "idle" ? (
                <>
                  <PhoneCall className="w-4 h-4" />
                  ចាប់ផ្តើមសន្ទនាសំឡេងផ្ទាល់
                </>
              ) : (
                <>
                  <PhoneOff className="w-4 h-4" />
                  បញ្ឈប់ការសន្ទនា
                </>
              )}
            </button>

            {status === "connected" && (
              <div className={`grid ${liveMode === "assistant" ? "grid-cols-2" : "grid-cols-1"} gap-2`}>
                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isMuted
                      ? "bg-rose-500/20 border-rose-400/50 text-rose-200"
                      : "bg-[#0B152C] border-cyan-400/35 text-cyan-100"
                  }`}
                >
                  {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {isMuted ? "បិទមីក្រូ" : "កំពុងបើកមីក្រូ"}
                </button>

                {liveMode === "assistant" && (
                  <button
                    type="button"
                    onClick={toggleCamera}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      isCameraOn
                        ? "bg-amber-400/20 border-amber-300/60 text-amber-200"
                        : "bg-[#0B152C] border-cyan-400/35 text-cyan-100"
                    }`}
                  >
                    {isCameraOn ? (
                      <CameraOff className="w-3.5 h-3.5" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    {isCameraOn ? "បិទកាមេរ៉ា" : "បើកកាមេរ៉ា 1fps"}
                  </button>
                )}
              </div>
            )}

            {/* Static bar input meter */}
            <div className="bg-[#091227] rounded-xl p-3 border border-cyan-400/20 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                  កម្រិតមីក្រូហ្វូន (16kHz PCM)
                </span>
                <span className="font-mono text-amber-300">{Math.round(micLevel * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-300 transition-[width] duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Transcript & Camera Preview */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {isCameraOn && (
            <div className="bg-[#060C1C] rounded-xl border border-cyan-400/30 p-3 flex items-center gap-4">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-40 h-28 object-cover rounded-lg border border-cyan-400/40 bg-black"
              />
              <div className="text-xs text-slate-200 space-y-1">
                <div className="font-bold text-amber-300">កំពុងផ្ញើរូបភាពកាមេរ៉ាផ្ទាល់ (1 FPS)</div>
                <p className="text-slate-300">
                  អ្នកអាចលើកវត្ថុ ឬបង្ហាញប្លង់ឈុតឆាកមុខកាមេរ៉ា ដើម្បីឲ្យអ្នកដឹកនាំ AI វិភាគភ្លាមៗ។
                </p>
              </div>
            </div>
          )}

          <div className="flex-1 bg-[#060C1C] rounded-xl border border-cyan-400/25 p-4 flex flex-col min-h-[360px]">
            <div className="flex items-center justify-between border-b border-cyan-400/15 pb-3 mb-3">
              <span className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                កំណត់ត្រាសន្ទនាផ្ទាល់ (Live Transcript)
                {isAiThinking && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[10px] text-cyan-200">
                    Deep Thinking...
                  </span>
                )}
              </span>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTranscripts([])}
                  className="text-[11px] text-slate-300 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  សម្អាត
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[360px]">
              {transcripts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-xs py-12 space-y-2">
                  <Mic className="w-8 h-8 text-cyan-400/40" />
                  <p>ចុច &quot;ចាប់ផ្តើមសន្ទនាសំឡេងផ្ទាល់&quot; រួចនិយាយជាភាសាខ្មែរ ឬអង់គ្លេស។</p>
                  <p className="text-[11px] text-slate-500">
                    ប្រើប្រាស់ស្ទ្រីម 16kHz PCM ចូល និង 24kHz PCM ចេញដោយរលូន។
                  </p>
                </div>
              ) : (
                transcripts.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${
                      entry.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                        entry.role === "user"
                          ? "bg-cyan-500/20 border-cyan-400/40 text-cyan-50"
                          : "bg-[#0B152C] border-amber-400/35 text-slate-100"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] mb-1 opacity-75">
                        <span className="font-bold text-amber-300">
                          {entry.role === "user" ? "អ្នក" : "J.K StudioAi Live"}
                        </span>
                        <span className="font-mono">{entry.timestamp}</span>
                      </div>
                      <p>{entry.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {liveMode === "assistant" && (
              <form onSubmit={handleSendText} className="mt-3 pt-3 border-t border-cyan-400/15 flex gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={status !== "connected"}
                  placeholder={
                    status === "connected"
                      ? "ឬវាយសារបញ្ជូនភ្លាមៗក្នុងអំឡុងពេលសន្ទនា..."
                      : "សូមចាប់ផ្តើមការសន្ទនាជាមុនសិន..."
                  }
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#091227] border border-cyan-400/25 focus:border-cyan-300 outline-none text-xs text-white disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={status !== "connected" || !textInput.trim()}
                  className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                  ផ្ញើ
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
