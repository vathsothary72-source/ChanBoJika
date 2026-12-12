import React, { useState } from "react";
import { AiEngineId, AiExecutionMeta, EraRealmId, Scene } from "../types";
import { Sparkles, RefreshCw, Layers, Check, BookOpen } from "lucide-react";
import { getCharacter } from "../data/characters";
import { ERA_REALM_PRESETS } from "../data/studioAssets";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";

interface AIStoryGeneratorModalProps {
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

export const AIStoryGeneratorModal: React.FC<AIStoryGeneratorModalProps> = ({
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
  const [prompt, setPrompt] = useState("");
  const [genre, setGenre] = useState("legend");
  const [tone, setTone] = useState("cinematic");
  const [selectedEra, setSelectedEra] = useState<EraRealmId>("auto");
  const [isLoading, setIsLoading] = useState(false);
  const [generatedStory, setGeneratedStory] = useState<{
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/ai/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, genre, tone, selectedModel: activeAiEngine })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "ការបង្កើតសាច់រឿងជួបបញ្ហា សូមសាកល្បងម្តងទៀត");
      }

      const data = await res.json();
      if (data.scenes && Array.isArray(data.scenes)) {
        setGeneratedStory(data);
      } else {
        throw new Error("ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ");
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || "Failed to generate story");
    } finally {
      setIsLoading(false);
    }
  };

  const handleApply = (append: boolean) => {
    if (!generatedStory) return;
    const formattedScenes: Scene[] = generatedStory.scenes.map((s, idx) => ({
      id: `scene-gen-${Date.now()}-${idx}`,
      characterId: s.characterId || "narrator",
      emotion: s.emotion || "ស្ងប់ស្ងាត់",
      text: s.text
    }));

    onApplyScenes(
      formattedScenes,
      append,
      generatedStory.title,
      generatedStory.synopsis,
      selectedEra
    );
    onClose();
  };

  return (
    <div className="alen-panel rounded-2xl p-6 md:p-8 space-y-6">
      <div className="border-b border-cyan-400/20 pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/40">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-angkor text-luminous-cyan">
                  បង្កើតស្គ្រីបសាច់រឿង AI (Story Generator)
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-future font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                  MULTI-CHARACTER DRAMA
                </span>
              </div>
              <p className="text-xs text-slate-200 font-khmer mt-0.5">
                បង្កើតសាច់រឿង សន្ទនារវាងតួអង្គច្រើន និងអត្ថបទនិទានជាភាសាខ្មែរធម្មជាតិដោយស្វ័យប្រវត្តិ
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint="story"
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
          <div>
            <label className="block text-xs font-semibold text-cyan-100 mb-1.5">
              គំនិតសាច់រឿង ឬប្រធានបទដែលចង់បង្កើត (Story Idea)
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="សរសេរគំនិតសាច់រឿងខ្លីនៅទីនេះ..."
              className="w-full p-3 rounded-xl border border-cyan-400/30 focus:border-cyan-300 outline-none text-xs font-khmer leading-relaxed bg-[#060C1C] text-white resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-cyan-200 block mb-1">ប្រភេទសាច់រឿង (Genre)</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full text-xs bg-[#060C1C] border border-cyan-400/30 rounded-lg p-2 text-white outline-none cursor-pointer"
              >
                <option value="legend">រឿងព្រេងបុរាណ & អនាគត</option>
                <option value="mystery">អាថ៌កំបាំង ភ័យរន្ធត់</option>
                <option value="motivation">លើកទឹកចិត្ត & ជោគជ័យ</option>
                <option value="romance">មនោសញ្ចេតនា ស្នេហា</option>
                <option value="tiktok">វីដេអូខ្លី TikTok / Reel</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-cyan-200 block mb-1">អារម្មណ៍ &amp; សំឡេង (Tone)</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full text-xs bg-[#060C1C] border border-cyan-400/30 rounded-lg p-2 text-white outline-none cursor-pointer"
              >
                <option value="cinematic">កម្រិតភាពយន្ត (Cinematic &amp; Deep)</option>
                <option value="lively">រស់រវើក រីករាយ (Lively)</option>
                <option value="emotional">កម្សត់ ជ្រាលជ្រៅ (Emotional)</option>
                <option value="inspiring">បំផុសគំនិត (Inspiring)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-amber-200 block mb-1">
              សម័យកាល ប្រទេស &amp; វប្បធម៌ឆាកភាពយន្ត (Era &amp; Realm)
            </label>
            <select
              value={selectedEra}
              onChange={(e) => setSelectedEra(e.target.value as EraRealmId)}
              className="w-full text-xs bg-[#060C1C] border border-amber-400/35 rounded-lg p-2 text-amber-200 outline-none cursor-pointer"
            >
              <option value="auto">ស្វ័យប្រវត្តិ (AI Auto Era)</option>
              {ERA_REALM_PRESETS.map((era) => (
                <option key={era.id} value={era.id}>
                  {era.khmerName} ({era.cultureLabel})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleGenerate}
            disabled={isLoading || !prompt.trim()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs shadow-[0_0_18px_rgba(34,211,238,0.3)] transition-all cursor-pointer disabled:opacity-50 hover:brightness-110"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                កំពុងបង្កើតស្គ្រីបសាច់រឿង...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                បង្កើតស្គ្រីបសាច់រឿងពេញលេញ
              </>
            )}
          </button>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-cyan-100">
              ផ្ទាំងបង្ហាញស្គ្រីបដែលបានបង្កើត (Script Preview)
            </span>
            {generatedStory && (
              <div className="flex items-center gap-2">
                {generatedStory._aiMeta && (
                  <span className="text-[10px] font-mono text-cyan-300 bg-[#060C1C] px-2 py-0.5 rounded border border-cyan-400/30">
                    {generatedStory._aiMeta.resolvedEngine} · {generatedStory._aiMeta.liveBackendModel}
                    {generatedStory._aiMeta.latencyMs ? ` · ${generatedStory._aiMeta.latencyMs}ms` : ""}
                  </span>
                )}
                <span className="text-[11px] font-mono text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded border border-amber-400/40">
                  {generatedStory.scenes.length} ឈុតសន្ទនា
                </span>
              </div>
            )}
          </div>

          <div className="min-h-[260px] max-h-[300px] overflow-y-auto p-3.5 rounded-xl border border-cyan-400/25 bg-[#060C1C] space-y-2.5">
            {!generatedStory && !isLoading && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-300">
                <BookOpen className="w-8 h-8 text-cyan-300 mb-2 opacity-80" />
                <p className="text-xs font-khmer">
                  ជ្រើសរើសប្រធានបទ ហើយចុច "បង្កើតស្គ្រីបសាច់រឿងពេញលេញ"
                </p>
              </div>
            )}

            {isLoading && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-cyan-200 space-y-2">
                <RefreshCw className="w-6 h-6 text-amber-300 animate-spin" />
                <p className="text-xs font-khmer">AI កំពុងតែងនិពន្ធសាច់រឿង និងរៀបចំតួអង្គ...</p>
              </div>
            )}

            {generatedStory && (
              <div className="space-y-3">
                <div className="p-3 bg-[#0A1328] rounded-lg border border-cyan-400/30">
                  <h4 className="font-angkor text-luminous-gold text-sm">{generatedStory.title}</h4>
                  <p className="text-xs text-slate-200 font-khmer mt-1">{generatedStory.synopsis}</p>
                </div>

                {generatedStory.scenes.map((scene, idx) => {
                  const char = getCharacter(scene.characterId);
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-[#0A1328] border border-cyan-400/20 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-cyan-300">#{idx + 1}</span>
                          <span className={`px-2 py-0.2 rounded text-[11px] font-semibold border ${char.badgeColor}`}>
                            {char.khmerName}
                          </span>
                        </div>
                        <span className="text-[10px] text-amber-200">{scene.emotion}</span>
                      </div>
                      <p className="text-xs text-white font-khmer leading-relaxed pt-1">{scene.text}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {generatedStory && (
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => handleApply(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B152C] hover:bg-[#112042] text-cyan-100 text-xs font-semibold border border-cyan-400/30 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                បន្ថែមពីលើ (Append)
              </button>
              <button
                onClick={() => handleApply(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold shadow-sm cursor-pointer"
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
