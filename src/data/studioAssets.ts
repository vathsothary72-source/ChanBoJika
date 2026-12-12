import stickerAlienBaby from "../assets/images/sticker_alien_baby_1795881367687.jpg";
import stickerAngkorCore from "../assets/images/sticker_angkor_core_1795881367648.jpg";
import stickerAlienHero from "../assets/images/sticker_alien_hero_1795881368526.jpg";
import stickerAlienPrincess from "../assets/images/sticker_alien_princess_1795881368968.jpg";
import stickerAlienSage from "../assets/images/sticker_alien_sage_1795881369208.jpg";
import backdropAlenAngkor from "../assets/images/backdrop_alen_angkor_1795881369463.jpg";
import backdropAncientAngkorPalace from "../assets/images/backdrop_ancient_angkor_palace_1795882827344.jpg";
import backdropCelestialHeavenPalace from "../assets/images/backdrop_celestial_heaven_palace_1795882828265.jpg";
import backdropChineseImperialCourtyard from "../assets/images/backdrop_chinese_imperial_courtyard_1795882829273.jpg";
import actorHandsomeAncientHero from "../assets/images/actor_handsome_ancient_hero_1795882830140.jpg";
import actorBeautifulCelestialMaiden from "../assets/images/actor_beautiful_celestial_maiden_1795882830197.jpg";
import actorNobleChineseEmpress from "../assets/images/actor_noble_chinese_empress_1795882831058.jpg";
import actorModernClubDancer from "../assets/images/actor_modern_club_dancer_1796066354499.jpg";
import actorXianxiaWarlord from "../assets/images/actor_xianxia_warlord_1796066354960.jpg";
import backdropNightclubCinema from "../assets/images/backdrop_nightclub_cinema_1796066355489.jpg";
import { CharacterIdentityProfile, EraRealmId } from "../types";

export const STUDIO_IMAGES = {
  alienBaby: stickerAlienBaby,
  angkorCore: stickerAngkorCore,
  alienHero: stickerAlienHero,
  alienPrincess: stickerAlienPrincess,
  alienSage: stickerAlienSage,
  backdropAlenAngkor,
  backdropAncientAngkorPalace,
  backdropCelestialHeavenPalace,
  backdropChineseImperialCourtyard,
  backdropNightclubCinema,
  actorHandsomeAncientHero,
  actorBeautifulCelestialMaiden,
  actorNobleChineseEmpress,
  actorModernClubDancer,
  actorXianxiaWarlord
} as const;

export interface EraRealmPreset {
  id: Exclude<EraRealmId, "auto">;
  name: string;
  khmerName: string;
  cultureLabel: string;
  religionLabel: string;
  description: string;
  backdropUrl: string;
}

export const ERA_REALM_PRESETS: EraRealmPreset[] = [
  {
    id: "ancient_khmer",
    name: "Ancient Angkor Kingdom",
    khmerName: "អាណាចក្រអង្គរវត្តបុរាណ",
    cultureLabel: "ព្រះរាជាណាចក្រកម្ពុជាសម័យអង្គរ",
    religionLabel: "ព្រះពុទ្ធសាសនា & ទេវកថាខ្មែរ",
    description: "ប្រាសាទថ្មភក់អង្គរ នាគព័ន្ធ ស្រះឈូក សម្លៀកបំពាក់សំពត់ហូលមាស និងព្រះខ័នបុរាណ",
    backdropUrl: backdropAncientAngkorPalace
  },
  {
    id: "celestial_heaven",
    name: "Celestial Heaven Realm",
    khmerName: "ឋានសួគ៌ទេវតា (Xianxia)",
    cultureLabel: "ឋានលើ / ពិភពទេវតាអមតៈ",
    religionLabel: "ទេវកថាឋានសួគ៌ និងផ្កាឈូកទិព្វ",
    description: "វាំងត្បូងលើពពក ទឹកធ្លាក់ឋានសួគ៌ សម្លៀកបំពាក់សូត្រពណ៌ស-មាសហោះរសាត់",
    backdropUrl: backdropCelestialHeavenPalace
  },
  {
    id: "chinese_palace",
    name: "Ancient Chinese Dynasty",
    khmerName: "រជ្ជកាលបុរាណចិន (ហាន-ថាង)",
    cultureLabel: "ចក្រភពចិនបុរាណសម័យហាន-ថាង",
    religionLabel: "ទំនៀមទម្លាប់ព្រះរាជវាំង និងខុងជឺ",
    description: "ព្រះរាជវាំងសសរក្រហម ចង្កៀងគោមសូត្រ ផ្កាមែក និងឈុតហាន់ហ្វូ (Hanfu)",
    backdropUrl: backdropChineseImperialCourtyard
  },
  {
    id: "alen_future",
    name: "Alen Future Quantum",
    khmerName: "អនាគត Alen (Flux Cosmic)",
    cultureLabel: "អារ្យធម៌អនាគត Alen-Angkor",
    religionLabel: "ថាមពលកង់ទិច និងបញ្ញាអង្គរ",
    description: "ទីក្រុងប្រាសាទអនាគតកង់ទិច ពន្លឺផ្លាស្មាខៀវ និងឈុតចម្បាំងអវកាស",
    backdropUrl: backdropAlenAngkor
  },
  {
    id: "nightclub_edm",
    name: "Nightclub & Live House EDM",
    khmerName: "ក្លឹបរាត្រី & ឆាក DJ Remix",
    cultureLabel: "Live House ក្លឹបតន្ត្រីសម័យទំនើប",
    religionLabel: "បរិយាកាសតន្ត្រី FunkyHouse & EDM",
    description: "ភ្លើងឡាស៊ែរក្លឹបរាត្រី ផ្សែងឆាក ភ្លើង LED ឌីជេ និងចង្វាក់ភ្លេងក្លឹបញាក់កន្ត្រាក់",
    backdropUrl: backdropNightclubCinema
  },
  {
    id: "modern_urban",
    name: "Modern City Action",
    khmerName: "ទីក្រុងទំនើប & សកម្មភាពរត់/ប្រដេញ",
    cultureLabel: "ទីក្រុងទំនើបពេលរាត្រី",
    religionLabel: "ភាពយន្តសកម្មភាពសម័យទំនើប",
    description: "ផ្លូវភ្លើងអ៊ីយូតាទីក្រុងទំនើប ចលនារត់លឿន និងភ្លើងពណ៌ពេលយប់",
    backdropUrl: backdropNightclubCinema
  }
];

