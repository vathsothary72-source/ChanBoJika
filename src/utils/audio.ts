import { AiExecutionMeta, Scene, StudioMasterPreset, StudioPresetId } from "../types";
import { getCharacter } from "../data/characters";
import { getStoredAiEngine } from "./aiRegistry";

export type VoiceSynthesisEngine = "auto" | "gemini_lite" | "gemini_pro";

export const STUDIO_PRESETS: Record<StudioPresetId, StudioMasterPreset> = {
  cinematic: {
    id: "cinematic",
    name: "Movie Dubber Studio",
    khmerName: "ស្ទូឌីយោភាពយន្ត (ភាពយន្តភាគ / រឿងកុន)",
    description: "បង្កើនភាពកក់ក្តៅដើមទ្រូង ច្បាស់ពាក្យខ្មែរ ១០០% និងបន្ថែមកម្រិតរំញ័រភាពយន្ត",
    warmthGain: 3.5,
    clarityGain: 4.0,
    airGain: 1.8,
    compressionThreshold: -16,
    compressionRatio: 3.2
  },
  broadcast: {
    id: "broadcast",
    name: "Warm Radio & Podcast",
    khmerName: "វិទ្យុ និងផតខាស (Warm Studio Mic)",
    description: "សំឡេងជិតមាត់ បែបមីក្រូហ្វូនថ្លៃ ធ្ងន់ និងកក់ក្តៅ ស័ក្តិសមសម្រាប់អត្ថបទព័ត៌មាន",
    warmthGain: 4.8,
    clarityGain: 2.5,
    airGain: 1.0,
    compressionThreshold: -20,
    compressionRatio: 4.0
  },
  capcut: {
    id: "capcut",
    name: "TikTok / CapCut Ultra Clarity",
    khmerName: "វីដេអូខ្លី CapCut / TikTok (សំឡេងលេចធ្លោ)",
    description: "សំឡេងច្បាស់ជ្រះ មិនរំខានដោយភ្លេងកំដរ ស្តាប់តាមទូរស័ព្ទឮច្បាស់គ្រប់តួអក្សរ",
    warmthGain: 1.5,
    clarityGain: 5.5,
    airGain: 2.5,
    compressionThreshold: -14,
    compressionRatio: 3.5
  },
  natural: {
    id: "natural",
    name: "Pure Natural Studio",
    khmerName: "ធម្មជាតិស្អាត (Clean Acoustic)",
    description: "កម្រិតតុល្យភាពសំឡេងធម្មជាតិ កែសម្រួលកម្រិតរលកសំឡេងឲ្យរលូន មិនរឹង",
    warmthGain: 1.5,
    clarityGain: 1.5,
    airGain: 0.8,
    compressionThreshold: -12,
    compressionRatio: 2.0
  },
  bypass: {
    id: "bypass",
    name: "Raw Audio",
    khmerName: "សំឡេងដើម (Raw Output)",
    description: "សំឡេងដើមចេញពីប្រព័ន្ធ Neural ដោយមិនឆ្លងកាត់ស្ទូឌីយោ DSP",
    warmthGain: 0,
    clarityGain: 0,
    airGain: 0,
    compressionThreshold: 0,
    compressionRatio: 1
  }
};

