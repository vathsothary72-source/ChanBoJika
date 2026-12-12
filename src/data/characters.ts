import { Character } from "../types";

export const CHARACTERS: Character[] = [
  {
    id: "sreymom",
    name: "Sreymom",
    khmerName: "ស្រីមុំ",
    role: "តួឯកស្រី / Female Lead",
    voiceShortName: "km-KH-SreymomNeural",
    defaultRate: "-2%",
    defaultPitch: "+0Hz",
    gender: "Female",
    description: "សំឡេងនារីធម្មជាតិ ផ្អែមពិរោះ ច្បាស់លាស់ និងមានមន្តស្នេហ៍ ស័ក្តិសមសម្រាប់តួឯកស្រី និងការរៀបរាប់ទូទៅ",
    badgeColor: "bg-cyan-500/20 text-cyan-200 border-cyan-400/50"
  },
  {
    id: "piseth",
    name: "Piseth",
    khmerName: "ពិសិដ្ឋ",
    role: "តួឯកប្រុស / Male Lead",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-3%",
    defaultPitch: "-3Hz",
    gender: "Male",
    description: "សំឡេងបុរសធម្មជាតិ រឹងមាំ ថ្លៃថ្នូរ និងមានទំនុកចិត្តខ្ពស់ ស័ក្តិសមសម្រាប់តួឯកប្រុស និងការផ្សាយពាណិជ្ជកម្ម",
    badgeColor: "bg-amber-400/20 text-amber-200 border-amber-400/50"
  },
  {
    id: "kolap",
    name: "Kolap",
    khmerName: "កុលាប",
    role: "យុវតី / Young Female",
    voiceShortName: "km-KH-SreymomNeural",
    defaultRate: "+2%",
    defaultPitch: "+8Hz",
    gender: "Female",
    description: "សំឡេងក្មេងស្រី ឬយុវតី រស់រវើក ស្រស់ស្រាយ និងមានថាមពល ស័ក្តិសមសម្រាប់តួអង្គកូនស្រី ឬមិត្តភក្តិ",
    badgeColor: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/50"
  },
  {
    id: "dara",
    name: "Dara",
    khmerName: "តារា",
    role: "យុវជន / Energetic Youth",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "+3%",
    defaultPitch: "+4Hz",
    gender: "Male",
    description: "សំឡេងយុវជន រហ័សរហួន ក្លាហាន និងស្វាហាប់ ស័ក្តិសមសម្រាប់តួអង្គយុវជន និងវីដេអូកម្សាន្ត TikTok",
    badgeColor: "bg-sky-500/20 text-sky-200 border-sky-400/50"
  },
  {
    id: "ta_sok",
    name: "Ta Sok",
    khmerName: "លោកតាសុខ",
    role: "មនុស្សចាស់ / Wise Elder",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-10%",
    defaultPitch: "-15Hz",
    gender: "Male",
    description: "សំឡេងមនុស្សចាស់ ជ្រៅ ត្រជាក់ចិត្ត និងពោរពេញដោយគតិបណ្ឌិត ស័ក្តិសមសម្រាប់រឿងនិទានបុរាណ និងដំបូន្មានជីវិត",
    badgeColor: "bg-yellow-400/20 text-yellow-200 border-yellow-400/50"
  },
  {
    id: "narrator",
    name: "Narrator",
    khmerName: "អ្នករៀបរាប់រឿង",
    role: "អត្ថាធិប្បាយ / Cinematic Narrator",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-5%",
    defaultPitch: "-6Hz",
    gender: "Male",
    description: "សំឡេងនិទានរឿង កម្រិតភាពយន្ត សម្រាប់រៀបរាប់ដំណើររឿង បរិយាកាស និងផ្ទាំងទស្សនីយភាព",
    badgeColor: "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
  }
];

export const EMOTIONS = [
  { id: "calm", label: "ស្ងប់ស្ងាត់ (Calm)" },
  { id: "dramatic", label: "រំជើបរំជួល (Dramatic)" },
  { id: "mysterious", label: "អាថ៌កំបាំង (Mysterious)" },
  { id: "happy", label: "រីករាយ (Joyful)" },
  { id: "sad", label: "កម្សត់ (Melancholic)" },
  { id: "brave", label: "ម៉ឺងម៉ាត់ (Brave)" },
  { id: "excited", label: "រំភើប (Excited)" }
];

export function getCharacter(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
