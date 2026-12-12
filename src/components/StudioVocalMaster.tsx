import React from "react";
import { Sliders, Volume2, Sparkles, Check, Radio, Film, Smartphone, Music } from "lucide-react";
import { StudioMasterPreset, StudioPresetId } from "../types";
import { STUDIO_PRESETS } from "../utils/audio";

interface StudioVocalMasterProps {
  currentPreset: StudioMasterPreset;
  onSelectPreset: (preset: StudioMasterPreset) => void;
  isMasteringEnabled: boolean;
  onToggleMastering: (enabled: boolean) => void;
  compact?: boolean;
}

export const StudioVocalMaster: React.FC<StudioVocalMasterProps> = ({
  currentPreset,
  onSelectPreset,
  isMasteringEnabled,
  onToggleMastering,
  compact = false
}) => {
  const presetList = Object.values(STUDIO_PRESETS);

  const getPresetIcon = (id: StudioPresetId) => {
    switch (id) {
      case "cinematic":
        return <Film className="w-4 h-4 text-amber-300" />;
      case "broadcast":
        return <Radio className="w-4 h-4 text-cyan-300" />;
      case "capcut":
        return <Smartphone className="w-4 h-4 text-emerald-300" />;
      case "natural":
        return <Music className="w-4 h-4 text-sky-300" />;
      case "bypass":
      default:
        return <Volume2 className="w-4 h-4 text-slate-300" />;
    }
  };

  if (compact) {
    return (
      <div
        id="studio-vocal-master-compact"
        className="flex flex-wrap items-center gap-2 p-2.5 bg-[#070E20] border border-cyan-400/25 rounded-xl text-xs"
      >
        <div className="flex items-center gap-1.5 text-cyan-200 font-semibold px-1">
          <Sliders className="w-3.5 h-3.5 text-amber-300" />
          <span>ស្ទូឌីយោសំឡេងពិត:</span>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          {presetList.map((preset) => {
            const isSelected = currentPreset.id === preset.id && isMasteringEnabled;
            return (
              <button
                key={preset.id}
                id={`preset-btn-${preset.id}`}
                onClick={() => {
                  if (preset.id === "bypass") {
                    onToggleMastering(false);
                    onSelectPreset(preset);
                  } else {
                    onToggleMastering(true);
                    onSelectPreset(preset);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg transition-all font-semibold flex items-center gap-1.5 border cursor-pointer ${
                  isSelected
                    ? "bg-cyan-500/25 text-cyan-100 border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.28)]"
                    : "bg-[#0B152C] text-slate-200 hover:text-white border-cyan-400/20 hover:border-cyan-400/50"
                }`}
                title={preset.description}
              >
                {getPresetIcon(preset.id)}
                <span>{preset.khmerName.split("(")[0].trim()}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div id="studio-vocal-master-full" className="alen-panel rounded-2xl p-5 space-y-4">
      {/* Header & Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-cyan-400/20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/25 to-amber-500/20 border border-cyan-400/50 flex items-center justify-center">
            <Sliders className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-angkor text-luminous-cyan tracking-wide">
                ម៉ាស៊ីនបំពងសំឡេងស្ទូឌីយោអនាគត (Acoustic Master DSP)
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                96kbps Hi-Fi
              </span>
            </div>
            <p className="text-xs text-slate-200 font-khmer mt-0.5">
              ធ្វើឲ្យសំឡេង Neural ក្លាយជាសំឡេងដូចមនុស្សបញ្ចូលសំឡេងរឿងពិតៗ ដោយបន្ថែមរំញ័រទ្រូង និងភាពច្បាស់
            </p>
          </div>
        </div>

        {/* Master Active Toggle */}
        <label className="flex items-center gap-2 cursor-pointer self-start sm:self-center">
          <span className="text-xs font-semibold text-cyan-100">
            {isMasteringEnabled ? "ដំណើរការស្ទូឌីយោ" : "សំឡេងដើម (Bypass)"}
          </span>
          <div
            onClick={() => onToggleMastering(!isMasteringEnabled)}
            className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
              isMasteringEnabled ? "bg-cyan-400" : "bg-slate-700"
            }`}
          >
            <div
              className={`bg-slate-950 w-4 h-4 rounded-full shadow-md transform transition-transform ${
                isMasteringEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </div>
        </label>
      </div>

      {/* Presets Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {presetList
          .filter((p) => p.id !== "bypass")
          .map((preset) => {
            const isSelected = isMasteringEnabled && currentPreset.id === preset.id;
            return (
              <button
                key={preset.id}
                id={`card-preset-${preset.id}`}
                onClick={() => {
                  onToggleMastering(true);
                  onSelectPreset(preset);
                }}
                className={`p-3.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                  isSelected
                    ? "bg-cyan-500/15 border-cyan-300 ring-1 ring-cyan-400/40 shadow-[0_0_16px_rgba(34,211,238,0.22)]"
                    : "bg-[#060C1C] border-cyan-400/20 hover:border-cyan-400/50"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-white">
                    {getPresetIcon(preset.id)}
                    <span>{preset.khmerName.split("(")[0].trim()}</span>
                  </div>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-200 line-clamp-2 leading-relaxed">
                  {preset.description}
                </p>

                <div className="mt-2.5 pt-2 border-t border-cyan-400/15 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-amber-300 font-semibold">
                    កក់ក្តៅ: +{preset.warmthGain}dB
                  </span>
                  <span className="text-cyan-300 font-semibold">
                    ច្បាស់: +{preset.clarityGain}dB
                  </span>
                </div>
              </button>
            );
          })}
      </div>

      {/* Active Studio Acoustic Indicators */}
      {isMasteringEnabled && (
        <div className="p-3 bg-[#060B18] border border-cyan-400/25 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-100">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="font-semibold">ការកំណត់បច្ចុប្បន្ន:</span>
            <span className="text-luminous-gold font-bold">{currentPreset.khmerName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-200">
            <span className="text-amber-300">
              Warmth (+{currentPreset.warmthGain}dB)
            </span>
            <span className="text-cyan-300">
              Clarity (+{currentPreset.clarityGain}dB)
            </span>
            <span className="text-emerald-300">
              Compressor ({currentPreset.compressionRatio}:1)
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
