import React from "react";
import { CHARACTERS } from "../data/characters";
import {
  ACTOR_GALLERY_CHOICES,
  createDefaultCharacterBible,
  ERA_REALM_PRESETS,
  getCharacterPortraitUrl
} from "../data/studioAssets";
import { AuthenticProp, CharacterIdentityProfile, EraRealmId } from "../types";
import { ShieldCheck, Upload, UserCheck, X, Check } from "lucide-react";

interface CharacterBibleModalProps {
  eraRealm: EraRealmId;
  characterBible: Record<string, CharacterIdentityProfile>;
  onChangeEraRealm: (era: EraRealmId) => void;
  onChangeBible: (bible: Record<string, CharacterIdentityProfile>) => void;
  onClose: () => void;
}

const PROP_OPTIONS: Array<{ id: AuthenticProp; label: string }> = [
  { id: "lotus_offering", label: "ផ្កាឈូកស័ក្តិសិទ្ធិ (Sacred Lotus)" },
  { id: "royal_sword", label: "ព្រះខ័ន / ដាវចម្បាំងបុរាណ" },
  { id: "jade_flute_scroll", label: "គម្ពីរ & ខ្លុយត្បូងឋានសួគ៌" },
  { id: "palace_lantern", label: "ចង្កៀងគោមព្រះរាជវាំង" },
  { id: "sacred_incense", label: "ធូប និងទិព្វមន្តបុរាណ" },
  { id: "none", label: "គ្មានឧបករណ៍បន្ថែម" }
];