export function getEraBackdropUrl(eraRealm?: EraRealmId): string {
  if (!eraRealm || eraRealm === "auto") return backdropAncientAngkorPalace;
  const found = ERA_REALM_PRESETS.find((e) => e.id === eraRealm);
  return found ? found.backdropUrl : backdropAncientAngkorPalace;
}

export interface StickerAsset {
  id: string;
  name: string;
  khmerName: string;
  imageUrl: string;
  category: "mascot" | "angkor" | "character";
}

export const REAL_STICKERS: StickerAsset[] = [
  {
    id: "sticker-jika-baby",
    name: "JIKA Baby Guardian",
    khmerName: "រូបសញ្ញា JIKA Baby អនាគត",
    imageUrl: stickerAlienBaby,
    category: "mascot"
  },
  {
    id: "sticker-angkor-core",
    name: "Angkor Quantum Lotus",
    khmerName: "ផ្កាឈូកអង្គរកង់ទិច",
    imageUrl: stickerAngkorCore,
    category: "angkor"
  },
  {
    id: "sticker-ancient-hero",
    name: "Ancient Royal Hero",
    khmerName: "តួឯកប្រុសសម័យបុរាណ",
    imageUrl: actorHandsomeAncientHero,
    category: "character"
  },
  {
    id: "sticker-celestial-maiden",
    name: "Celestial Heaven Goddess",
    khmerName: "ទេពអប្សរឋានសួគ៌",
    imageUrl: actorBeautifulCelestialMaiden,
    category: "character"
  },
  {
    id: "sticker-noble-empress",
    name: "Imperial Palace Princess",
    khmerName: "ព្រះនាងព្រះរាជវាំងបុរាណ",
    imageUrl: actorNobleChineseEmpress,
    category: "character"
  },
  {
    id: "sticker-alien-sage",
    name: "Angkor Hologram Sage",
    khmerName: "ព្រឹទ្ធាចារ្យប្រាជ្ញាអង្គរ",
    imageUrl: stickerAlienSage,
    category: "character"
  }
];

