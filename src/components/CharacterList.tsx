import React, { useState } from "react";
import { CHARACTERS } from "../data/characters";
import { getCharacterPortraitUrl } from "../data/studioAssets";
import { Character } from "../types";
import { Volume2, Square, Plus } from "lucide-react";

interface CharacterListProps {
  onSelectForScene?: (character: Character) => void;
}

export const CharacterList: React.FC<CharacterListProps> = ({ onSelectForScene }) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewText, setPreviewText] = useState<string>("");

  const handlePlaySample = async (char: Character) => {
    if (playingId === char.id && currentAudio) {
      currentAudio.pause();
      setPlayingId(null);
      return;
    }

    if (!previewText.trim()) {
      setErrorMsg("សូមវាយអត្ថបទនៅក្នុងប្រអប់ខាងលើជាមុនសិន ដើម្បីសាកស្តាប់សំឡេងតួអង្គ។");
      return;
    }

    if (currentAudio) {
      currentAudio.pause();
    }

    setErrorMsg(null);
    setLoadingId(char.id);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: previewText.trim(),
          characterId: char.id,
          voiceShortName: char.voiceShortName,
          rate: char.defaultRate,
          pitch: char.defaultPitch
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "Voice preview failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);

      audio.onended = () => {
        setPlayingId(null);
        setCurrentAudio(null);
      };

      await audio.play();
      setCurrentAudio(audio);
      setPlayingId(char.id);
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e?.message || "មិនអាចស្តាប់សំឡេងតួអង្គបានទេ");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="alen-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[11px] font-future font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                J.K STUDIOAI CAST
              </span>
              <span className="text-xs text-amber-200 font-khmer">
                តួអង្គសម្តែងវីដេអូ និងបញ្ចូលសំឡេងអនាគត
              </span>
            </div>
            <h2 className="text-xl font-angkor text-luminous-cyan mt-2">
              តួអង្គសំឡេង និងរូបភាពពិត (Character Voices &amp; Avatars)
            </h2>
            <p className="text-sm text-slate-200 font-khmer mt-1">
              សំឡេងខ្មែរធម្មជាតិកម្រិតខ្ពស់ចំនួន ៦ តួអង្គខុសៗគ្នា ភ្ជាប់ជាមួយរូបភាពតួអង្គអនាគតសម្រាប់បង្កើតវីដេអូ
            </p>
          </div>
          <div className="text-right font-mono text-xs text-emerald-300 bg-[#060C1C] px-3 py-2 rounded-xl border border-emerald-400/35">
            ● ប្រព័ន្ធសំឡេង 96kbps Active
          </div>
        </div>

        <div className="pt-3 border-t border-cyan-400/20">
          <label className="block text-xs font-semibold text-cyan-200 mb-1.5">
            អត្ថបទសាកល្បងសំឡេងតួអង្គ (Voice Audition Input)
          </label>
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="វាយប្រយោគខ្មែរ ឬអង់គ្លេសនៅទីនេះ រួចចុច 'ស្តាប់សំឡេង' លើតួអង្គណាមួយ..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#050A17] border border-cyan-400/35 focus:border-amber-300 text-xs text-white outline-none placeholder-slate-500"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="font-bold px-1.5 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {CHARACTERS.map((char) => {
          const isPlaying = playingId === char.id;
          const isLoading = loadingId === char.id;
          const portrait = getCharacterPortraitUrl(char.id);

          return (
            <div
              key={char.id}
              className="alen-panel rounded-2xl p-5 hover:border-cyan-300/60 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${char.badgeColor}`}>
                    {char.role}
                  </span>
                  <span className="text-[11px] font-mono text-amber-200 bg-[#060C1C] px-2 py-0.5 rounded border border-cyan-400/25">
                    {char.gender === "Female" ? "សំឡេងស្រី" : "សំឡេងប្រុស"}
                  </span>
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden border border-cyan-400/50 bg-[#050A17] shrink-0">
                    <img
                      src={portrait}
                      alt={char.khmerName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-angkor text-luminous-white">{char.khmerName}</h3>
                    <span className="text-xs font-future text-cyan-300">({char.name})</span>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed font-khmer mb-4 min-h-[3rem]">
                  {char.description}
                </p>

                <div className="bg-[#060C1C] rounded-xl p-3 mb-4 border border-cyan-400/20 text-[11px] space-y-1 font-mono">
                  <div className="flex justify-between text-slate-300">
                    <span>Speed:</span>
                    <span className="text-white font-semibold">{char.defaultRate}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Pitch:</span>
                    <span className="text-white font-semibold">{char.defaultPitch}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Voice ID:</span>
                    <span className="text-cyan-300 text-[10px]">{char.voiceShortName.replace("km-KH-", "")}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-cyan-400/20">
                <button
                  onClick={() => handlePlaySample(char)}
                  disabled={isLoading}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isPlaying
                      ? "bg-amber-400 text-slate-950"
                      : "bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-400/40"
                  }`}
                >
                  {isLoading ? (
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 border-2 border-cyan-300 border-t-transparent rounded-full animate-spin" />
                      កំពុងទាញយក...
                    </span>
                  ) : isPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-slate-950" />
                      ផ្អាកសំឡេង
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                      ស្តាប់សំឡេងគំរូ
                    </>
                  )}
                </button>

                {onSelectForScene && (
                  <button
                    onClick={() => onSelectForScene(char)}
                    title="បន្ថែមបន្ទាត់សន្ទនាក្នុងសាច់រឿង"
                    className="p-2 rounded-xl bg-[#0B152C] hover:bg-[#132346] text-amber-300 border border-cyan-400/30 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