// Encode an AudioBuffer to a valid standard 16-bit PCM WAV Blob
export function encodeWAV(audioBuffer: AudioBuffer): Blob {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  // Interleave channels if multiple, or take mono
  const length = audioBuffer.length * blockAlign;
  const buffer = new ArrayBuffer(44 + length);
  const view = new DataView(buffer);

  function writeString(offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  // RIFF chunk descriptor
  writeString(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  writeString(8, "WAVE");

  // FMT sub-chunk
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // SubChunk1Size (16 for PCM)
  view.setUint16(20, format, true); // AudioFormat
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // DATA sub-chunk
  writeString(36, "data");
  view.setUint32(40, length, true);

  // Write PCM audio samples
  let offset = 44;
  const channelData: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channelData.push(audioBuffer.getChannelData(c));
  }

  for (let i = 0; i < audioBuffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      let sample = channelData[c][i];
      // Clamp between -1 and 1
      sample = Math.max(-1, Math.min(1, sample));
      // Scale to 16-bit signed int
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

// Master audio through studio EQ and dynamic limiter using OfflineAudioContext
export async function applyStudioMastering(
  audioBlob: Blob,
  preset: StudioMasterPreset = STUDIO_PRESETS.cinematic
): Promise<Blob> {
  if (preset.id === "bypass") {
    return audioBlob;
  }

  const arrayBuffer = await audioBlob.arrayBuffer();
  // Use temporary AudioContext to decode audio
  const tempCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const decodedBuffer = await tempCtx.decodeAudioData(arrayBuffer);
  tempCtx.close();

  const sampleRate = decodedBuffer.sampleRate;
  const channels = decodedBuffer.numberOfChannels;
  const length = decodedBuffer.length;

  const offlineCtx = new OfflineAudioContext(channels, length, sampleRate);

  // Audio source
  const source = offlineCtx.createBufferSource();
  source.buffer = decodedBuffer;

  // 1. Warmth filter: LowShelf at 160Hz for chest resonance
  const lowShelf = offlineCtx.createBiquadFilter();
  lowShelf.type = "lowshelf";
  lowShelf.frequency.value = 160;
  lowShelf.gain.value = preset.warmthGain;

  // 2. Vocal Clarity filter: Peaking at 3200Hz for crisp Khmer articulation
  const midPeak = offlineCtx.createBiquadFilter();
  midPeak.type = "peaking";
  midPeak.frequency.value = 3200;
  midPeak.Q.value = 1.2;
  midPeak.gain.value = preset.clarityGain;

  // 3. Air filter: HighShelf at 8500Hz for breath airiness
  const highShelf = offlineCtx.createBiquadFilter();
  highShelf.type = "highshelf";
  highShelf.frequency.value = 8500;
  highShelf.gain.value = preset.airGain;

  // 4. Studio Dynamics Compressor: evening out dynamic peaks
  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = preset.compressionThreshold;
  compressor.knee.value = 10;
  compressor.ratio.value = preset.compressionRatio;
  compressor.attack.value = 0.015;
  compressor.release.value = 0.2;

  // 5. Master Gain limiter to prevent digital clipping
  const gainNode = offlineCtx.createGain();
  gainNode.gain.value = 0.95;

  // Connect chain
  source.connect(lowShelf);
  lowShelf.connect(midPeak);
  midPeak.connect(highShelf);
  highShelf.connect(compressor);
  compressor.connect(gainNode);
  gainNode.connect(offlineCtx.destination);

  source.start(0);
  const renderedBuffer = await offlineCtx.startRendering();

  return encodeWAV(renderedBuffer);
}

// Call AI Humanize script endpoint
export async function humanizeScriptDialogue(
  text: string,
  characterId: string,
  emotion?: string,
  style?: string,
  selectedModel?: string
): Promise<{
  humanizedText: string;
  actingDirection: string;
  suggestedRate?: string;
  suggestedPitch?: string;
  _aiMeta?: AiExecutionMeta;
}> {
  const response = await fetch("/api/ai/humanize-script", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text,
      characterId,
      emotion,
      style,
      selectedModel: selectedModel || getStoredAiEngine()
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to humanize dialogue");
  }

  return await response.json();
}

export interface AutoSyncDubbingResult {
  sceneId: string;
  matchedCharacterId: string;
  matchedVoiceShortName: string;
  suggestedRate: string;
  suggestedPitch: string;
  characterChanged: boolean;
  needsEmotionRerecord: boolean;
  recommendedEmotion: string;
  reasonKhmer: string;
}

export async function autoSyncStorylineDubbing(params: {
  scenes: Scene[];
  storyTitle?: string;
  eraRealm?: string;
  selectedModel?: string;
}): Promise<{
  results: AutoSyncDubbingResult[];
  _aiMeta?: AiExecutionMeta;
}> {
  const response = await fetch("/api/ai/auto-sync-dubbing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      storyTitle: params.storyTitle || "",
      eraRealm: params.eraRealm || "auto",
      selectedModel: params.selectedModel || getStoredAiEngine(),
      scenes: params.scenes.map((s) => ({
        id: s.id,
        characterId: s.characterId,
        emotion: s.emotion,
        text: s.text,
        hasAudio: Boolean(s.audioUrl),
        editedAfterAudio: Boolean(
          s.audioUrl &&
            ((s.syncedEmotionSnapshot && s.syncedEmotionSnapshot !== s.emotion) ||
              (s.syncedTextSnapshot && s.syncedTextSnapshot.trim() !== s.text.trim()) ||
              (s.syncedCharacterSnapshot && s.syncedCharacterSnapshot !== s.characterId))
        )
      }))
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Auto-Sync AI Dubbing failed");
  }

  return await response.json();
}

// Measure duration of an audio blob or URL
export async function getAudioDuration(audioUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.src = audioUrl;
    audio.addEventListener("loadedmetadata", () => {
      const dur = audio.duration;
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 2.5);
    });
    audio.addEventListener("error", () => {
      resolve(3.0); // fallback duration in seconds
    });
  });
}