export const CharacterBibleModal: React.FC<CharacterBibleModalProps> = ({
  eraRealm,
  characterBible,
  onChangeEraRealm,
  onChangeBible,
  onClose
}) => {
  const activeBible =
    Object.keys(characterBible || {}).length > 0
      ? characterBible
      : createDefaultCharacterBible();

  const updateProfile = (
    charId: string,
    patch: Partial<CharacterIdentityProfile>
  ) => {
    const existing = activeBible[charId] || createDefaultCharacterBible()[charId];
    onChangeBible({
      ...activeBible,
      [charId]: {
        ...existing,
        ...patch
      }
    });
  };

  const handleUploadCustomFace = (
    charId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateProfile(charId, { customPortraitUrl: url });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="alen-panel rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="px-6 py-4 bg-[#081228] border-b border-cyan-400/25 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-angkor text-base text-luminous-cyan">
                ចាក់សោមុខមាត់តួអង្គ និងសម័យកាលសាសនា (Character Face &amp; Era Lock)
              </h2>
              <p className="text-xs text-slate-200 font-khmer">
                ធានាថាមុខមាត់ សំលៀកបំពាក់ ឧបករណ៍ និងប្រាសាទព្រះរាជវាំងរបស់តួអង្គនីមួយៗដូចគ្នា ១០០% គ្រប់ឈុតមិនវង្វេងតួអង្គ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-cyan-500/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* World / Era / Country / Religion Selector */}
          <div className="p-4 rounded-2xl bg-[#050A17] border border-amber-400/35 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="font-angkor-sub text-sm text-luminous-gold">
                ១. ជ្រើសរើសសម័យកាល ប្រទេស ឋានសួគ៌ និងសាសនាសម្រាប់រឿងទាំងមូល
              </div>
              <button
                onClick={() => onChangeEraRealm("auto")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  eraRealm === "auto"
                    ? "bg-cyan-400 text-slate-950 border-cyan-300"
                    : "bg-[#091227] text-cyan-200 border-cyan-400/30"
                }`}
              >
                {eraRealm === "auto" ? "✓ " : ""}ស្វ័យប្រវត្តិតាមសាច់រឿង (AI Auto-Detect)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ERA_REALM_PRESETS.map((preset) => {
                const isSelected = eraRealm === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => onChangeEraRealm(preset.id)}
                    className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-amber-300 ring-2 ring-amber-300/60 bg-cyan-500/15"
                        : "border-cyan-400/25 bg-[#081024] hover:border-cyan-300"
                    }`}
                  >
                    <img
                      src={preset.backdropUrl}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                    <div className="p-2.5 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{preset.khmerName}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                      </div>
                      <div className="text-[10px] text-cyan-200">{preset.religionLabel}</div>
                      <p className="text-[10px] text-slate-300 line-clamp-2">{preset.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-Character Face & Costume Identity Lock Grid */}
          <div className="space-y-3">
            <div className="font-angkor-sub text-sm text-luminous-cyan">
              ២. ចងចាំមុខមាត់ សំលៀកបំពាក់ និងឧបករណ៍ប្រចាំតួអង្គនីមួយៗ (Locked Face Bible)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CHARACTERS.map((char) => {
                const profile =
                  activeBible[char.id] || createDefaultCharacterBible()[char.id];
                const resolvedPortrait = getCharacterPortraitUrl(
                  char.id,
                  eraRealm,
                  activeBible
                );

                return (
                  <div
                    key={char.id}
                    className="p-4 rounded-2xl bg-[#050A17] border border-cyan-400/30 flex gap-3.5"
                  >
                    <div className="w-24 shrink-0 space-y-2">
                      <div className="relative rounded-xl overflow-hidden border-2 border-amber-300/70 aspect-[3/4] bg-black">
                        <img
                          src={resolvedPortrait}
                          alt={char.khmerName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-black/75 text-[9px] font-mono text-cyan-200 text-center truncate">
                          {profile.faceLockCode}
                        </div>
                      </div>

                      <label className="w-full py-1 px-1.5 rounded-lg bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/40 text-[10px] font-semibold text-cyan-100 flex items-center justify-center gap-1 cursor-pointer">
                        <Upload className="w-3 h-3 text-amber-300" />
                        <span>ប្តូរមុខតួ</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadCustomFace(char.id, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex-1 space-y-2 text-xs min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-white text-sm">{char.khmerName}</span>
                          <span className="text-[11px] text-amber-200 ml-1.5">({char.name})</span>
                        </div>
                        <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-400/30">
                          <ShieldCheck className="w-3 h-3" />
                          FACE LOCKED
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-cyan-200 mb-0.5">
                            ជ្រើសរើសមុខតួសម្តែង៖
                          </label>
                          <select
                            value={profile.customPortraitUrl || ""}
                            onChange={(e) =>
                              updateProfile(char.id, {
                                customPortraitUrl: e.target.value || undefined
                              })
                            }
                            className="w-full px-2 py-1 rounded-lg bg-[#091227] border border-cyan-400/30 text-[11px] text-white outline-none"
                          >
                            <option value="">ស្វ័យប្រវត្តិតាមសម័យ</option>
                            {ACTOR_GALLERY_CHOICES.map((g) => (
                              <option key={g.id} value={g.url}>
                                {g.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-cyan-200 mb-0.5">
                            សំលៀកបំពាក់សម័យ៖
                          </label>
                          <select
                            value={profile.eraCostume}
                            onChange={(e) =>
                              updateProfile(char.id, {
                                eraCostume: e.target.value as Exclude<EraRealmId, "auto">
                              })
                            }
                            className="w-full px-2 py-1 rounded-lg bg-[#091227] border border-cyan-400/30 text-[11px] text-amber-200 outline-none"
                          >
                            {ERA_REALM_PRESETS.map((e) => (
                              <option key={e.id} value={e.id}>
                                {e.khmerName}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-cyan-200 mb-0.5">
                          ឧបករណ៍ប្រចាំតួអង្គ (Prop)៖
                        </label>
                        <select
                          value={profile.signatureProp}
                          onChange={(e) =>
                            updateProfile(char.id, {
                              signatureProp: e.target.value as AuthenticProp
                            })
                          }
                          className="w-full px-2 py-1 rounded-lg bg-[#091227] border border-cyan-400/30 text-[11px] text-white outline-none"
                        >
                          {PROP_OPTIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] text-cyan-200 mb-0.5">
                          ភិនភាគមុខ &amp; សំលៀកបំពាក់៖
                        </label>
                        <input
                          type="text"
                          value={profile.costumeSummaryKhmer}
                          onChange={(e) =>
                            updateProfile(char.id, { costumeSummaryKhmer: e.target.value })
                          }
                          className="w-full px-2 py-1 rounded-lg bg-[#091227] border border-cyan-400/25 text-[11px] text-slate-100 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#081228] border-t border-cyan-400/25 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            រក្សាទុក និងបិទ (Apply Face &amp; Era Lock)
          </button>
        </div>
      </div>
    </div>
  );
};
