import React, { useState } from "react";
import { AiEngineId, AiExecutionMeta, EraRealmId, Scene } from "../types";
import { FileText, Upload, Sparkles, Layers, Check, RefreshCw, X, BookOpen, Zap } from "lucide-react";
import { getCharacter } from "../data/characters";
import { ERA_REALM_PRESETS } from "../data/studioAssets";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";

interface BatchStoryImporterModalProps {
  onApplyScenes: (
    scenes: Scene[],
    append: boolean,
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
  onClose: () => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

export const BatchStoryImporterModal: React.FC<BatchStoryImporterModalProps> = ({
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
  const [fullText, setFullText] = useState("");
  const [targetStyle, setTargetStyle] = useState("cinematic");
  const [selectedEra, setSelectedEra] = useState<EraRealmId>("auto");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<{
    title: string;
    synopsis: string;
    scenes: Array<{
      id: string;
      characterId: string;
      emotion: string;
      text: string;
    }>;
    _aiMeta?: AiExecutionMeta;
  } | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) setFullText(content);
    };
    reader.readAsText(file);
  };

  const handleBatchImport = async () => {
    if (!fullText.trim()) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/ai/batch-import-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullText, targetStyle, selectedModel: activeAiEngine })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "ការបញ្ចូលរឿងជួបបញ្ហា សូមសាកល្បងម្តងទៀត");
      }

      const data = await res.json();
      if (data.scenes && Array.isArray(data.scenes)) {
        setParsedResult({
          title: data.title || "សាច់រឿងបញ្ចូលថ្មី",
          synopsis: data.synopsis || "បានបំប្លែងជាឈុតសន្ទនាដោយជោគជ័យ",
          scenes: data.scenes,
          _aiMeta: data._aiMeta
        });
      } else {
        throw new Error("ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ");
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || "Failed to batch import story");
    } finally {
      setIsLoading(false);
    }
  };

  const handleApply = (append: boolean) => {
    if (!parsedResult) return;
    const formattedScenes: Scene[] = parsedResult.scenes.map((s, idx) => ({
      id: `batch-scene-${Date.now()}-${idx}`,
      characterId: s.characterId || "narrator",
      emotion: s.emotion || "ស្ងប់ស្ងាត់",
      text: s.text
    }));

    onApplyScenes(
      formattedScenes,
      append,
      parsedResult.title,
      parsedResult.synopsis,
      selectedEra
    );
    onClose();
  };

  return (
    <div className="alen-panel rounded-2xl p-5 sm:p-7 space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between pb-4 border-b border-cyan-400/20 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-angkor text-luminous-cyan">
                បញ្ចូលរឿង AI ម្តងទាំងអស់ (Batch Importer)
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-future font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                J.K STUDIOAI
              </span>
            </div>
            <p className="text-xs text-slate-200 font-khmer mt-0.5">
              បញ្ចូលអត្ថបទរឿងទាំងមូល AI នឹងបកប្រែជាភាសាខ្មែរ ចែកឈុតសន្ទនាតាមតួអង្គដោយស្វ័យប្រវត្តិ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-auto">
          <AiEngineSelector
            value={activeAiEngine}
            onChange={handleEngineChange}
            taskHint="batch_story"
            compact
          />
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-cyan-500/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-cyan-100 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-amber-300" />
              អត្ថបទរឿង ឬស្គ្រីបទាំងមូល (Full Story Text)
            </label>
            <label className="flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              បញ្ចូលឯកសារ (.txt, .srt, .vtt, .md)
              <input type="file" accept=".txt,.srt,.vtt,.md,.json" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <textarea
            value={fullText}
            onChange={(e) => setFullText(e.target.value)}
            rows={12}
            placeholder="ចម្លងអត្ថបទរឿងវែង ឬទម្លាក់ឯកសារមកទីនេះ..."
            className="w-full p-3.5 rounded-xl border border-cyan-400/30 focus:border-cyan-300 text-xs font-khmer leading-relaxed bg-[#060C1C] text-white outline-none resize-y"
          />
        </div>

        <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-cyan-100 mb-1.5">
                រចនាប័ទ្មសំឡេង និងការបកប្រែ (Dubbing Style)
              </label>
              <select
                value={targetStyle}
                onChange={(e) => setTargetStyle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-cyan-400/30 text-xs bg-[#060C1C] font-medium text-white outline-none cursor-pointer"
              >
                <option value="cinematic">បញ្ចូលសំឡេងភាពយន្ត (Cinematic Movie Dub)</option>
                <option value="folklore">រឿងព្រេងបុរាណខ្មែរ (Ancient Khmer Folklore)</option>
                <option value="tiktok_punch">វីដេអូខ្លីរហ័ស (TikTok / Reels)</option>
                <option value="emotional">មនោសញ្ចេតនាកម្សត់ (Emotional Drama)</option>
                <option value="educational">អប់រំ និងទស្សនវិជ្ជា (Wisdom)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-amber-200 mb-1.5">
                សម័យកាល ប្រទេស &amp; វប្បធម៌ភាពយន្ត (Era &amp; Realm)
              </label>
              <select
                value={selectedEra}
                onChange={(e) => setSelectedEra(e.target.value as EraRealmId)}
                className="w-full px-3 py-2.5 rounded-xl border border-amber-400/35 text-xs bg-[#060C1C] font-medium text-amber-200 outline-none cursor-pointer"
              >
                <option value="auto">ស្វ័យប្រវត្តិ (AI Auto Era)</option>
                {ERA_REALM_PRESETS.map((era) => (
                  <option key={era.id} value={era.id}>
                    {era.khmerName} ({era.cultureLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 rounded-xl bg-[#060C1C] border border-cyan-400/25 space-y-2.5 text-xs text-slate-200">
              <div className="font-bold text-luminous-gold flex items-center gap-1.5 text-xs">
                <Sparkles className="w-4 h-4 text-cyan-300" />
                ដំណើរការបកប្រែ AI ស្វ័យប្រវត្តិ៖
              </div>
              <ul className="space-y-1.5 pl-2 text-[11px] list-disc list-inside text-slate-200">
                <li>បំប្លែងភាសាដើម (អង់គ្លេស, ចិន, ថៃ...) ទៅជាភាសានិយាយខ្មែរពិរោះ</li>
                <li>បែងចែកតួអង្គ (ស្រីមុំ, ពិសិដ្ឋ, លោកតា, កុមារ...) តាមសាច់រឿងជាក់ស្តែង</li>
                <li>បញ្ចូលចង្វាក់ដង្ហើមធម្មជាតិ (...) ដើម្បីកុំឲ្យរឹងដូចម៉ាស៊ីន</li>
                <li>ត្រៀមរួចរាល់សម្រាប់បង្កើតវីដេអូ AI Flux Infinity ភ្លាមៗ</li>
              </ul>
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={handleBatchImport}
              disabled={isLoading || !fullText.trim()}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold shadow-[0_0_20px_rgba(34,211,238,0.3)] flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 hover:brightness-110"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  កំពុងវិភាគ និងបកប្រែរឿងទាំងមូល...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  បកប្រែ និងបំប្លែងរឿងទាំងមូលម្តងទាំងអស់
                </>
              )}
            </button>
            <p className="text-[10px] text-center text-cyan-200/80">
              រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-rose-200 font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {parsedResult && (
        <div className="mt-6 pt-6 border-t border-cyan-400/20 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#060C1C] p-4 rounded-xl border border-cyan-400/30">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-angkor text-sm text-luminous-gold">{parsedResult.title}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-400 text-slate-950">
                  {parsedResult.scenes.length} ឈុត
                </span>
                {parsedResult._aiMeta && (
                  <span className="text-[10px] font-mono text-cyan-300 bg-[#0A1328] px-2 py-0.5 rounded border border-cyan-400/30">
                    {parsedResult._aiMeta.resolvedEngine} · {parsedResult._aiMeta.liveBackendModel}
                    {parsedResult._aiMeta.latencyMs ? ` · ${parsedResult._aiMeta.latencyMs}ms` : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200 mt-1">{parsedResult.synopsis}</p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => handleApply(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyan-400/35 hover:bg-cyan-500/15 text-xs font-semibold text-cyan-100 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                បន្ថែមពីលើ (Append)
              </button>
              <button
                onClick={() => handleApply(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                ជំនួសសាច់រឿងទាំងមូល (Replace All)
              </button>
            </div>
          </div>

          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {parsedResult.scenes.map((sc, idx) => {
              const char = getCharacter(sc.characterId);
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#091227] border border-cyan-400/20 flex items-start gap-3"
                >
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-200 text-[11px] font-mono font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${char.badgeColor}`}>
                        {char.khmerName} ({char.role.split("/")[0].trim()})
                      </span>
                      <span className="text-[10px] text-amber-200">អារម្មណ៍៖ {sc.emotion}</span>
                    </div>
                    <p className="text-xs text-white leading-relaxed font-khmer">{sc.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
