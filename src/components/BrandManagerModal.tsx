import React, { useState } from "react";
import { BrandConfig } from "../types";
import { saveBrandConfig, resetBrandConfig } from "../utils/brand";
import { REAL_STICKERS } from "../data/studioAssets";
import { ShieldCheck, Upload, Trash2, RotateCcw, Check, Sparkles, X, Image as ImageIcon } from "lucide-react";

interface BrandManagerModalProps {
  brandConfig: BrandConfig;
  onUpdateBrand: (config: BrandConfig) => void;
  onClose: () => void;
}

export const BrandManagerModal: React.FC<BrandManagerModalProps> = ({
  brandConfig,
  onUpdateBrand,
  onClose
}) => {
  const [config, setConfig] = useState<BrandConfig>(brandConfig);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorBanner("សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG, SVG)");
      return;
    }

    setErrorBanner(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setConfig((prev) => ({
          ...prev,
          logoUrl: dataUrl
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteLogo = () => {
    setConfig((prev) => ({
      ...prev,
      logoUrl: undefined
    }));
  };

  const handleResetToDefault = () => {
    const def = resetBrandConfig();
    setConfig(def);
    onUpdateBrand(def);
  };

  const handleSave = () => {
    saveBrandConfig(config);
    onUpdateBrand(config);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="alen-panel rounded-2xl max-w-xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-cyan-400/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#071022] border border-cyan-400/50 flex items-center justify-center shadow-[0_0_14px_rgba(34,211,238,0.28)]">
              <ShieldCheck className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h3 className="text-base font-bold font-future text-luminous-cyan">
                BRAND &amp; LOGO MANAGER
              </h3>
              <p className="text-xs text-slate-200 font-khmer">
                កំណត់ម៉ាកយីហោ ឡូហ្គោ និងកម្មសិទ្ធិផ្តាច់មុខសម្រាប់{" "}
                <span className="font-semibold text-luminous-gold">J.K StudioAi</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-cyan-500/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorBanner && (
          <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs flex items-center justify-between">
            <span>{errorBanner}</span>
            <button onClick={() => setErrorBanner(null)} className="font-bold px-1.5 cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Live Logo Preview Box */}
        <div className="p-4 rounded-xl bg-[#040814] border border-cyan-400/30 text-center space-y-3">
          <div className="text-[11px] font-mono text-cyan-300 tracking-wider uppercase">
            Live Watermark Preview
          </div>
          <div className="flex items-center justify-center min-h-[88px]">
            {config.logoUrl ? (
              <div className="rounded-xl border border-cyan-400/50 bg-slate-900 p-1 overflow-hidden">
                <img
                  src={config.logoUrl}
                  alt="Brand Logo"
                  referrerPolicy="no-referrer"
                  className="max-h-20 max-w-[160px] object-contain rounded-lg"
                  style={{
                    opacity: config.logoOpacity,
                    transform: `scale(${config.logoScale})`
                  }}
                />
              </div>
            ) : (
              <div className="text-xs text-slate-300 font-mono">
                (គ្មានឡូហ្គោរូបភាព - ប្រើអក្សរម៉ាកផ្ទាល់)
              </div>
            )}
          </div>
          <div>
            <div className="font-future font-bold text-sm tracking-widest text-luminous-cyan">
              {config.brandName ? config.brandName.toUpperCase() : "J.K STUDIOAI"}
            </div>
            <div className="text-[11px] font-khmer text-luminous-gold mt-0.5">
              {config.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"}
            </div>
          </div>
        </div>

        {/* Preset Real Logo Stickers */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-cyan-200">
            ជ្រើសរើសរូបភាព Logo អនាគត (Real Assets):
          </div>
          <div className="grid grid-cols-5 gap-2">
            {REAL_STICKERS.map((st) => (
              <button
                key={st.id}
                onClick={() => setConfig((prev) => ({ ...prev, logoUrl: st.imageUrl }))}
                className={`p-1 rounded-xl border bg-[#060C1C] overflow-hidden cursor-pointer transition-all ${
                  config.logoUrl === st.imageUrl
                    ? "border-amber-300 ring-2 ring-cyan-400/50"
                    : "border-cyan-400/25 hover:border-cyan-300"
                }`}
                title={st.khmerName}
              >
                <img
                  src={st.imageUrl}
                  alt={st.name}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square object-cover rounded-lg"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Brand Name & Copyright */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-cyan-100 mb-1">
              ឈ្មោះម៉ាកយីហោ (Brand Name)
            </label>
            <input
              type="text"
              value={config.brandName}
              onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
              placeholder="J.K StudioAi"
              className="w-full px-3 py-2 rounded-xl border border-cyan-400/35 focus:border-cyan-300 text-xs font-semibold text-white outline-none bg-[#070E20]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-cyan-100 mb-1">
              កំណត់សំគាល់រក្សាសិទ្ធិ (Copyright Statement)
            </label>
            <input
              type="text"
              value={config.copyrightNotice}
              onChange={(e) => setConfig({ ...config, copyrightNotice: e.target.value })}
              placeholder="រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"
              className="w-full px-3 py-2 rounded-xl border border-cyan-400/35 focus:border-cyan-300 text-xs text-white outline-none bg-[#070E20]"
            />
          </div>
        </div>

        {/* Logo Upload & Delete */}
        <div className="p-4 rounded-xl border border-cyan-400/25 bg-[#070E20] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-cyan-300" />
              <span className="text-xs font-semibold text-white">
                បញ្ចូលរូបភាព Logo ផ្ទាល់ខ្លួន
              </span>
            </div>
            {config.logoUrl && (
              <button
                onClick={handleDeleteLogo}
                className="flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                លុប Logo ចេញ
              </button>
            )}
          </div>

          <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-cyan-400/40 hover:border-amber-300 rounded-xl cursor-pointer bg-[#050A17] transition-all">
            <Upload className="w-5 h-5 text-cyan-300 mb-1" />
            <span className="text-xs font-semibold text-cyan-100">
              ចុចដើម្បីជ្រើសរើសរូបភាព Logo (PNG, SVG, JPG)
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
        </div>

        {/* Position, Scale & Opacity */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-cyan-100 mb-1">
                ទីតាំងបង្ហាញលើវីដេអូ 8K
              </label>
              <select
                value={config.logoPosition}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    logoPosition: e.target.value as BrandConfig["logoPosition"]
                  })
                }
                className="w-full px-2.5 py-2 rounded-xl border border-cyan-400/35 text-xs bg-[#070E20] text-white outline-none cursor-pointer"
              >
                <option value="bottom-right">ជ្រុងក្រោមខាងស្តាំ (Bottom Right)</option>
                <option value="bottom-left">ជ្រុងក្រោមខាងឆ្វេង (Bottom Left)</option>
                <option value="top-right">ជ្រុងលើខាងស្តាំ (Top Right)</option>
                <option value="top-left">ជ្រុងលើខាងឆ្វេង (Top Left)</option>
                <option value="center">កណ្តាលអេក្រង់ (Watermark Center)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cyan-100 mb-1">
                បង្ហាញ Watermark
              </label>
              <button
                onClick={() => setConfig({ ...config, showWatermark: !config.showWatermark })}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  config.showWatermark
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                    : "bg-slate-900 border-slate-700 text-slate-300"
                }`}
              >
                {config.showWatermark ? "✓ កំពុងបើកបង្ហាញ" : "✕ បិទ Watermark"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-cyan-100 mb-1.5">
              រចនាប័ទ្មស្លាកសញ្ញា (Badge Style)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: "modern", label: "Modern" },
                  { id: "gold", label: "Royal Gold" },
                  { id: "film", label: "Cinema Film" },
                  { id: "minimal", label: "Minimal" }
                ] as const
              ).map((bs) => (
                <button
                  key={bs.id}
                  type="button"
                  onClick={() => setConfig({ ...config, badgeStyle: bs.id })}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                    config.badgeStyle === bs.id
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-[#070E20] border-cyan-400/25 text-slate-200"
                  }`}
                >
                  {bs.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-200">ទំហំ Logo (Scale):</span>
                <span className="font-mono text-amber-300 font-semibold">
                  {Math.round(config.logoScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.05"
                value={config.logoScale}
                onChange={(e) => setConfig({ ...config, logoScale: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-200">កម្រិតច្បាស់ (Opacity):</span>
                <span className="font-mono text-amber-300 font-semibold">
                  {Math.round(config.logoOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.0"
                step="0.05"
                value={config.logoOpacity}
                onChange={(e) => setConfig({ ...config, logoOpacity: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-cyan-400/20">
          <button
            onClick={handleResetToDefault}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-cyan-500/15 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
            កំណត់ឡើងវិញ (Reset)
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-600 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              បោះបង់
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold shadow-[0_0_18px_rgba(34,211,238,0.4)] cursor-pointer hover:brightness-110"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  បានរក្សាទុក!
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  រក្សាទុកម៉ាកយីហោ
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