export function createDefaultCharacterBible(): Record<string, CharacterIdentityProfile> {
  return {
    sreymom: {
      characterId: "sreymom",
      faceLockCode: "FACE-SREYMOM-01",
      eraCostume: "celestial_heaven",
      facialTraits: "ភ្នែកមុតថ្លា សម្បុរសរលោង សក់វែងបួងគ្រឿងអលង្ការផ្កាឈូកមាស-ត្បូង",
      costumeSummaryKhmer: "ឈុតទេពធីតាសូត្រស-ខៀវខ្ចីបុរាណ រចនាមាស",
      signatureProp: "lotus_offering"
    },
    piseth: {
      characterId: "piseth",
      faceLockCode: "FACE-PISETH-02",
      eraCostume: "ancient_khmer",
      facialTraits: "ផ្ទៃមុខស្រស់សង្ហាម៉ឺងម៉ាត់ ម្កុដមាសបុរាណ សក់វែងចងឡើងលើ",
      costumeSummaryKhmer: "ឈុតអាវក្រោះចម្បាំងស្តេចបុរាណខ្មែរ សូត្រមាសនិងសំរឹទ្ធ",
      signatureProp: "royal_sword"
    },
    kolap: {
      characterId: "kolap",
      faceLockCode: "FACE-KOLAP-03",
      eraCostume: "chinese_palace",
      facialTraits: "មុខស្រស់ស្អាតថ្លៃថ្នូរ ម្កុដហង្សមាស-ត្បូងមរកត",
      costumeSummaryKhmer: "ឈុតព្រះនាងហាន់ហ្វូពណ៌ក្រហមមាសប៉ាក់រូបហង្ស",
      signatureProp: "jade_flute_scroll"
    },
    dara: {
      characterId: "dara",
      faceLockCode: "FACE-DARA-04",
      eraCostume: "alen_future",
      facialTraits: "យុវជនស្វាហាប់ កែវភ្នែកកង់ទិចភ្លឺថ្លា",
      costumeSummaryKhmer: "ឈុតអ្នកប្រយុទ្ធអវកាស Alen Future ខៀវ-មាស",
      signatureProp: "royal_sword"
    },
    ta_sok: {
      characterId: "ta_sok",
      faceLockCode: "FACE-TASOK-05",
      eraCostume: "ancient_khmer",
      facialTraits: "ព្រឹទ្ធាចារ្យពុកមាត់ពុកចង្ការស មុខមាំពោរពេញដោយប្រាជ្ញា",
      costumeSummaryKhmer: "ឈុតគ្រូធំបុរាណសម័យអង្គរ ប្រើធូប និងគម្ពីរ",
      signatureProp: "sacred_incense"
    },
    narrator: {
      characterId: "narrator",
      faceLockCode: "FACE-NARRATOR-06",
      eraCostume: "ancient_khmer",
      facialTraits: "និមិត្តសញ្ញាផ្កាឈូកស័ក្តិសិទ្ធិអង្គរ",
      costumeSummaryKhmer: "អត្ថាធិប្បាយភាពយន្តបុរាណនិងទេវកថា",
      signatureProp: "palace_lantern"
    }
  };
}

export function getCharacterPortraitUrl(
  characterId: string,
  eraRealm?: EraRealmId,
  characterBible?: Record<string, CharacterIdentityProfile>
): string {
  const locked = characterBible?.[characterId];
  if (locked?.customPortraitUrl) {
    return locked.customPortraitUrl;
  }

  const effectiveEra =
    eraRealm && eraRealm !== "auto" ? eraRealm : locked?.eraCostume || "ancient_khmer";

  switch (characterId) {
    case "sreymom":
      if (effectiveEra === "nightclub_edm" || effectiveEra === "modern_urban") {
        return actorModernClubDancer;
      }
      if (effectiveEra === "alen_future") return stickerAlienPrincess;
      if (effectiveEra === "chinese_palace") return actorNobleChineseEmpress;
      return actorBeautifulCelestialMaiden;
    case "kolap":
      if (effectiveEra === "nightclub_edm" || effectiveEra === "modern_urban") {
        return actorModernClubDancer;
      }
      if (effectiveEra === "alen_future") return stickerAlienPrincess;
      return actorNobleChineseEmpress;
    case "piseth":
      if (effectiveEra === "alen_future") return stickerAlienHero;
      if (effectiveEra === "chinese_palace" || effectiveEra === "celestial_heaven") {
        return actorXianxiaWarlord;
      }
      return actorHandsomeAncientHero;
    case "dara":
      if (effectiveEra === "alen_future") return stickerAlienHero;
      return actorXianxiaWarlord;
    case "ta_sok":
      return actorXianxiaWarlord;
    case "narrator":
    default:
      if (/warrior|hero|male|man|boy|warlord/i.test(characterId)) {
        return actorXianxiaWarlord;
      }
      return actorBeautifulCelestialMaiden;
  }
}

export const ACTOR_GALLERY_CHOICES = [
  { id: "xianxia-warlord", label: "វីរបុរសដាវគុន (Xianxia Hero)", url: actorXianxiaWarlord },
  { id: "club-dancer", label: "នារីក្លឹប & សម័យទំនើប", url: actorModernClubDancer },
  { id: "hero-ancient", label: "ប្រុសសង្ហាសម័យបុរាណ", url: actorHandsomeAncientHero },
  { id: "maiden-celestial", label: "ស្រីស្អាតឋានសួគ៌", url: actorBeautifulCelestialMaiden },
  { id: "empress-palace", label: "ព្រះនាងព្រះរាជវាំង", url: actorNobleChineseEmpress },
  { id: "hero-future", label: "តួឯកប្រុសអនាគត", url: stickerAlienHero },
  { id: "apsara-future", label: "ទេពអប្សរអនាគត", url: stickerAlienPrincess }
];
