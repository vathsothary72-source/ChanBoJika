import React, { useState, useRef, useEffect } from "react";
import { Scene, BrandConfig, EraRealmId, CharacterIdentityProfile, CinemaFormat } from "../types";
import {
  CINEMA_FILTERS,
  RESOLUTION_PRESETS,
  renderMasterCanvasFrame,
  downloadTrue8KPNG
} from "../utils/cinema8k";
import { getCharacter } from "../data/characters";
import { getEraBackdropUrl } from "../data/studioAssets";
import {
  Film,
  Download,
  Play,
  Pause,
  Sparkles,
  ShieldCheck,
  Check,
  Upload,
  RefreshCw,
  Video,
  Image as ImageIcon
} from "lucide-react";

interface Cinema8KStudioModalProps {
  scenes: Scene[];
  brandConfig: BrandConfig;
  eraRealm?: EraRealmId;
  characterBible?: Record<string, CharacterIdentityProfile>;
  onOpenBrandManager: () => void;
  onClose?: () => void;
}

export const Cinema8KStudioModal: React.FC<Cinema8KStudioModalProps> = ({
  scenes,
  brandConfig,
  eraRealm,
  characterBible,
  onOpenBrandManager
}) => {
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [activeFilterId, setActiveFilterId] = useState(CINEMA_FILTERS[0].id);
  const [activeResId, setActiveResId] = useState(RESOLUTION_PRESETS[0].id);
  const [cinemaFormat, setCinemaFormat] = useState<CinemaFormat>("anamorphic_239");
  const [grainAmount, setGrainAmount] = useState(CINEMA_FILTERS[0].grainIntensity);
  const [vignetteAmount, setVignetteAmount] = useState(CINEMA_FILTERS[0].vignette);

  const [backdropImage, setBackdropImage] = useState<HTMLImageElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);

  const [isExporting8K, setIsExporting8K] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [videoExportProgress, setVideoExportProgress] = useState(0);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const full8KCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const currentScene = scenes[selectedSceneIndex] || {
    id: "empty",
    characterId: "sreymom",
    emotion: "ធម្មជាតិ",
    text: ""
  };

  const currentFilter = CINEMA_FILTERS.find((f) => f.id === activeFilterId) || CINEMA_FILTERS[0];
  const currentRes = RESOLUTION_PRESETS.find((r) => r.id === activeResId) || RESOLUTION_PRESETS[0];

  // Load era-authentic backdrop on mount / era change
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setBackdropImage(img);
    img.src = getEraBackdropUrl(eraRealm);
  }, [eraRealm]);

  const handleSelectFilter = (id: string) => {
    setActiveFilterId(id as any);
    const f = CINEMA_FILTERS.find((filter) => filter.id === id);
    if (f) {
      setGrainAmount(f.grainIntensity);
      setVignetteAmount(f.vignette);
    }
  };

  const handleBackdropUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => setBackdropImage(img);
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    let active = true;

    const draw = () => {
      if (previewCanvasRef.current && active) {
        const customFilter = {
          ...currentFilter,
          grainIntensity: grainAmount,
          vignette: vignetteAmount
        };

        renderMasterCanvasFrame(
          previewCanvasRef.current,
          currentScene,
          brandConfig,
          customFilter,
          {
            ...currentRes,
            width: currentRes.aspectRatio === "9:16" ? 1080 : 1920,
            height: currentRes.aspectRatio === "9:16" ? 1920 : 1080
          },
          backdropImage,
          audioProgress,
          [],
          undefined,
          eraRealm,
          characterBible,
          currentRes.aspectRatio === "9:16" ? "vertical_916" : cinemaFormat
        );
      }
    };

    draw();

    if (isPlaying) {
      const step = () => {
        setAudioProgress((prev) => (prev + 0.02) % 1);
        draw();
        animationFrameRef.current = requestAnimationFrame(step);
      };
      animationFrameRef.current = requestAnimationFrame(step);
    }

    return () => {
      active = false;
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [
    currentScene,
    currentFilter,
    currentRes,
    grainAmount,
    vignetteAmount,
    brandConfig,
    backdropImage,
    isPlaying,
    audioProgress,
    eraRealm,
    characterBible,
    cinemaFormat
  ]);

  const togglePlayAudio = () => {
    setErrorMsg(null);
    if (!currentScene.audioUrl) {
      setErrorMsg("ឈុតនេះមិនទាន់មានសំឡេងទេ។ សូមបង្កើតសំឡេងនៅក្នុង Storyline Studio ជាមុនសិន។");
      return;
    }

    if (!audioElementRef.current) {
      audioElementRef.current = new Audio(currentScene.audioUrl);
      audioElementRef.current.onended = () => {
        setIsPlaying(false);
        setAudioProgress(0);
      };
    } else {
      audioElementRef.current.src = currentScene.audioUrl;
    }

    if (isPlaying) {
      audioElementRef.current.pause();
      setIsPlaying(false);
    } else {
      audioElementRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleExportTrue8KImage = async () => {
    setErrorMsg(null);
    setIsExporting8K(true);
    setExportSuccessMsg(null);

    try {
      const canvas = full8KCanvasRef.current || document.createElement("canvas");
      const customFilter = {
        ...currentFilter,
        grainIntensity: grainAmount,
        vignette: vignetteAmount
      };

      await renderMasterCanvasFrame(
        canvas,
        currentScene,
        brandConfig,
        customFilter,
        currentRes,
        backdropImage,
        0.5,
        [],
        undefined,
        eraRealm,
        characterBible,
        currentRes.aspectRatio === "9:16" ? "vertical_916" : cinemaFormat
      );

      const filename = `jika_baby_studio_8k_${currentFilter.id}_${Date.now()}.png`;
      await downloadTrue8KPNG(canvas, filename);

      setExportSuccessMsg(
        `បានទាញយក File 8K ពិតប្រាកដ (${currentRes.width} × ${currentRes.height}px) ដោយជោគជ័យ!`
      );
      setTimeout(() => setExportSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("ការទាញយក 8K ជួបបញ្ហា: " + (err?.message || "Unknown error"));
    } finally {
      setIsExporting8K(false);
    }
  };

  const handleExportVideoClip = async () => {
    setErrorMsg(null);
    if (!currentScene.audioUrl) {
      setErrorMsg("សូមបង្កើតសំឡេងជាមុនសិនដើម្បី Export ជាវីដេអូជាមួយសំឡេង។");
      return;
    }

    setIsExportingVideo(true);
    setVideoExportProgress(10);

    try {
      const canvas = full8KCanvasRef.current || document.createElement("canvas");
      const videoRes = {
        ...currentRes,
        width: currentRes.aspectRatio === "9:16" ? 1080 : 1920,
        height: currentRes.aspectRatio === "9:16" ? 1920 : 1080
      };

      const customFilter = {
        ...currentFilter,
        grainIntensity: grainAmount,
        vignette: vignetteAmount
      };

      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const audio = new Audio(currentScene.audioUrl);
      audio.crossOrigin = "anonymous";
      const source = audioCtx.createMediaElementSource(audio);
      source.connect(dest);
      source.connect(audioCtx.destination);

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks()
      ]);

      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
          ? "video/webm;codecs=vp9,opus"
          : "video/webm",
        videoBitsPerSecond: 25000000
      });

      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `jika_baby_studio_cinema_${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        audioCtx.close().catch(() => {});
        setIsExportingVideo(false);
        setVideoExportProgress(100);
        setExportSuccessMsg("បានទាញយកវីដេអូកម្រិតច្បាស់ពិតប្រាកដ ដោយជោគជ័យ!");
        setTimeout(() => setExportSuccessMsg(null), 4000);
      };

      if (audioCtx.state === "suspended") {
        await audioCtx.resume().catch(() => {});
      }
      mediaRecorder.start();
      await audio.play();

      let phase = 0;
      const interval = setInterval(() => {
        phase = (phase + 0.03) % 1;
        renderMasterCanvasFrame(
          canvas,
          currentScene,
          brandConfig,
          customFilter,
          videoRes,
          backdropImage,
          phase,
          [],
          undefined,
          eraRealm,
          characterBible,
          currentRes.aspectRatio === "9:16" ? "vertical_916" : cinemaFormat
        );
        if (audio.duration) {
          setVideoExportProgress(Math.round((audio.currentTime / audio.duration) * 90));
        }
      }, 33);

      audio.onended = () => {
        clearInterval(interval);
        setTimeout(() => {
          mediaRecorder.stop();
        }, 300);
      };
    } catch (err: any) {
      console.error(err);
      setErrorMsg("ការបង្កើតវីដេអូជួបបញ្ហា: " + err.message);
      setIsExportingVideo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="alen-panel flex flex-col md:flex-row items-start md:items-center justify-between p-5 rounded-2xl gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center">
            <Film className="w-6 h-6 text-cyan-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-angkor text-luminous-cyan">
                ស្ទូឌីយោ 8K Cinema &amp; Filter អនាគត
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-future font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                7680 × 4320 UHD
              </span>
            </div>
            <p className="text-xs text-slate-200 font-khmer mt-0.5">
              ផលិតរូបភាព និងវីដេអូកម្រិត 8K ពិតប្រាកដ ជាមួយកម្រងពណ៌ Alen Future &amp; Cinema
            </p>
          </div>
        </div>

        <button
          onClick={onOpenBrandManager}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] border border-cyan-400/40 text-xs font-semibold text-cyan-100 transition-all cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 text-amber-300" />
          <span>ម៉ាក៖ <strong className="text-white">{brandConfig.brandName}</strong></span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="font-bold px-1.5 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="alen-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-mono text-[11px] text-cyan-300 font-semibold">
                {currentRes.name} ({currentRes.width} × {currentRes.height})
              </span>
              <span className="font-future text-[11px] text-amber-300">
                FILTER: {currentFilter.name.toUpperCase()}
              </span>
            </div>

            <div className="studio-media-stage relative w-full aspect-video bg-[#03050C] rounded-xl overflow-hidden flex items-center justify-center border border-cyan-400/30">
              <canvas
                ref={previewCanvasRef}
                className="w-full h-full object-contain"
                style={{ filter: currentFilter.cssFilter }}
              />
            </div>

            <canvas ref={full8KCanvasRef} className="hidden" />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 px-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={togglePlayAudio}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold transition-all cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      ផ្អាកសំឡេង
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      ចាក់សំឡេង &amp; Waveform
                    </>
                  )}
                </button>

                <label className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B152C] hover:bg-[#112042] border border-cyan-400/35 text-xs text-cyan-100 font-semibold cursor-pointer transition-all">
                  <Upload className="w-3.5 h-3.5 text-amber-300" />
                  <span>ប្តូរផ្ទៃខាងក្រោយ (Backdrop)</span>
                  <input type="file" accept="image/*" onChange={handleBackdropUpload} className="hidden" />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={cinemaFormat}
                  onChange={(e) => setCinemaFormat(e.target.value as CinemaFormat)}
                  className="px-2.5 py-1 rounded-lg bg-[#060C1C] border border-cyan-400/35 text-xs text-cyan-200 outline-none cursor-pointer font-semibold"
                >
                  <option value="anamorphic_239">ភាពយន្ត 2.39:1 (Anamorphic)</option>
                  <option value="widescreen_169">16:9 Full HD</option>
                  <option value="vertical_916">9:16 Vertical</option>
                </select>
                <span className="text-cyan-200">ឈុតទី៖</span>
                <select
                  value={selectedSceneIndex}
                  onChange={(e) => setSelectedSceneIndex(parseInt(e.target.value, 10))}
                  className="px-2.5 py-1 rounded-lg bg-[#060C1C] border border-cyan-400/35 text-xs text-amber-200 outline-none cursor-pointer font-semibold"
                >
                  {scenes.map((s, idx) => {
                    const ch = getCharacter(s.characterId);
                    return (
                      <option key={idx} value={idx}>
                        ឈុត {idx + 1} ({ch.khmerName})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="alen-panel p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-cyan-300" />
                  <span className="text-xs font-bold text-white">ទាញយក File រូបភាព 8K ពិតប្រាកដ</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-200">
                  7680 × 4320
                </span>
              </div>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                Render រូបភាពកម្រិត 8K Ultra-HD ពិតប្រាកដ ជាមួយនឹង Filter និង Watermark {brandConfig.brandName}។
              </p>
              <button
                onClick={handleExportTrue8KImage}
                disabled={isExporting8K}
                className="w-full py-2.5 px-3 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/45 text-cyan-100 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {isExporting8K ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                    កំពុង Render 8K...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-amber-300" />
                    Export True 8K File (.PNG)
                  </>
                )}
              </button>
            </div>

            <div className="alen-panel p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-amber-300" />
                  <span className="text-xs font-bold text-white">ទាញយក File វីដេអូមានសំឡេង</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-400/20 text-amber-200">
                  Audio + Subtitle
                </span>
              </div>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                Export ជាវីដេអូពេញលេញមានសំឡេងតួអង្គ អក្សររត់អង្គរ និង Waveform។
              </p>
              <button
                onClick={handleExportVideoClip}
                disabled={isExportingVideo}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {isExportingVideo ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    កំពុងថតវីដេអូ... ({videoExportProgress}%)
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" />
                    Export Video Clip (.WebM)
                  </>
                )}
              </button>
            </div>
          </div>

          {exportSuccessMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-300" />
              {exportSuccessMsg}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="alen-panel p-4 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-cyan-100">ទំហំកម្រិតច្បាស់ (Resolution)</label>
              <span className="text-[10px] font-mono text-amber-300 font-bold">
                {currentRes.width} × {currentRes.height}
              </span>
            </div>
            <div className="space-y-1.5">
              {RESOLUTION_PRESETS.map((res) => {
                const isSel = activeResId === res.id;
                return (
                  <button
                    key={res.id}
                    onClick={() => setActiveResId(res.id)}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                      isSel
                        ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                        : "bg-[#060C1C] border-cyan-400/20 text-slate-200 hover:border-cyan-400/50"
                    }`}
                  >
                    <div>
                      <div className="text-xs">{res.name}</div>
                      <div className="text-[10px] text-slate-300 font-normal">{res.description}</div>
                    </div>
                    {res.is8K && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-400 text-slate-950 shrink-0">
                        8K TRUE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="alen-panel p-4 rounded-2xl space-y-3">
            <label className="text-xs font-bold text-cyan-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              កម្រងពណ៌ភាពយន្ត (Cinema Filters)
            </label>

            <div className="space-y-2">
              {CINEMA_FILTERS.map((f) => {
                const isSel = activeFilterId === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => handleSelectFilter(f.id)}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSel
                        ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                        : "bg-[#060C1C] border-cyan-400/20 text-slate-200 hover:border-cyan-400/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs">{f.khmerName}</span>
                      {isSel && <Check className="w-3.5 h-3.5 text-amber-300" />}
                    </div>
                    <p className="text-[10px] text-slate-300 font-normal mt-0.5">{f.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-cyan-400/20 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-200">គ្រាប់ហ្វីល (Film Grain):</span>
                  <span className="font-mono text-amber-300 font-semibold">
                    {Math.round(grainAmount * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.02"
                  value={grainAmount}
                  onChange={(e) => setGrainAmount(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-200">ស្រមោលគែម (Vignette):</span>
                  <span className="font-mono text-amber-300 font-semibold">
                    {Math.round(vignetteAmount * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.05"
                  value={vignetteAmount}
                  onChange={(e) => setVignetteAmount(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="alen-panel p-3.5 rounded-xl text-center space-y-1">
            <div className="text-xs font-bold text-luminous-gold">
              {brandConfig.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"}
            </div>
            <p className="text-[10px] text-cyan-200">
              រាល់ការ Export ទាំងអស់ត្រូវបានការពារកម្មសិទ្ធិដោយស្វ័យប្រវត្តិ
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
