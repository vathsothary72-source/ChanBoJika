import React, { useRef, useState } from "react";
import { AiEngineId, AiExecutionMeta, Scene } from "../types";
import {
  Languages,
  Sparkles,
  Check,
  RefreshCw,
  Layers,
  Upload,
  FileAudio,
  Download,
  Mic,
  Square
} from "lucide-react";
import { getCharacter } from "../data/characters";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";

interface AITranslateModalProps {
  onApplyScenes: (scenes: Scene[], append: boolean) => void;
  onClose: () => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

function formatSrtTime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const ms = Math.round((totalSeconds - Math.floor(totalSeconds)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export const AITranslateModal: React.FC<AITranslateModalProps> = ({
  onApplyScenes,
  onClose,
  selectedAiEngine,
  onChangeAiEngine
}) => {
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };
  const [sourceText, setSourceText] = useState("");
  const [targetStyle, setTargetStyle] = useState("cinematic");
  const [isLoading, setIsLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [micSeconds, setMicSeconds] = useState(0);
  const [transcribeInfo, setTranscribeInfo] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micTimerRef = useRef<number | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const [translatedResult, setTranslatedResult] = useState<{
    summary?: string;
    scenes: Array<{
      id: string;
      characterId: string;
      emotion: string;
      text: string;
    }>;
    _aiMeta?: AiExecutionMeta;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg("ឯកសារធំជាង 16MB — សូមកាត់ខ្លី ឬបង្រួមសំឡេងជាមុនសិន");
      return;
    }

    setIsTranscribing(true);
    setErrorMsg(null);
    setTranscribeInfo(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("មិនអាចអានឯកសារសំឡេងបានទេ"));
        reader.readAsDataURL(file);
      });

      const base64 = dataUrl.split(",")[1] || "";
      const res = await fetch("/api/ai/transcribe-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: file.type || "audio/mp3"
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.transcript) {
        throw new Error(data.message || data.error || "មិនអាចដកស្រង់អត្ថបទពីសំឡេងបានទេ");
      }

      setSourceText(data.transcript);
      setTranscribeInfo(
        `${file.name} · ${data.modelUsed || "gemini-3.5-transcribe"}${
          data.latencyMs ? ` · ${data.latencyMs}ms` : ""
        }`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || "Transcription failed");
    } finally {
      setIsTranscribing(false);
    }
  };

  const transcribeAudioBlob = async (blob: Blob, label: string) => {
    setIsTranscribing(true);
    setErrorMsg(null);
    setTranscribeInfo(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("មិនអាចអានសំឡេងថតបានទេ"));
        reader.readAsDataURL(blob);
      });
      const base64 = dataUrl.split(",")[1] || "";
      const res = await fetch("/api/ai/transcribe-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || "audio/webm"
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.transcript) {
        throw new Error(data.message || data.error || "មិនអាចដកស្រង់អត្ថបទពីសំឡេងបានទេ");
      }
      setSourceText(data.transcript);
      setTranscribeInfo(
        `${label} · ${data.modelUsed || "gemini-3.5-transcribe"}${
          data.latencyMs ? ` · ${data.latencyMs}ms` : ""
        }`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || "Transcription failed");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleToggleMicRecord = async () => {
    if (isRecordingMic) {
      if (micTimerRef.current) {
        clearInterval(micTimerRef.current);
        micTimerRef.current = null;
      }
      if (micRecorderRef.current && micRecorderRef.current.state !== "inactive") {
        micRecorderRef.current.stop();
      }
      setIsRecordingMic(false);
      return;
    }

    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      micChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) micChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(micChunksRef.current, { type: "audio/webm" });
        void transcribeAudioBlob(blob, `Mic_${micSeconds || 1}s`);
      };
      recorder.start(200);
      micRecorderRef.current = recorder;
      setMicSeconds(0);
      setIsRecordingMic(true);
      micTimerRef.current = window.setInterval(() => {
        setMicSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg("មិនអាចបើកមីក្រូហ្វូនបានទេ — សូមអនុញ្ញាត Microphone Permission ក្នុង Browser!");
    }
  };

  const handleTranslate = async () => {
    if (!sourceText.trim()) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/ai/auto-translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText, targetStyle, selectedModel: activeAiEngine })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "ការបកប្រែជួបបញ្ហា សូមសាកល្បងម្តងទៀត");
      }

      const data = await res.json();
      if (data.scenes && Array.isArray(data.scenes)) {
        setTranslatedResult({
          summary: data.translatedKhmerSummary || "បានបកប្រែជាភាសាខ្មែរធម្មជាតិដោយជោគជ័យ",
          scenes: data.scenes,
          _aiMeta: data._aiMeta
        });
      } else {
        throw new Error("ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ");
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || "Failed to auto-translate");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!translatedResult?.scenes.length) return;
    let cursor = 0;
    const srtBlocks = translatedResult.scenes.map((scene, idx) => {
      const wordEst = Math.max(2.4, Math.min(8.5, scene.text.length * 0.085));
      const start = formatSrtTime(cursor);
      cursor += wordEst;
      const end = formatSrtTime(cursor);
      cursor += 0.25;
      return `${idx + 1}\n${start} --> ${end}\n${scene.text.trim()}\n`;
    });
    const blob = new Blob([srtBlocks.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `khmer_dubbing_${Date.now()}.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleApply = (append: boolean) => {
    if (!translatedResult) return;
    const formattedScenes: Scene[] = translatedResult.scenes.map((s, idx) => ({
      id: `scene-trans-${Date.now()}-${idx}`,
      characterId: s.characterId || "narrator",
      emotion: s.emotion || "ស្ងប់ស្ងាត់",
      text: s.text
    }));

    onApplyScenes(formattedScenes, append);
    onClose();
  };

  return (
    <div className="alen-panel rounded-2xl p-6 md:p-8 space-y-6">
      <div className="border-b border-cyan-400/20 pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/40">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-angkor text-luminous-cyan">
                  បកប្រែស្គ្រីប &amp; ដកស្រង់សំឡេង AI (Auto-Transcribe + Translate)
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-future font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                  GEMINI 3.5 TRANSCRIBE
                </span>
              </div>
              <p className="text-xs text-slate-200 font-khmer mt-0.5">
                បញ្ចូលឯកសារសំឡេង/វីដេអូ ឬស្គ្រីបបរទេស ដើម្បីដកស្រង់ជាអត្ថបទ បកប្រែជាខ្មែរធម្មជាតិ និងនាំចេញ .SRT
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint="translate"
              compact
            />
            <button
              onClick={onClose}
              className="text-xs text-slate-200 hover:text-white px-3 py-1.5 rounded-lg border border-cyan-400/30 hover:bg-cyan-500/15 cursor-pointer shrink-0"
            >
              បិទផ្ទាំង (Close)
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-[#060C1C] border border-cyan-400/25 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-cyan-100">
              <FileAudio className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-khmer">ដកស្រង់អត្ថបទពីសំឡេង / វីដេអូ (Audio/Video → Text)</span>
            </div>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,video/mp4,video/webm"
              onChange={handleAudioFileUpload}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isTranscribing}
                onClick={() => void handleToggleMicRecord()}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  isRecordingMic
                    ? "bg-rose-500/30 border-rose-400 text-rose-100 animate-pulse"
                    : "bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/40 text-emerald-100"
                }`}
              >
                {isRecordingMic ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    ឈប់ថត ({micSeconds}s)
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    និយាយ Mic → អត្ថបទ
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={isTranscribing || isRecordingMic}
                onClick={() => audioInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isTranscribing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    កំពុងដកស្រង់ AI...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    ជ្រើស MP3 / WAV / MP4
                  </>
                )}
              </button>
            </div>
          </div>

          {transcribeInfo && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-400/40 text-emerald-200 text-[11px] font-mono">
              Transcribed: {transcribeInfo}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-cyan-100">
                អត្ថបទដើម ឬស្គ្រីបបរទេស (Original Script)
              </label>
            </div>
            <textarea
              rows={8}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="បិទភ្ជាប់អត្ថបទជាភាសាអង់គ្លេស ចិន ថៃ វៀតណាម ឬបង្ហោះឯកសារសំឡេងខាងលើ..."
              className="w-full p-3.5 rounded-xl border border-cyan-400/30 focus:border-cyan-300 outline-none text-xs font-mono leading-relaxed bg-[#060C1C] text-white resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-cyan-200 whitespace-nowrap">រចនាប័ទ្ម:</span>
              <select
                value={targetStyle}
                onChange={(e) => setTargetStyle(e.target.value)}
                className="text-xs bg-[#060C1C] border border-cyan-400/30 rounded-lg px-2.5 py-1.5 text-white outline-none cursor-pointer"
              >
                <option value="cinematic">ភាពយន្ត និងរឿងនិទាន (Cinematic)</option>
                <option value="tiktok">វីដេអូខ្លី TikTok / Reel</option>
                <option value="formal">អត្ថាធិប្បាយបែបផ្លូវការ</option>
              </select>
            </div>

            <button
              onClick={handleTranslate}
              disabled={isLoading || isTranscribing || !sourceText.trim()}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  កំពុងវិភាគ និងបកប្រែ AI...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  បកប្រែស្វ័យប្រវត្តិតាមសាច់រឿង
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-cyan-100">
              លទ្ធផលបកប្រែ &amp; បែងចែកតួអង្គ (Translated Scenes)
            </span>
            {translatedResult && (
              <div className="flex items-center gap-2">
                {translatedResult._aiMeta && (
                  <span className="text-[10px] font-mono text-cyan-300 bg-[#060C1C] px-2 py-0.5 rounded border border-cyan-400/30">
                    {translatedResult._aiMeta.resolvedEngine} · {translatedResult._aiMeta.liveBackendModel}
                    {translatedResult._aiMeta.latencyMs ? ` · ${translatedResult._aiMeta.latencyMs}ms` : ""}
                  </span>
                )}
                <span className="text-[11px] font-mono text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded border border-amber-400/40">
                  {translatedResult.scenes.length} ឈុតសន្ទនា
                </span>
              </div>
            )}
          </div>

          <div className="min-h-[220px] max-h-[300px] overflow-y-auto p-3.5 rounded-xl border border-cyan-400/25 bg-[#060C1C] space-y-2.5">
            {!translatedResult && !isLoading && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-300">
                <Languages className="w-8 h-8 text-cyan-300 mb-2 opacity-80" />
                <p className="text-xs font-khmer">
                  ចុច &quot;បកប្រែស្វ័យប្រវត្តិតាមសាច់រឿង&quot; ដើម្បីឱ្យ AI បកប្រែ និងផ្គូផ្គងតួអង្គ
                </p>
              </div>
            )}

            {isLoading && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-cyan-200 space-y-2">
                <RefreshCw className="w-6 h-6 text-amber-300 animate-spin" />
                <p className="text-xs font-khmer">AI កំពុងបកប្រែជាភាសាខ្មែរធម្មជាតិ...</p>
              </div>
            )}

            {translatedResult &&
              translatedResult.scenes.map((scene, idx) => {
                const char = getCharacter(scene.characterId);
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-[#0A1328] border border-cyan-400/25 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-cyan-300">#{idx + 1}</span>
                        <span className={`px-2 py-0.2 rounded text-[11px] font-semibold border ${char.badgeColor}`}>
                          {char.khmerName} ({char.name})
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-200 font-khmer">{scene.emotion}</span>
                    </div>
                    <p className="text-xs text-white font-khmer leading-relaxed pt-1">{scene.text}</p>
                  </div>
                );
              })}
          </div>

          {translatedResult && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadSrt}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B152C] hover:bg-[#112042] text-amber-200 text-xs font-semibold border border-amber-400/35 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                ទាញយក .SRT
              </button>
              <button
                onClick={() => handleApply(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B152C] hover:bg-[#112042] text-cyan-100 text-xs font-semibold border border-cyan-400/30 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                បន្ថែមពីលើ (Append)
              </button>
              <button
                onClick={() => handleApply(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                ជំនួសសាច់រឿងទាំងមូល (Replace All)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
