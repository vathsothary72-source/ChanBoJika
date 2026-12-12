import React, { useRef, useState } from "react";
import { CHARACTERS } from "../data/characters";
import {
  Play,
  Square,
  Download,
  Volume2,
  RefreshCw,
  Wand2,
  Info,
  Mic,
  Upload,
  Users,
  Plus,
  Trash2
} from "lucide-react";
import {
  downloadFile,
  STUDIO_PRESETS,
  applyStudioMastering,
  humanizeScriptDialogue,
  VoiceSynthesisEngine
} from "../utils/audio";
import { AiEngineId, AiExecutionMeta, StudioMasterPreset } from "../types";
import { StudioVocalMaster } from "./StudioVocalMaster";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";

interface QuickVoiceStudioProps {
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

const GEMINI_VOICE_OPTIONS = [
  { id: "Aoede", label: "Aoede (សំឡេងស្រីទន់ភ្លន់)" },
  { id: "Kore", label: "Kore (សំឡេងស្រីច្បាស់លាស់)" },
  { id: "Leda", label: "Leda (សំឡេងស្រីយុវវ័យ)" },
  { id: "Zephyr", label: "Zephyr (សំឡេងកណ្តាលធម្មជាតិ)" },
  { id: "Puck", label: "Puck (សំឡេងប្រុសរហ័សរហួន)" },
  { id: "Charon", label: "Charon (សំឡេងប្រុសម៉ឺងម៉ាត់)" },
  { id: "Fenrir", label: "Fenrir (សំឡេងប្រុសធ្ងន់ខ្លាំង)" },
  { id: "Orus", label: "Orus (សំឡេងប្រុសនិទានរឿង)" }
];

interface DialogueTurnDraft {
  id: string;
  speakerKey: "A" | "B";
  text: string;
  style?: string;
}

export const QuickVoiceStudio: React.FC<QuickVoiceStudioProps> = ({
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

  const [voiceMode, setVoiceMode] = useState<"single" | "dual">("single");
  const [selectedCharId, setSelectedCharId] = useState<string>("sreymom");
  const [text, setText] = useState<string>("");
  const [rate, setRate] = useState<string>("-2%");
  const [pitch, setPitch] = useState<string>("+0Hz");
  const [voiceEngine, setVoiceEngine] = useState<VoiceSynthesisEngine>("auto");
  const [actingStyle, setActingStyle] = useState<string>(
    "Natural, expressive Cambodian Khmer cinema narration"
  );

  // Dual-speaker Podcast / Dialogue state
  const [speakerAName, setSpeakerAName] = useState<string>("ពិសិដ្ឋ");
  const [speakerAVoice, setSpeakerAVoice] = useState<string>("Charon");
  const [speakerBName, setSpeakerBName] = useState<string>("ស្រីមុំ");
  const [speakerBVoice, setSpeakerBVoice] = useState<string>("Aoede");
  const [dualTurns, setDualTurns] = useState<DialogueTurnDraft[]>([
    { id: "turn-1", speakerKey: "A", text: "" },
    { id: "turn-2", speakerKey: "B", text: "" }
  ]);

  // Mic Recorder & AI Transcribe state
  const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);
  const [micSeconds, setMicSeconds] = useState<number>(0);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const micTimerRef = useRef<number | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isHumanizing, setIsHumanizing] = useState<boolean>(false);
  const [actingTip, setActingTip] = useState<string | null>(null);
  const [humanizeMeta, setHumanizeMeta] = useState<AiExecutionMeta | null>(null);

  const [currentPreset, setCurrentPreset] = useState<StudioMasterPreset>(STUDIO_PRESETS.cinematic);
  const [isMasteringEnabled, setIsMasteringEnabled] = useState<boolean>(true);

  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedChar = CHARACTERS.find((c) => c.id === selectedCharId) || CHARACTERS[0];