// Synthesize audio for a single scene with optional automatic studio mastering
export async function synthesizeSceneAudio(
  scene: Scene,
  studioPreset: StudioMasterPreset = STUDIO_PRESETS.cinematic,
  options?: { voiceEngine?: VoiceSynthesisEngine; actingStyle?: string }
): Promise<{ audioUrl: string; audioBlob: Blob; duration: number }> {
  const charConfig = getCharacter(scene.characterId);
  const voice = charConfig.voiceShortName;
  const rate = scene.rate || charConfig.defaultRate;
  const pitch = scene.pitch || charConfig.defaultPitch;

  const response = await fetch("/api/tts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text: scene.text,
      characterId: scene.characterId,
      voiceShortName: voice,
      rate,
      pitch,
      voiceEngine: options?.voiceEngine || "auto",
      actingStyle:
        options?.actingStyle ||
        (scene.emotion ? `Expressive Khmer cinema acting (${scene.emotion})` : undefined)
    })
  });

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || "Voice synthesis failed");
  }

  let audioBlob = await response.blob();

  // Apply studio mastering enhancement if not bypassed
  if (studioPreset && studioPreset.id !== "bypass") {
    try {
      audioBlob = await applyStudioMastering(audioBlob, studioPreset);
    } catch (mErr) {
      console.warn("Studio mastering fallback to raw audio:", mErr);
    }
  }

  const audioUrl = URL.createObjectURL(audioBlob);
  const duration = await getAudioDuration(audioUrl);

  return { audioUrl, audioBlob, duration };
}

// Combine all scenes into a single master audio track with optional studio mastering
export async function exportCombinedAudio(
  scenes: Scene[],
  studioPreset: StudioMasterPreset = STUDIO_PRESETS.cinematic,
  options?: { voiceEngine?: VoiceSynthesisEngine }
): Promise<Blob> {
  const response = await fetch("/api/tts/combine", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      voiceEngine: options?.voiceEngine || "auto",
      scenes: scenes.map((s) => ({
        text: s.text,
        characterId: s.characterId,
        emotion: s.emotion,
        rate: s.rate,
        pitch: s.pitch
      }))
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to combine audio");
  }

  let combinedBlob = await response.blob();

  // Apply studio mastering to the combined story track
  if (studioPreset && studioPreset.id !== "bypass") {
    try {
      combinedBlob = await applyStudioMastering(combinedBlob, studioPreset);
    } catch (mErr) {
      console.warn("Combined audio studio mastering fallback:", mErr);
    }
  }

  return combinedBlob;
}

// Convert seconds into SRT timestamp format: HH:MM:SS,mmm
export function formatSRTTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(millis, 3)}`;
}

// Convert seconds into VTT timestamp format: HH:MM:SS.mmm
export function formatVTTTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);

  const pad = (n: number, z = 2) => String(n).padStart(z, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(millis, 3)}`;
}

// Generate standard SRT subtitle file for video editors (CapCut, Premiere, etc.)
export function generateSRT(scenes: Scene[]): string {
  let currentTime = 0.5; // slight initial offset
  const entries: string[] = [];

  scenes.forEach((scene, idx) => {
    const duration = scene.duration || Math.max(2.5, scene.text.length * 0.12);
    const start = currentTime;
    const end = start + duration;

    const char = getCharacter(scene.characterId);
    entries.push(
      `${idx + 1}\n${formatSRTTime(start)} --> ${formatSRTTime(end)}\n[${char.khmerName}]: ${scene.text.trim()}\n`
    );

    currentTime = end + 0.3; // 300ms natural conversational pause
  });

  return entries.join("\n");
}

// Generate WebVTT subtitle file
export function generateVTT(scenes: Scene[]): string {
  let currentTime = 0.5;
  const lines: string[] = ["WEBVTT\n"];

  scenes.forEach((scene, idx) => {
    const duration = scene.duration || Math.max(2.5, scene.text.length * 0.12);
    const start = currentTime;
    const end = start + duration;

    const char = getCharacter(scene.characterId);
    lines.push(
      `${idx + 1}\n${formatVTTTime(start)} --> ${formatVTTTime(end)}\n<v ${char.name}>${scene.text.trim()}\n`
    );

    currentTime = end + 0.3;
  });

  return lines.join("\n");
}

// Download utility
export function downloadFile(content: Blob | string, filename: string, mimeType: string = "text/plain") {
  const blob = typeof content === "string" ? new Blob([content], { type: mimeType }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Format seconds into MM:SS
export function formatDisplayTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