  const actingPresets = [
    { label: "ធម្មជាតិភាពយន្ត (Cinema)", style: "Natural, expressive Cambodian Khmer cinema narration" },
    { label: "រំជើបរំជួលខ្លាំង (Dramatic)", style: "Deeply emotional, dramatic film dubbing performance" },
    { label: "ខ្សឹបអាថ៌កំបាំង (Mysterious)", style: "Soft, suspenseful whisper and mysterious tone" },
    { label: "រីករាយស្វាហាប់ (Cheerful)", style: "Cheerful, upbeat, warm storyteller voice" },
    { label: "ព័ត៌មានផ្លូវការ (Broadcast)", style: "Clear, authoritative news anchor tone" }
  ];

  const transcribeBlobIntoInput = async (blob: Blob, mimeType: string) => {
    setIsTranscribing(true);
    setErrorMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("មិនអាចអានឯកសារសំឡេងបានទេ"));
        reader.readAsDataURL(blob);
      });
      const audioBase64 = dataUrl.split(",")[1] || "";
      const res = await fetch("/api/ai/transcribe-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64, mimeType })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.transcript) {
        throw new Error(data.message || data.error || "មិនអាចបំប្លែងសំឡេងទៅជាអក្សរបានទេ");
      }
      if (voiceMode === "single") {
        setText((prev) => (prev.trim() ? `${prev.trim()}\n${data.transcript}` : data.transcript));
      } else {
        setDualTurns((prev) => [
          ...prev.filter((t) => t.text.trim().length > 0),
          {
            id: `turn-${Date.now()}`,
            speakerKey: prev.length % 2 === 0 ? "A" : "B",
            text: data.transcript
          }
        ]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Transcription failed");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleToggleMicTranscribe = async () => {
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
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) micChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(micChunksRef.current, { type: "audio/webm" });
        void transcribeBlobIntoInput(blob, "audio/webm");
      };
      rec.start(200);
      micRecorderRef.current = rec;
      setIsRecordingMic(true);
      setMicSeconds(0);
      micTimerRef.current = window.setInterval(() => setMicSeconds((s) => s + 1), 1000);
    } catch {
      setErrorMsg("មិនអាចបើកមីក្រូហ្វូនបានទេ សូមអនុញ្ញាត Microphone Permission!");
    }
  };

  const handleUploadAudioToTranscribe = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setErrorMsg("ឯកសារសំឡេងធំជាង 16MB!");
      return;
    }
    void transcribeBlobIntoInput(file, file.type || "audio/mp3");
  };

  const handleHumanizeDialogue = async () => {
    if (!text.trim()) return;
    setIsHumanizing(true);
    setActingTip(null);
    setHumanizeMeta(null);
    setErrorMsg(null);
    try {
      const res = await humanizeScriptDialogue(
        text,
        selectedChar.id,
        "ធម្មជាតិ",
        "បញ្ចូលសំឡេងភាពយន្ត",
        activeAiEngine
      );
      if (res.humanizedText) setText(res.humanizedText);
      if (res.actingDirection) setActingTip(res.actingDirection);
      if (res.suggestedRate) setRate(res.suggestedRate);
      if (res.suggestedPitch) setPitch(res.suggestedPitch);
      if (res._aiMeta) setHumanizeMeta(res._aiMeta);
    } catch (err: any) {
      setErrorMsg(err?.message || "មិនអាចកែលម្អពាក្យពេចន៍បានទេ");
    } finally {
      setIsHumanizing(false);
    }
  };

  const handleGenerateAndPlay = async () => {
    if (isPlaying && audioElement) {
      audioElement.pause();
      setIsPlaying(false);
      return;
    }

    setErrorMsg(null);

    if (voiceMode === "dual") {
      const validTurns = dualTurns.filter((t) => t.text.trim().length > 0);
      if (validTurns.length === 0) {
        setErrorMsg("សូមសរសេរប្រយោគសន្ទនាយ៉ាងតិច ១ វគ្គសម្រាប់ Speaker A ឬ B!");
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch("/api/tts/dual-speaker", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            turns: validTurns.map((t) => ({
              speaker: t.speakerKey === "A" ? speakerAName : speakerBName,
              text: t.text.trim(),
              style: t.style
            })),
            speakerA: { name: speakerAName || "SpeakerA", voiceName: speakerAVoice },
            speakerB: { name: speakerBName || "SpeakerB", voiceName: speakerBVoice }
          })
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.message || errJson.error || "Dual-speaker synthesis failed");
        }
        const rawBlob = await res.blob();
        let finalBlob = rawBlob;
        if (isMasteringEnabled && currentPreset.id !== "bypass") {
          try {
            finalBlob = await applyStudioMastering(rawBlob, currentPreset);
          } catch {
            // keep rawBlob
          }
        }
        const url = URL.createObjectURL(finalBlob);
        setAudioBlob(finalBlob);
        const audio = new Audio(url);
        audio.onended = () => setIsPlaying(false);
        await audio.play();
        setAudioElement(audio);
        setIsPlaying(true);
      } catch (e: any) {
        setErrorMsg(e?.message || "មិនអាចបង្កើតសំឡេងសន្ទនា ២ នាក់បានទេ");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!text.trim()) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          characterId: selectedChar.id,
          voiceShortName: selectedChar.voiceShortName,
          rate,
          pitch,
          voiceEngine,
          actingStyle
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "Voice generation failed");
      }
      const rawBlob = await res.blob();

      let finalBlob = rawBlob;
      if (isMasteringEnabled && currentPreset.id !== "bypass") {
        try {
          finalBlob = await applyStudioMastering(rawBlob, currentPreset);
        } catch (mErr) {
          console.warn("Studio mastering fallback:", mErr);
        }
      }

      const url = URL.createObjectURL(finalBlob);
      setAudioBlob(finalBlob);

      const audio = new Audio(url);
      audio.onended = () => setIsPlaying(false);
      await audio.play();
      setAudioElement(audio);
      setIsPlaying(true);
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e?.message || "មិនអាចបង្កើតសំឡេងបានទេ");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!audioBlob) return;
    const ext = audioBlob.type.includes("wav") ? "wav" : "mp3";
    downloadFile(
      audioBlob,
      `jk_studio_${voiceMode === "dual" ? "podcast" : selectedChar.id}_${currentPreset.id}_${Date.now()}.${ext}`,
      audioBlob.type
    );
  };

  const dualReady = dualTurns.some((t) => t.text.trim().length > 0);

  return (
    <div className="alen-panel rounded-2xl p-6 md:p-8 space-y-6">
      {/* Top Banner */}
      <div className="border-b border-cyan-400/20 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/40">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-angkor text-luminous-cyan">
                ស្ទូឌីយោបញ្ចេញសំឡេងផ្ទាល់ (Direct Voice &amp; Dual-Speaker Studio)
              </h2>
              <p className="text-xs text-slate-200 font-khmer mt-0.5">
                បំប្លែងអត្ថបទខ្មែរទៅជាសំឡេងនិយាយ ១ នាក់ ឬសន្ទនា ២ នាក់ (Dual-Speaker WAV) ព្រមទាំងដកស្រង់អត្ថបទពី Mic
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint="humanize"
              compact
            />
            <div className="inline-flex rounded-xl bg-[#060C1C] p-1 border border-cyan-400/30">
              <button
                type="button"
                onClick={() => setVoiceMode("single")}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  voiceMode === "single" ? "bg-cyan-400 text-slate-950" : "text-slate-300"
                }`}
              >
                ១ នាក់ (Solo)
              </button>
              <button
                type="button"
                onClick={() => setVoiceMode("dual")}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  voiceMode === "dual" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>២ នាក់ (Dialogue)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <StudioVocalMaster
        currentPreset={currentPreset}
        onSelectPreset={setCurrentPreset}
        isMasteringEnabled={isMasteringEnabled}
        onToggleMastering={setIsMasteringEnabled}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Mic-to-Text & Audio Upload Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#060C1C] border border-cyan-400/25">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleMicTranscribe()}
                disabled={isTranscribing}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 ${
                  isRecordingMic
                    ? "bg-rose-500 text-white"
                    : "bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>
                  {isRecordingMic
                    ? `ឈប់ថត & ដកស្រង់ (${micSeconds}s)`
                    : isTranscribing
                      ? "កំពុងដកស្រង់ AI..."
                      : "និយាយដាក់ Mic → អក្សរ"}
                </span>
              </button>

              <input
                ref={audioUploadRef}
                type="file"
                accept="audio/*"
                onChange={handleUploadAudioToTranscribe}
                className="hidden"
              />
              <button
                type="button"
                disabled={isTranscribing}
                onClick={() => audioUploadRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>ដកស្រង់ពី MP3/WAV</span>
              </button>
            </div>

            {voiceMode === "single" && (
              <button
                onClick={handleHumanizeDialogue}
                disabled={isHumanizing || !text.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/40 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                <Wand2 className={`w-3.5 h-3.5 text-amber-300 ${isHumanizing ? "animate-spin" : ""}`} />
                <span>{isHumanizing ? "កំពុងកែលម្អ..." : "AI Humanize"}</span>
              </button>
            )}
          </div>

          {voiceMode === "single" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#060C1C] border border-cyan-400/25">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-cyan-200">ម៉ាស៊ីនសំឡេង:</span>
                  <select
                    value={voiceEngine}
                    onChange={(e) => setVoiceEngine(e.target.value as VoiceSynthesisEngine)}
                    className="text-xs bg-[#091227] border border-cyan-400/35 rounded-lg px-2.5 py-1 text-white outline-none cursor-pointer"
                  >
                    <option value="auto">Auto Hybrid (Khmer Neural + Gemini 3.8)</option>
                    <option value="gemini_lite">Gemini 3.8 Flash Lite TTS (24kHz WAV)</option>
                    <option value="gemini_pro">Gemini 3.8 Expressive Pro (Acting + Cues)</option>
                  </select>
                </div>
                {voiceEngine !== "auto" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={actingStyle}
                      onChange={(e) => setActingStyle(e.target.value)}
                      className="text-[11px] bg-[#091227] border border-amber-400/35 rounded-lg px-2 py-1 text-amber-200 outline-none cursor-pointer"
                    >
                      {actingPresets.map((p) => (
                        <option key={p.style} value={p.style}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    {voiceEngine === "gemini_pro" && (
                      <div className="flex items-center gap-1">
                        {["<breath>", "<laugh>", "<gasp>"].map((cue) => (
                          <button
                            key={cue}
                            type="button"
                            onClick={() => setText((prev) => `${prev.trim()} ${cue} `)}
                            className="px-1.5 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/30 border border-amber-400/35 text-[10px] font-mono text-amber-200 cursor-pointer"
                          >
                            {cue}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <textarea
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="បញ្ចូល ឬបិទភ្ជាប់អត្ថបទភាសាខ្មែរនៅទីនេះ..."
                className="w-full p-4 rounded-xl border border-cyan-400/30 focus:border-cyan-300 outline-none text-sm font-khmer leading-relaxed bg-[#060C1C] text-white resize-none placeholder-slate-500"
              />

              {actingTip && (
                <div className="p-3 bg-cyan-950/50 border border-cyan-400/35 rounded-xl flex items-start gap-2 text-xs text-cyan-100">
                  <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <div>
                      <span className="font-semibold text-amber-200">ការណែនាំពីអ្នកដឹកនាំបញ្ចូលសំឡេង: </span>
                      <span>{actingTip}</span>
                    </div>
                    {humanizeMeta && (
                      <div className="font-mono text-[10px] text-cyan-300">
                        AI Live: {humanizeMeta.resolvedEngine} · {humanizeMeta.liveBackendModel}
                        {humanizeMeta.latencyMs ? ` · ${humanizeMeta.latencyMs}ms` : ""}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end text-xs text-slate-300 font-mono">
                <span>
                  តួអក្សរ: {text.length} | ពាក្យ: {text.trim() ? text.trim().split(/\s+/).length : 0}
                </span>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-100">
                  បន្ទាត់សន្ទនារវាងតួអង្គ ២ នាក់ (Gemini 3.8 Dual-Speaker WAV)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDualTurns((prev) => [
                      ...prev,
                      {
                        id: `turn-${Date.now()}`,
                        speakerKey: prev.length % 2 === 0 ? "A" : "B",
                        text: ""
                      }
                    ])
                  }
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-bold text-cyan-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>បន្ថែមវគ្គ</span>
                </button>
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {dualTurns.map((turn, idx) => (
                  <div
                    key={turn.id}
                    className="p-3 rounded-xl bg-[#060C1C] border border-cyan-400/25 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
                        <select
                          value={turn.speakerKey}
                          onChange={(e) =>
                            setDualTurns((prev) =>
                              prev.map((x) =>
                                x.id === turn.id
                                  ? { ...x, speakerKey: e.target.value as "A" | "B" }
                                  : x
                              )
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#091227] border border-amber-400/40 text-xs font-bold text-amber-200 outline-none"
                        >
                          <option value="A">Speaker A: {speakerAName || "តួទី ១"}</option>
                          <option value="B">Speaker B: {speakerBName || "តួទី ២"}</option>
                        </select>
                      </div>
                      {dualTurns.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDualTurns((prev) => prev.filter((x) => x.id !== turn.id))
                          }
                          className="p-1 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={turn.text}
                      onChange={(e) =>
                        setDualTurns((prev) =>
                          prev.map((x) => (x.id === turn.id ? { ...x, text: e.target.value } : x))
                        )
                      }
                      placeholder="វាយពាក្យសន្ទនាសម្រាប់តួអង្គនេះ..."
                      className="w-full p-2.5 rounded-lg bg-[#040814] border border-cyan-400/25 focus:border-cyan-300 text-xs text-white outline-none placeholder-slate-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={handleGenerateAndPlay}
              disabled={isLoading || (voiceMode === "single" ? !text.trim() : !dualReady)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs transition-all shadow-[0_0_18px_rgba(34,211,238,0.3)] cursor-pointer disabled:opacity-50 ${
                isPlaying
                  ? "bg-amber-400 text-slate-950"
                  : "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 hover:brightness-110"
              }`}
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  កំពុងបង្កើតសំឡេងស្ទូឌីយោ...
                </>
              ) : isPlaying ? (
                <>
                  <Square className="w-4 h-4 fill-slate-950" />
                  ផ្អាកការចាក់
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-slate-950" />
                  {voiceMode === "dual"
                    ? "បង្កើតសំឡេងសន្ទនា ២ នាក់ (Dual WAV)"
                    : "បង្កើត និងចាក់សំឡេង (96kbps Master)"}
                </>
              )}
            </button>

            {audioBlob && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B152C] hover:bg-[#112042] text-cyan-100 border border-cyan-400/35 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-300" />
                ទាញយកឯកសារសំឡេង ({audioBlob.type.includes("wav") ? "Studio WAV" : "96k MP3"})
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="font-bold px-1.5 cursor-pointer">
                ✕
              </button>
            </div>
          )}
        </div>

        {/* Right Panel: Solo Character Config OR Dual-Speaker Config */}
        <div className="space-y-4 bg-[#060C1C] rounded-xl p-5 border border-cyan-400/25">
          {voiceMode === "single" ? (
            <>
              <div>
                <label className="text-xs font-semibold text-cyan-100 block mb-2">
                  ជ្រើសរើសតួអង្គ (Character Voice)
                </label>
                <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
                  {CHARACTERS.map((char) => {
                    const isSelected = selectedCharId === char.id;
                    return (
                      <button
                        key={char.id}
                        onClick={() => {
                          setSelectedCharId(char.id);
                          setRate(char.defaultRate);
                          setPitch(char.defaultPitch);
                        }}
                        className={`w-full flex items-center justify-between p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "bg-cyan-500/20 border-cyan-300 text-white"
                            : "bg-[#091227] hover:bg-[#0D1936] border-cyan-400/20 text-slate-200"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-white font-khmer">{char.khmerName}</span>
                            <span className="text-[10px] text-cyan-200">({char.name})</span>
                          </div>
                          <span className="text-[10px] text-slate-300 block">{char.role}</span>
                        </div>
                        <span className="text-[10px] font-mono text-amber-300 bg-amber-400/10 px-1.5 py-0.5 rounded border border-amber-400/35">
                          {char.gender === "Female" ? "ស្រី" : "ប្រុស"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-cyan-400/20 space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-200">ល្បឿនអាន (Speed):</span>
                    <span className="font-mono text-amber-300 font-semibold">{rate}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {["-10%", "-3%", "+0%", "+5%"].map((r) => (
                      <button
                        key={r}
                        onClick={() => setRate(r)}
                        className={`py-1 rounded text-[11px] font-mono border cursor-pointer ${
                          rate === r
                            ? "bg-cyan-400 text-slate-950 font-bold border-cyan-300"
                            : "bg-[#091227] text-slate-200 border-cyan-400/25 hover:border-cyan-300"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-200">កម្ពស់សំឡេង (Pitch):</span>
                    <span className="font-mono text-amber-300 font-semibold">{pitch}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {["-15Hz", "-3Hz", "+0Hz", "+8Hz"].map((p) => (
                      <button
                        key={p}
                        onClick={() => setPitch(p)}
                        className={`py-1 rounded text-[11px] font-mono border cursor-pointer ${
                          pitch === p
                            ? "bg-cyan-400 text-slate-950 font-bold border-cyan-300"
                            : "bg-[#091227] text-slate-200 border-cyan-400/25 hover:border-cyan-300"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="text-xs font-bold text-amber-300">
                កំណត់សំឡេងតួអង្គទាំង ២ (Dual-Speaker Cast)
              </div>

              <div className="p-3 rounded-xl bg-[#091227] border border-cyan-400/25 space-y-2">
                <label className="block text-[11px] font-semibold text-cyan-200">
                  ឈ្មោះតួអង្គ A (Speaker A)
                </label>
                <input
                  type="text"
                  value={speakerAName}
                  onChange={(e) => setSpeakerAName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#040814] border border-cyan-400/30 text-xs text-white outline-none"
                />
                <label className="block text-[11px] font-semibold text-slate-300">
                  សំឡេង Gemini 3.8 Flash TTS
                </label>
                <select
                  value={speakerAVoice}
                  onChange={(e) => setSpeakerAVoice(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#040814] border border-cyan-400/30 text-xs text-white outline-none"
                >
                  {GEMINI_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 rounded-xl bg-[#091227] border border-amber-400/25 space-y-2">
                <label className="block text-[11px] font-semibold text-amber-200">
                  ឈ្មោះតួអង្គ B (Speaker B)
                </label>
                <input
                  type="text"
                  value={speakerBName}
                  onChange={(e) => setSpeakerBName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#040814] border border-amber-400/30 text-xs text-white outline-none"
                />
                <label className="block text-[11px] font-semibold text-slate-300">
                  សំឡេង Gemini 3.8 Flash TTS
                </label>
                <select
                  value={speakerBVoice}
                  onChange={(e) => setSpeakerBVoice(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#040814] border border-amber-400/30 text-xs text-white outline-none"
                >
                  {GEMINI_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
