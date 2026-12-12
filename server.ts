import express, { Request, Response } from "express";
import path from "path";
import fs from "fs";
import os from "os";
import http from "http";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel, Type } from "@google/genai";
import { WebSocketServer, WebSocket } from "ws";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const execFileAsync = promisify(execFile);
const GENERATED_VIDEO_DIR = path.join(os.tmpdir(), "jika_generated_videos");
fs.mkdirSync(GENERATED_VIDEO_DIR, { recursive: true });

const PORT = 3000;

interface CharacterConfig {
  id: string;
  name: string;
  khmerName: string;
  role: string;
  voiceShortName: string;
  defaultRate: string;
  defaultPitch: string;
  description: string;
  badgeColor: string;
}

const CHARACTERS: CharacterConfig[] = [
  {
    id: "sreymom",
    name: "Sreymom",
    khmerName: "ស្រីមុំ",
    role: "Heroine / Female Lead",
    voiceShortName: "km-KH-SreymomNeural",
    defaultRate: "-2%",
    defaultPitch: "+0Hz",
    description: "សំឡេងនារីធម្មជាតិ ផ្អែមពិរោះ ច្បាស់លាស់ និងមានមន្តស្នេហ៍ ស័ក្តិសមសម្រាប់តួឯកស្រី",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300"
  },
  {
    id: "piseth",
    name: "Piseth",
    khmerName: "ពិសិដ្ឋ",
    role: "Hero / Male Lead",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-3%",
    defaultPitch: "-3Hz",
    description: "សំឡេងបុរសធម្មជាតិ រឹងមាំ ថ្លៃថ្នូរ និងមានទំនុកចិត្តខ្ពស់ ស័ក្តិសមសម្រាប់តួឯកប្រុស",
    badgeColor: "bg-stone-100 text-stone-900 border-stone-300"
  },
  {
    id: "kolap",
    name: "Kolap",
    khmerName: "កុលាប",
    role: "Young Female / Girl",
    voiceShortName: "km-KH-SreymomNeural",
    defaultRate: "+2%",
    defaultPitch: "+8Hz",
    description: "សំឡេងយុវតី រស់រវើក ស្រស់ស្រាយ និងមានថាមពល ស័ក្តិសមសម្រាប់តួអង្គក្មេងស្រី",
    badgeColor: "bg-rose-100 text-rose-900 border-rose-300"
  },
  {
    id: "dara",
    name: "Dara",
    khmerName: "តារា",
    role: "Young Male / Youth",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "+3%",
    defaultPitch: "+4Hz",
    description: "សំឡេងយុវជន រហ័សរហួន ក្លាហាន និងស្វាហាប់ ស័ក្តិសមសម្រាប់តួអង្គយុវជន",
    badgeColor: "bg-blue-100 text-blue-900 border-blue-300"
  },
  {
    id: "ta_sok",
    name: "Ta Sok",
    khmerName: "លោកតាសុខ",
    role: "Elder / Grandfather",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-10%",
    defaultPitch: "-15Hz",
    description: "សំឡេងមនុស្សចាស់ ជ្រៅ ត្រជាក់ចិត្ត និងពោរពេញដោយគតិបណ្ឌិត",
    badgeColor: "bg-yellow-100 text-yellow-900 border-yellow-300"
  },
  {
    id: "narrator",
    name: "Narrator",
    khmerName: "អ្នករៀបរាប់",
    role: "Story Narrator",
    voiceShortName: "km-KH-PisethNeural",
    defaultRate: "-5%",
    defaultPitch: "-6Hz",
    description: "សំឡេងនិទានរឿង កម្រិតភាពយន្ត សម្រាប់រៀបរាប់ដំណើររឿង និងបរិយាកាស",
    badgeColor: "bg-neutral-100 text-neutral-900 border-neutral-300"
  }
];

// Humanize Khmer text with clean spacing for natural neural breathing and pauses
function humanizeKhmerTextForSpeech(text: string): string {
  if (!text) return "";
  let formatted = text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .trim();

  // Ensure clean space after Cambodian full stop (។), question, or exclamation marks without injecting ASCII ellipses
  formatted = formatted.replace(/([។!?])(?=[^\s])/g, "$1 ");
  formatted = formatted.replace(/([ៗ])/g, "$1 ");
  formatted = formatted.replace(/([:៖])/g, "៖ ");
  formatted = formatted.replace(/[«»"]/g, " ");
  formatted = formatted.replace(/\s{2,}/g, " ");
  return formatted.trim() || "សួស្តី";
}

// Escape XML special characters so Edge TTS SSML never breaks on punctuation like & or <
function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Merge multiple RIFF/WAV buffers (same PCM format) into a single valid WAV buffer
function concatWavBuffers(wavBuffers: Buffer[]): Buffer {
  if (wavBuffers.length === 1) return wavBuffers[0];
  const header = Buffer.from(wavBuffers[0].subarray(0, 44));
  const pcmChunks = wavBuffers.map((buf) => (buf.length > 44 ? buf.subarray(44) : buf));
  const totalPcmBytes = pcmChunks.reduce((sum, b) => sum + b.length, 0);
  header.writeUInt32LE(36 + totalPcmBytes, 4);
  header.writeUInt32LE(totalPcmBytes, 40);
  return Buffer.concat([header, ...pcmChunks]);
}

// Map character/voice settings to Gemini TTS prebuilt voices
function mapToGeminiVoice(characterId?: string, voiceShortName?: string, overrideVoice?: string): string {
  if (overrideVoice && /^[A-Za-z0-9_-]{2,48}$/.test(overrideVoice.trim())) {
    return overrideVoice.trim();
  }
  if (characterId === "sreymom" || characterId === "kolap" || voiceShortName?.includes("Sreymom")) {
    return characterId === "kolap" ? "Zephyr" : "Kore";
  }
  if (characterId === "ta_sok") return "Charon";
  if (characterId === "dara") return "Puck";
  return "Fenrir";
}

// Synthesize speech via Gemini 3.8 Neural TTS (returns complete 24kHz 16-bit mono WAV)
async function synthesizeWithGeminiTTS(
  text: string,
  characterId?: string,
  voiceShortName?: string,
  options?: {
    ttsTier?: "standard" | "flagship";
    actingStyle?: string;
    geminiVoiceName?: string;
  }
): Promise<{ buffer: Buffer; mimeType: "audio/wav"; modelUsed: string }> {
  const ttsAi = getGeminiBetaClient();
  if (!ttsAi) {
    throw new Error("Gemini API key is not configured for Gemini TTS");
  }

  const voiceName = mapToGeminiVoice(characterId, voiceShortName, options?.geminiVoiceName);
  const styleInstruction =
    options?.actingStyle?.trim() || "Natural, expressive Cambodian Khmer voice-over narration";
  const preferPro = options?.ttsTier === "flagship";

  const modelOrder = preferPro
    ? ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]
    : ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];

  const attempts: Array<{ model: string; withMetadata: boolean }> = [];
  for (const m of modelOrder) {
    attempts.push({ model: m, withMetadata: true });
    attempts.push({ model: m, withMetadata: false });
  }

  let lastErr: any = null;
  for (const attempt of attempts) {
    try {
      const partPayload: any = attempt.withMetadata
        ? { text, speechMetadata: { style: styleInstruction } }
        : { text };

      const response = await ttsAi.models.generateContent({
        model: attempt.model,
        contents: [{ role: "user", parts: [partPayload] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return {
          buffer: Buffer.from(base64Audio, "base64"),
          mimeType: "audio/wav",
          modelUsed: attempt.model
        };
      }
      lastErr = new Error(`Gemini TTS (${attempt.model}) returned no audio data`);
    } catch (err: any) {
      lastErr = err;
    }
  }

  throw lastErr || new Error("Gemini TTS failed");
}

// Single attempt with Edge TTS
async function tryEdgeTTSOnce(
  processedText: string,
  voiceShortName: string,
  rate: string,
  pitch: string
): Promise<Buffer> {
  const safeRate = /^[+-]?\d+%$/.test(String(rate || "").trim()) ? String(rate).trim() : "+0%";
  const safePitch = /^[+-]?\d+Hz$/i.test(String(pitch || "").trim()) ? String(pitch).trim() : "+0Hz";
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 30000 });
  try {
    await tts.setMetadata(voiceShortName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const safeText = escapeXml(processedText);

    const { audioStream } = tts.toStream(safeText, {
      rate: safeRate,
      pitch: safePitch
    });

    const mp3Buffer = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      audioStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      audioStream.on("end", () => resolve(Buffer.concat(chunks)));
      audioStream.on("error", (err: Error) => reject(err));
    });

    if (mp3Buffer.length === 0) {
      throw new Error("Edge TTS returned empty audio stream");
    }
    return mp3Buffer;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

// Bounded in-memory cache for synthesized audio to avoid redundant Edge TTS connections
const ttsAudioCache = new Map<string, { buffer: Buffer; mimeType: "audio/mpeg" | "audio/wav" }>();
const MAX_TTS_CACHE_ENTRIES = 100;

function storeTtsCache(
  cacheKey: string,
  result: { buffer: Buffer; mimeType: "audio/mpeg" | "audio/wav" }
) {
  if (ttsAudioCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey) ttsAudioCache.delete(oldestKey);
  }
  ttsAudioCache.set(cacheKey, result);
}

// Helper to synthesize speech buffer with 96kbps Edge TTS + Gemini 3.8 Neural TTS
async function synthesizeKhmerSpeech(
  text: string,
  voiceShortName: string = "km-KH-PisethNeural",
  rate: string = "+0%",
  pitch: string = "+0Hz",
  characterId?: string,
  options?: {
    voiceEngine?: "auto" | "edge" | "gemini_lite" | "gemini_pro";
    actingStyle?: string;
    geminiVoiceName?: string;
  }
): Promise<{ buffer: Buffer; mimeType: "audio/mpeg" | "audio/wav" }> {
  const processedText = humanizeKhmerTextForSpeech(text);
  const voiceEngine = options?.voiceEngine || "auto";
  const actingStyle = options?.actingStyle || "";
  const geminiVoiceName = options?.geminiVoiceName || "";
  const cacheKey = `${voiceEngine}|${geminiVoiceName}|${actingStyle}|${voiceShortName}|${rate}|${pitch}|${processedText}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  // Direct Gemini 3.8 Neural TTS path when user explicitly selects Gemini 3.8 Lite or Expressive Pro
  if (voiceEngine === "gemini_lite" || voiceEngine === "gemini_pro") {
    try {
      const geminiResult = await synthesizeWithGeminiTTS(processedText, characterId, voiceShortName, {
        ttsTier: voiceEngine === "gemini_pro" ? "flagship" : "standard",
        actingStyle: actingStyle || undefined,
        geminiVoiceName: geminiVoiceName || undefined
      });
      const cachedRes = { buffer: geminiResult.buffer, mimeType: geminiResult.mimeType };
      storeTtsCache(cacheKey, cachedRes);
      return cachedRes;
    } catch (gPrimaryErr: any) {
      console.warn("Primary Gemini 3.8 TTS failed, falling back to Edge TTS:", gPrimaryErr?.message || gPrimaryErr);
    }
  }

  let lastEdgeErr: any = null;

  const retryConfigs = [
    { voice: voiceShortName, rate, pitch },
    { voice: voiceShortName, rate: "+0%", pitch: "+0Hz" },
    { voice: voiceShortName, rate: "+0%", pitch: "+0Hz" }
  ];

  const synthesizeEdgeResilient = async (chunkText: string, cfgVoice: string, cfgRate: string, cfgPitch: string): Promise<Buffer> => {
    // Split very long unbroken strings to avoid Edge TTS stream turn.end timeouts
    if (chunkText.length <= 280) {
      return await tryEdgeTTSOnce(chunkText, cfgVoice, cfgRate, cfgPitch);
    }
    const parts = chunkText
      .split(/(?<=[។!?.\n])\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const mergedParts: string[] = [];
    let current = "";
    for (const part of parts) {
      if ((current + " " + part).length > 260 && current) {
        mergedParts.push(current);
        current = part;
      } else {
        current = current ? `${current} ${part}` : part;
      }
    }
    if (current) mergedParts.push(current);
    const safeChunks = mergedParts.length > 0 ? mergedParts : [chunkText];
    const buffers: Buffer[] = [];
    for (const c of safeChunks) {
      buffers.push(await tryEdgeTTSOnce(c, cfgVoice, cfgRate, cfgPitch));
    }
    return Buffer.concat(buffers);
  };

  for (let i = 0; i < retryConfigs.length; i++) {
    const cfg = retryConfigs[i];
    try {
      const mp3Buffer = await synthesizeEdgeResilient(processedText, cfg.voice, cfg.rate, cfg.pitch);
      const result = { buffer: mp3Buffer, mimeType: "audio/mpeg" as const };
      storeTtsCache(cacheKey, result);
      return result;
    } catch (err: any) {
      lastEdgeErr = err;
      if (i < retryConfigs.length - 1) {
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }

  let geminiErr: any = null;
  try {
    const gRes = await synthesizeWithGeminiTTS(processedText, characterId, voiceShortName, {
      ttsTier: "standard",
      actingStyle: actingStyle || undefined,
      geminiVoiceName: geminiVoiceName || undefined
    });
    const result = { buffer: gRes.buffer, mimeType: gRes.mimeType };
    storeTtsCache(cacheKey, result);
    return result;
  } catch (gErr: any) {
    geminiErr = gErr;
  }

  // Last-resort alternate Edge Khmer voice (e.g. SreymomNeural if PisethNeural dropped turn.end)
  const alternateVoice =
    voiceShortName === "km-KH-SreymomNeural" ? "km-KH-PisethNeural" : "km-KH-SreymomNeural";
  const alternatePitch =
    alternateVoice === "km-KH-SreymomNeural" && voiceShortName === "km-KH-PisethNeural"
      ? "-18Hz"
      : "+0Hz";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const mp3Buffer = await tryEdgeTTSOnce(
        processedText,
        alternateVoice,
        attempt === 0 ? rate || "+0%" : "+0%",
        attempt === 0 ? alternatePitch : "+0Hz"
      );
      const result = { buffer: mp3Buffer, mimeType: "audio/mpeg" as const };
      storeTtsCache(cacheKey, result);
      return result;
    } catch (altErr: any) {
      if (attempt === 1) {
        console.error("All TTS engines failed:", {
          edge: lastEdgeErr?.message,
          gemini: geminiErr?.message,
          altEdge: altErr?.message
        });
        throw new Error(
          `TTS failed (Edge: ${lastEdgeErr?.message || "unknown"}; Gemini: ${geminiErr?.message || "unknown"})`
        );
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  throw new Error("TTS failed unexpectedly");
}

// Lazy Gemini SDK clients (default v1 + v1beta for 3.8 TTS models)
let genAIClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!genAIClient && process.env.GEMINI_API_KEY) {
    genAIClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return genAIClient;
}

let genAIBetaClient: GoogleGenAI | null = null;
function getGeminiBetaClient(): GoogleGenAI | null {
  if (!genAIBetaClient && process.env.GEMINI_API_KEY) {
    genAIBetaClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return genAIBetaClient;
}

const geminiModelCooldownUntil = new Map<string, number>();

function isQuotaOrUnavailableError(err: any): boolean {
  const msg = String(err?.message || err || "");
  return (
    err?.status === 429 ||
    err?.status === 404 ||
    msg.includes("429") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.toLowerCase().includes("quota")
  );
}

function isTransientOverloadError(err: any): boolean {
  const msg = String(err?.message || err || "");
  const lower = msg.toLowerCase();
  return (
    err?.status === 503 ||
    err?.status === 502 ||
    err?.status === 504 ||
    msg.includes("503") ||
    msg.includes("502") ||
    msg.includes("504") ||
    msg.includes("UNAVAILABLE") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("timeout") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout")
  );
}

function getOrderedGeminiModels(
  preferLiteFirst: boolean = false,
  preferredModel?: string
): string[] {
  const now = Date.now();
  const baseOrder = preferLiteFirst
    ? ["gemini-3.5-flash-lite", "gemini-4-hydrogen"]
    : ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
  const candidates = preferredModel
    ? [preferredModel, ...baseOrder.filter((m) => m !== preferredModel)]
    : baseOrder;
  const ready = candidates.filter((m) => (geminiModelCooldownUntil.get(m) || 0) <= now);
  return ready.length > 0 ? ready : candidates;
}

function recordGeminiModelFailure(modelName: string, err: any, contextLabel: string) {
  if (isQuotaOrUnavailableError(err)) {
    geminiModelCooldownUntil.set(modelName, Date.now() + 30 * 60 * 1000);
    return;
  }
  if (isTransientOverloadError(err)) {
    geminiModelCooldownUntil.set(modelName, Date.now() + 20 * 1000);
    console.warn(`${contextLabel} (${modelName}) transient overload:`, err?.message || err);
    return;
  }
  console.warn(`${contextLabel} (${modelName}) fallback:`, err?.message || err);
}

const VALID_ENGINE_IDS = new Set([
  "auto",
  "seedance-2.5",
  "kling-4.0",
  "hailuo-2.3",
  "claude-haiku-5-5",
  "gemini-3.1-pro",
  "gemini-3.1-flash-image",
  "kling-v3-standard-image-to-video",
  "minimax-h3-max-image-to-video",
  "minimax-m3.1-flash",
  "claude-opus-5-5"
]);

function resolveRequestedEngine(requestedModel: string | undefined, taskKind: string): string {
  const cleaned = String(requestedModel || "auto").trim();
  if (cleaned && cleaned !== "auto" && VALID_ENGINE_IDS.has(cleaned)) {
    return cleaned;
  }
  switch (taskKind) {
    case "story":
    case "batch_story":
    case "agent_code":
      return "claude-opus-5-5";
    case "translate":
    case "humanize":
      return "claude-haiku-5-5";
    case "vision_rig":
    case "scene_direct":
      return "gemini-3.1-flash-image";
    case "video_plan":
      return "gemini-3.1-pro";
    case "director_storyboard":
      return "seedance-2.5";
    case "ajika_breakdown":
    case "auto_sync_dubbing":
      return "gemini-3.1-pro";
    case "hybrid_scene_replace":
      return "kling-4.0";
    case "image_to_video":
      return "kling-v3-standard-image-to-video";
    default:
      return "minimax-m3.1-flash";
  }
}

function getSpecialistSystemPrefix(resolvedEngine: string): string {
  switch (resolvedEngine) {
    case "seedance-2.5":
      return "[Engine Profile: ByteDance Seedance 2.5 / Jimeng AI — Long-form 30s to 3-minute cinema-grade video aesthetics, low AI-artifact visual-audio synthesis, Huace/Linmon drama continuity.]";
    case "kling-4.0":
      return "[Engine Profile: Kuaishou Kling 4.0 / Keling AI — Hyper-realistic live-action acting & facial expressions, high-speed motion stability, 4K & 21:9 anamorphic cinema framing, NadouPro hybrid scene/lighting/costume replacement.]";
    case "hailuo-2.3":
      return "[Engine Profile: MiniMax Hailuo 2.3 (海螺) — Subtle micro-facial emotional expressions, hyper-authentic human body choreography, and complex multi-joint movement sequences.]";
    case "claude-opus-5-5":
      return "[Engine Profile: Claude Opus 5.5 — Deep architectural precision, rich Khmer cinematic prose, and surgical TypeScript accuracy.]";
    case "claude-haiku-5-5":
      return "[Engine Profile: Claude Haiku 5.5 — Ultra-crisp, rapid localization, concise Khmer voice phrasing, and snappy responses.]";
    case "gemini-3.1-pro":
      return "[Engine Profile: Gemini 3.1 Pro — High-reasoning multimodal cinema director with strict historical/cultural continuity.]";
    case "gemini-3.1-flash-image":
      return "[Engine Profile: Gemini 3.1 Flash Image — Precision visual spatial rigging, facial expression placement, and lighting design.]";
    case "kling-v3-standard-image-to-video":
      return "[Engine Profile: Kling v3 Standard I2V — Dynamic camera physics, realistic human locomotion, sword/action choreography.]";
    case "minimax-h3-max-image-to-video":
      return "[Engine Profile: MiniMax H3 Max I2V — Expressive facial acting, dramatic tracking shots, and fluid cinema pacing.]";
    case "minimax-m3.1-flash":
      return "[Engine Profile: MiniMax M3.1 Flash — High-throughput multi-agent orchestration and structured story segmentation.]";
    default:
      return "[Engine Profile: Auto Smart AI]";
  }
}

async function runSmartAiInference(opts: {
  requestedModel?: string;
  taskKind: string;
  systemInstruction?: string;
  contents: any;
  responseMimeType?: string;
  responseSchema?: any;
  preferLiteFirst?: boolean;
  timeoutMs?: number;
  contextLabel?: string;
}): Promise<{
  text: string;
  requestedEngine: string;
  resolvedEngine: string;
  liveBackendModel: string;
  providerMode: string;
  latencyMs: number;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is not configured on the server");
  }

  const startedAt = Date.now();
  const requestedEngine = VALID_ENGINE_IDS.has(String(opts.requestedModel || "auto"))
    ? String(opts.requestedModel || "auto")
    : "auto";
  const resolvedEngine = resolveRequestedEngine(requestedEngine, opts.taskKind);
  const engineDirective = getSpecialistSystemPrefix(resolvedEngine);
  const fullSystemInstruction = opts.systemInstruction
    ? `${engineDirective}\n${opts.systemInstruction}`
    : engineDirective;

  // Optional native Anthropic dispatch when ANTHROPIC_API_KEY is explicitly configured and text-only
  if (
    process.env.ANTHROPIC_API_KEY &&
    (resolvedEngine === "claude-haiku-5-5" || resolvedEngine === "claude-opus-5-5") &&
    typeof opts.contents === "string"
  ) {
    try {
      const anthropicCtrl = new AbortController();
      const t = setTimeout(() => anthropicCtrl.abort(), opts.timeoutMs || 28000);
      const modelId =
        resolvedEngine === "claude-opus-5-5" ? "claude-opus-4-20250514" : "claude-haiku-4-5-20251001";
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: anthropicCtrl.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 4096,
          system: fullSystemInstruction,
          messages: [{ role: "user", content: opts.contents }]
        })
      });
      clearTimeout(t);
      if (resp.ok) {
        const data = (await resp.json()) as { content?: Array<{ text?: string }> };
        const text = data.content?.map((c) => c.text || "").join("") || "";
        if (text.trim()) {
          return {
            text: text.trim(),
            requestedEngine,
            resolvedEngine,
            liveBackendModel: `anthropic:${modelId}`,
            providerMode: "native_anthropic",
            latencyMs: Date.now() - startedAt
          };
        }
      }
    } catch {
      // gracefully continue to next provider / Gemini inference cascade
    }
  }

  // Optional native MiniMax dispatch when MINIMAX_API_KEY is configured and text-only
  if (
    process.env.MINIMAX_API_KEY &&
    (resolvedEngine === "minimax-m3.1-flash" ||
      resolvedEngine === "minimax-h3-max-image-to-video" ||
      resolvedEngine === "hailuo-2.3") &&
    typeof opts.contents === "string"
  ) {
    try {
      const mmCtrl = new AbortController();
      const t = setTimeout(() => mmCtrl.abort(), opts.timeoutMs || 28000);
      const resp = await fetch("https://api.minimax.io/v1/text/chatcompletion_v2", {
        method: "POST",
        signal: mmCtrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.MINIMAX_API_KEY}`
        },
        body: JSON.stringify({
          model: "MiniMax-Text-01",
          messages: [
            { role: "system", content: fullSystemInstruction },
            { role: "user", content: opts.contents }
          ],
          temperature: 0.4
        })
      });
      clearTimeout(t);
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content || "";
        if (text.trim()) {
          return {
            text: text.trim(),
            requestedEngine,
            resolvedEngine,
            liveBackendModel: "minimax:MiniMax-Text-01",
            providerMode: "native_minimax",
            latencyMs: Date.now() - startedAt
          };
        }
      }
    } catch {
      // gracefully continue to Gemini inference cascade
    }
  }

  // Optional native Kling API dispatch when KLING_API_KEY is configured and text-only
  if (
    process.env.KLING_API_KEY &&
    (resolvedEngine === "kling-4.0" || resolvedEngine === "kling-v3-standard-image-to-video") &&
    typeof opts.contents === "string"
  ) {
    try {
      const klingCtrl = new AbortController();
      const t = setTimeout(() => klingCtrl.abort(), opts.timeoutMs || 28000);
      const klingEndpoint =
        process.env.KLING_API_BASE_URL?.replace(/\/$/, "") ||
        "https://api.klingai.com/v1/chat/completions";
      const resp = await fetch(klingEndpoint, {
        method: "POST",
        signal: klingCtrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.KLING_API_KEY}`
        },
        body: JSON.stringify({
          model: resolvedEngine === "kling-4.0" ? "kling-v2-master" : "kling-v1-6",
          messages: [
            { role: "system", content: fullSystemInstruction },
            { role: "user", content: opts.contents }
          ]
        })
      });
      clearTimeout(t);
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content || "";
        if (text.trim()) {
          return {
            text: text.trim(),
            requestedEngine,
            resolvedEngine,
            liveBackendModel: `kling:${resolvedEngine}`,
            providerMode: "native_kling",
            latencyMs: Date.now() - startedAt
          };
        }
      }
    } catch {
      // gracefully continue to Gemini inference cascade
    }
  }

  // Optional native Seedance / ByteDance Ark dispatch when SEEDANCE_API_KEY is configured and text-only
  if (
    process.env.SEEDANCE_API_KEY &&
    resolvedEngine === "seedance-2.5" &&
    typeof opts.contents === "string"
  ) {
    try {
      const sdCtrl = new AbortController();
      const t = setTimeout(() => sdCtrl.abort(), opts.timeoutMs || 28000);
      const sdEndpoint =
        process.env.SEEDANCE_API_BASE_URL?.replace(/\/$/, "") ||
        "https://ark.cn-beijing.volces.com/api/v3/chat/completions";
      const resp = await fetch(sdEndpoint, {
        method: "POST",
        signal: sdCtrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.SEEDANCE_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.SEEDANCE_MODEL_ID || "doubao-seed-1-6-250615",
          messages: [
            { role: "system", content: fullSystemInstruction },
            { role: "user", content: opts.contents }
          ]
        })
      });
      clearTimeout(t);
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content || "";
        if (text.trim()) {
          return {
            text: text.trim(),
            requestedEngine,
            resolvedEngine,
            liveBackendModel: "bytedance:seedance-2.5",
            providerMode: "native_seedance",
            latencyMs: Date.now() - startedAt
          };
        }
      }
    } catch {
      // gracefully continue to Gemini inference cascade
    }
  }

  // Select appropriate thinking depth: use HIGH for creative screenwriting, directing & planning tasks
  const deepReasoningTasks = new Set([
    "story",
    "batch_story",
    "ajika_breakdown",
    "director_storyboard",
    "video_plan",
    "agent_code",
    "hybrid_scene_replace"
  ]);
  const modelsToTry = getOrderedGeminiModels(!!opts.preferLiteFirst);
  let lastErr: any = null;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
    const modelName = modelsToTry[mIdx];
    const hasBackup = mIdx < modelsToTry.length - 1;
    const effectiveTimeoutMs = hasBackup
      ? Math.min(opts.timeoutMs || 28000, 14000)
      : opts.timeoutMs || 32000;
    const maxAttempts = 2;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let timerId: ReturnType<typeof setTimeout> | undefined;
      try {
        const useHighThinking = deepReasoningTasks.has(opts.taskKind);
        const config: any = {
          systemInstruction: fullSystemInstruction,
          thinkingConfig: {
            thinkingLevel:
              modelName === "gemini-4-hydrogen"
                ? useHighThinking
                  ? ThinkingLevel.XHIGH
                  : ThinkingLevel.LOW
                : useHighThinking
                  ? ThinkingLevel.HIGH
                  : ThinkingLevel.MEDIUM
          }
        };
        if (opts.responseMimeType) config.responseMimeType = opts.responseMimeType;
        if (opts.responseSchema) config.responseSchema = opts.responseSchema;

        const resp = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents: opts.contents,
            config
          }),
          new Promise<never>((_, reject) => {
            timerId = setTimeout(
              () => reject(new Error(`Timeout on ${modelName}`)),
              effectiveTimeoutMs
            );
          })
        ]);

        if (resp.text && resp.text.trim()) {
          return {
            text: resp.text.trim(),
            requestedEngine,
            resolvedEngine,
            liveBackendModel: modelName,
            providerMode: "gemini_live_cascade",
            latencyMs: Date.now() - startedAt
          };
        }
        lastErr = new Error(`Empty response from ${modelName}`);
        break;
      } catch (err: any) {
        lastErr = err;
        const errMsgLower = String(err?.message || err || "").toLowerCase();
        const isImmediateTransient =
          isTransientOverloadError(err) && !errMsgLower.includes("timeout");
        if (attempt === 0 && isImmediateTransient) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        recordGeminiModelFailure(modelName, err, opts.contextLabel || opts.taskKind);
        break;
      } finally {
        if (timerId) clearTimeout(timerId);
      }
    }
  }

  throw lastErr || new Error("All AI models were temporarily unavailable");
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "50mb" }));

  // API Endpoints
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      voices: CHARACTERS.length,
      hasGemini: !!process.env.GEMINI_API_KEY
    });
  });

  app.get("/api/characters", (_req: Request, res: Response) => {
    res.json(CHARACTERS);
  });

  // Single TTS synthesis endpoint
  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      const {
        text,
        characterId,
        voiceShortName,
        rate,
        pitch,
        voiceEngine,
        actingStyle,
        geminiVoiceName
      } = req.body;
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required for voice generation" });
        return;
      }

      let chosenVoice = voiceShortName;
      let chosenRate = rate;
      let chosenPitch = pitch;

      if (characterId) {
        const found = CHARACTERS.find((c) => c.id === characterId);
        if (found) {
          chosenVoice = chosenVoice || found.voiceShortName;
          chosenRate = chosenRate || found.defaultRate;
          chosenPitch = chosenPitch || found.defaultPitch;
        }
      }

      chosenVoice = chosenVoice || "km-KH-PisethNeural";
      chosenRate = chosenRate || "+0%";
      chosenPitch = chosenPitch || "+0Hz";

      const safeEngine =
        voiceEngine === "gemini_lite" || voiceEngine === "gemini_pro" || voiceEngine === "edge"
          ? voiceEngine
          : "auto";

      const { buffer: audioBuffer, mimeType } = await synthesizeKhmerSpeech(
        text.trim(),
        chosenVoice,
        chosenRate,
        chosenPitch,
        characterId,
        {
          voiceEngine: safeEngine,
          actingStyle: typeof actingStyle === "string" ? actingStyle : undefined,
          geminiVoiceName: typeof geminiVoiceName === "string" ? geminiVoiceName : undefined
        }
      );

      res.setHeader("Content-Type", mimeType);
      res.setHeader("Content-Length", audioBuffer.length);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(audioBuffer);
    } catch (err: any) {
      console.error("TTS Synthesis Error:", err);
      res.status(500).json({
        error: "Voice synthesis failed",
        message: err?.message || String(err)
      });
    }
  });

  // Dual-Speaker Podcast / Expressive Dialogue Synthesis via gemini-3.8-flash-tts
  app.post("/api/tts/dual-speaker", async (req: Request, res: Response) => {
    try {
      const { turns, speakerA, speakerB } = req.body || {};
      if (!Array.isArray(turns) || turns.length === 0) {
        res.status(400).json({ error: "Dialogue turns array is required" });
        return;
      }
      const ttsAi = getGeminiBetaClient();
      if (!ttsAi) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const nameA = String(speakerA?.name || "SpeakerA").trim() || "SpeakerA";
      const voiceA = String(speakerA?.voiceName || "Puck").trim() || "Puck";
      const nameB = String(speakerB?.name || "SpeakerB").trim() || "SpeakerB";
      const voiceB = String(speakerB?.voiceName || "Kore").trim() || "Kore";

      const parts = turns.slice(0, 14).map((t: any) => ({
        text: `${String(t.speaker || nameA)}: ${String(t.text || "").trim()}`,
        speechMetadata: {
          speaker: String(t.speaker || nameA) === nameB ? nameB : nameA,
          style: String(t.style || "Natural conversational cinema dialogue")
        }
      }));

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-tts",
        contents: [{ role: "user", parts: parts as any }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: nameA,
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } }
                },
                {
                  speaker: nameB,
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } }
                }
              ]
            }
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error("Dual-speaker TTS returned no audio data");
      }
      const wavBuffer = Buffer.from(base64Audio, "base64");
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Content-Length", wavBuffer.length);
      res.send(wavBuffer);
    } catch (err: any) {
      console.error("Dual-Speaker TTS Error:", err);
      res.status(502).json({
        error: "Dual-speaker synthesis failed",
        message: err?.message || String(err)
      });
    }
  });

  // Combine multiple story dialogue clips into a single continuous audio track
  app.post("/api/tts/combine", async (req: Request, res: Response) => {
    try {
      const { scenes, voiceEngine } = req.body;
      if (!Array.isArray(scenes) || scenes.length === 0) {
        res.status(400).json({ error: "Scenes array is required" });
        return;
      }

      const validScenes = scenes.filter((s) => s && typeof s.text === "string" && s.text.trim());
      if (validScenes.length === 0) {
        res.status(400).json({ error: "No valid text content found in scenes" });
        return;
      }

      const safeEngine =
        voiceEngine === "gemini_lite" || voiceEngine === "gemini_pro" || voiceEngine === "edge"
          ? voiceEngine
          : "auto";

      const results: Array<{ buffer: Buffer; mimeType: "audio/mpeg" | "audio/wav" }> = [];
      for (const scene of validScenes) {
        const charConfig = CHARACTERS.find((c) => c.id === scene.characterId) || CHARACTERS[0];
        const voice = scene.voiceShortName || charConfig.voiceShortName;
        const rate = scene.rate || charConfig.defaultRate;
        const pitch = scene.pitch || charConfig.defaultPitch;

        const result = await synthesizeKhmerSpeech(
          scene.text.trim(),
          voice,
          rate,
          pitch,
          scene.characterId || charConfig.id,
          {
            voiceEngine: safeEngine,
            actingStyle: typeof scene.emotion === "string" && scene.emotion ? `Expressive Khmer acting (${scene.emotion})` : undefined
          }
        );
        results.push(result);
      }

      const allWav = results.every((r) => r.mimeType === "audio/wav");
      const allMp3 = results.every((r) => r.mimeType === "audio/mpeg");

      let combinedBuffer: Buffer;
      let outputMime: "audio/mpeg" | "audio/wav" = "audio/mpeg";
      let ext = "mp3";

      if (allMp3) {
        combinedBuffer = Buffer.concat(results.map((r) => r.buffer));
      } else if (allWav) {
        combinedBuffer = concatWavBuffers(results.map((r) => r.buffer));
        outputMime = "audio/wav";
        ext = "wav";
      } else {
        // Mixed formats (e.g. partial fallback): re-synthesize non-WAV clips via Gemini TTS for seamless WAV merge
        const wavBuffers: Buffer[] = [];
        for (let i = 0; i < results.length; i++) {
          if (results[i].mimeType === "audio/wav") {
            wavBuffers.push(results[i].buffer);
          } else {
            const sc = validScenes[i];
            const charConfig = CHARACTERS.find((c) => c.id === sc.characterId) || CHARACTERS[0];
            const wav = await synthesizeWithGeminiTTS(
              humanizeKhmerTextForSpeech(sc.text.trim()),
              sc.characterId || charConfig.id,
              sc.voiceShortName || charConfig.voiceShortName
            );
            wavBuffers.push(wav.buffer);
          }
        }
        combinedBuffer = concatWavBuffers(wavBuffers);
        outputMime = "audio/wav";
        ext = "wav";
      }

      res.setHeader("Content-Type", outputMime);
      res.setHeader("Content-Disposition", `attachment; filename="khmer_story_voiceover.${ext}"`);
      res.setHeader("Content-Length", combinedBuffer.length);
      res.send(combinedBuffer);
    } catch (err: any) {
      console.error("Combine Audio Error:", err);
      res.status(500).json({
        error: "Combining audio failed",
        message: err?.message || String(err)
      });
    }
  });

  // AI Storyline & Multi-Character Script Generator
  app.post("/api/ai/generate-story", async (req: Request, res: Response) => {
    const { prompt, genre, characterCount, tone } = req.body || {};
    const selectedModel = req.body?.selectedModel || "auto";

    const parseJsonSafe = (rawText: string) => {
      const stripped = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      try {
        return JSON.parse(stripped);
      } catch {
        const match = stripped.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("AI response did not contain valid JSON");
        return JSON.parse(match[0]);
      }
    };

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const systemInstruction = `You are an award-winning Cambodian film screenwriter and drama director (អ្នកនិពន្ធ និងដឹកនាំរឿងភាពយន្តខ្មែរជំនាញ).
Write compelling, emotionally authentic, logically structured screenplays in natural, vivid Khmer script (អក្សរខ្មែរ).
STRICT QUALITY RULES:
1. Build a REAL 3-act narrative arc across 6 to 8 scenes:
   - Scenes 1–2 (Setup & Atmosphere): Ground characters in a real place, time, and immediate goal or tension matching the prompt's setting (modern Phnom Penh, historical Angkor, futuristic, mystery, etc.).
   - Scenes 3–5 (Conflict & Turning Point): Escalate a genuine dramatic obstacle, misunderstanding, moral dilemma, or discovery. Do NOT insert random off-topic jokes, noodle/food banter, or childish filler in serious/romantic/mystery stories.
   - Scenes 6–8 (Climax & Emotional Resolution): Characters confront the core conflict directly and reach an earned, resonant resolution.
2. Cast ONLY characters who authentically fit the story's era and tone (e.g., do NOT force elderly village sage "ta_sok" into a modern startup/urban romance unless an elder belongs in the plot).
   Available Character IDs:
   - "sreymom": female lead (expressive, poised)
   - "piseth": male lead (grounded, confident)
   - "kolap": young woman / supporting female
   - "dara": young man / supporting male
   - "ta_sok": elder / mentor (ONLY use when an elder character truly fits)
   - "narrator": cinematic narrator (use sparingly for evocative scene framing)
3. Every scene's "text" MUST contain 2 to 4 natural, meaningful sentences in spoken/literary Khmer that reveal character emotion and advance the plot. Zero emojis, zero speaker name prefixes inside "text".
4. Output strictly valid JSON matching this schema:
{
  "title": "Evocative Khmer film title",
  "synopsis": "Concise 2-sentence Khmer logline summarizing conflict and stakes",
  "scenes": [
    {
      "id": "scene-1",
      "characterId": "narrator" | "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok",
      "emotion": "Specific Khmer emotion e.g. តានតឹង, កក់ក្តៅ, អាថ៌កំបាំង, កម្សត់, ម៉ឺងម៉ាត់, សង្ឃឹម",
      "text": "2 to 4 rich, natural Khmer dialogue or narration sentences without emojis or speaker prefixes"
    }
  ]
}`;

      const activeCharCount = Math.max(2, Math.min(5, Number(characterCount) || 3));
      const userPrompt = `Write a cohesive, dramatic ${genre || "drama"} screenplay about:
"${prompt || "ដំណើរជីវិត និងការសម្រេចចិត្តដ៏សំខាន់"}"
Tone: ${tone || "cinematic"}
Preferred cast size: up to ${activeCharCount} well-motivated characters (only include characters essential to the plot) across 6 to 8 sequential scenes.`;

      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "story",
        systemInstruction,
        contents: userPrompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        timeoutMs: 32000,
        contextLabel: "AI Generate Story"
      });

      const parsed = parseJsonSafe(aiResult.text);
      if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        throw new Error("AI generated an empty script");
      }
      res.json({
        ...parsed,
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("AI Generate Story error:", err?.message || err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Story generation failed",
        message: isQuotaOrUnavailableError(err)
          ? "កូតា AI បណ្ដោះអាសន្នពេញ សូមរង់ចាំបន្តិច ឬពិនិត្យម៉ូដែល AI"
          : `មិនអាចបង្កើតស្គ្រីបសាច់រឿងបានទេ៖ ${err?.message || "AI service error"}`
      });
    }
  });

  // AI Audio/Video Speech-to-Text Transcription (gemini-3.5-transcribe on v1beta + 3.5-flash-lite fallback)
  app.post("/api/ai/transcribe-audio", async (req: Request, res: Response) => {
    const { audioBase64, mimeType = "audio/mp3", languageHint = "auto" } = req.body || {};
    if (!audioBase64 || typeof audioBase64 !== "string") {
      res.status(400).json({ error: "audioBase64 is required" });
      return;
    }

    const cleanedBase64 = audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
    if (!cleanedBase64 || cleanedBase64.length > 26 * 1024 * 1024) {
      res.status(400).json({
        error: "Audio payload empty or exceeds ~18MB limit",
        message: "ឯកសារសំឡេងធំពេក ឬទទេ (អនុញ្ញាតអតិបរមាប្រហែល 18MB)"
      });
      return;
    }

    const safeMime =
      typeof mimeType === "string" && /^(audio|video)\/[a-z0-9.+-]+$/i.test(mimeType.split(";")[0].trim())
        ? mimeType.split(";")[0].trim().toLowerCase()
        : "audio/mp3";

    const betaAi = getGeminiBetaClient();
    const stdAi = getGeminiClient();
    if (!betaAi && !stdAi) {
      res.status(503).json({
        error: "Gemini API key not configured",
        message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
      });
      return;
    }

    const startedAt = Date.now();
    const promptText =
      languageHint && languageHint !== "auto"
        ? `Transcribe all spoken dialogue accurately in its original language (${languageHint}). Preserve natural punctuation, separate turns onto new lines, and label distinct speakers briefly like [Narrator] or [Speaker 1] if clear. Return plain transcript text only.`
        : `Transcribe all spoken dialogue accurately in its original language. Preserve natural punctuation, separate turns onto new lines, and label distinct speakers briefly like [Narrator] or [Speaker 1] if clear. Return plain transcript text only.`;

    const audioPart = {
      inlineData: {
        mimeType: safeMime,
        data: cleanedBase64
      }
    };

    let lastErr: any = null;
    if (betaAi) {
      try {
        const response = await betaAi.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: { parts: [audioPart, { text: promptText }] }
        });
        const transcript = String(response.text || "").trim();
        if (transcript) {
          res.json({
            transcript,
            lines: transcript.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
            modelUsed: "gemini-3.5-transcribe",
            latencyMs: Date.now() - startedAt
          });
          return;
        }
      } catch (err: any) {
        lastErr = err;
        console.warn("gemini-3.5-transcribe fallback:", err?.message || err);
      }
    }

    if (stdAi) {
      try {
        const fallbackResp = await stdAi.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: { parts: [audioPart, { text: promptText }] }
        });
        const transcript = String(fallbackResp.text || "").trim();
        if (transcript) {
          res.json({
            transcript,
            lines: transcript.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
            modelUsed: "gemini-3.5-flash-lite",
            latencyMs: Date.now() - startedAt
          });
          return;
        }
      } catch (err: any) {
        lastErr = err;
      }
    }

    const status = isQuotaOrUnavailableError(lastErr) ? 429 : 502;
    res.status(status).json({
      error: "Audio transcription failed",
      message: `មិនអាចដកស្រង់អត្ថបទពីសំឡេងបានទេ៖ ${lastErr?.message || "Transcription unavailable"}`
    });
  });

  // CapCut Studio-Style AI Auto Translate to Khmer Story Dialogue
  app.post("/api/ai/auto-translate", async (req: Request, res: Response) => {
    const { sourceText, targetStyle } = req.body || {};
    if (!sourceText || typeof sourceText !== "string" || !sourceText.trim()) {
      res.status(400).json({ error: "sourceText is required" });
      return;
    }

    const selectedModel = req.body?.selectedModel || "auto";

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const systemInstruction = `You are a professional audiovisual translator specializing in natural spoken Khmer film dubbing (ភាសាខ្មែរ).
Translate the input text (from English, Chinese, Thai, Vietnamese, etc.) into natural, idiomatic, emotionally faithful Khmer dialogue and voiceover lines.
Segment distinct speakers into appropriate character scenes:
- "sreymom": female lines
- "piseth": male lines
- "kolap": young woman/girl lines
- "dara": young man/boy lines
- "ta_sok": elder male lines
- "narrator": narration or scene description lines

Return strictly valid JSON:
{
  "originalText": "source input",
  "translatedKhmerSummary": "Brief overview in Khmer",
  "scenes": [
    {
      "id": "trans-1",
      "characterId": "narrator" | "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok",
      "emotion": "Emotion label in Khmer",
      "text": "Clean natural Khmer speech text without emojis or name labels"
    }
  ]
}`;

      const prompt = `Auto-translate and adapt this text into natural Khmer studio voiceover script (${targetStyle || "cinematic"}):
"""
${sourceText}
"""`;

      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "translate",
        systemInstruction,
        contents: prompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        contextLabel: "AI Auto Translate"
      });

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
      res.json({
        ...parsed,
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("AI Auto Translate error:", err?.message || err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Auto translate failed",
        message: `មិនអាចបកប្រែអត្ថបទដោយ AI បានទេ៖ ${err?.message || "AI service error"}`
      });
    }
  });

  // Batch Import Entire Story with AI Auto-Translation and Character Casting
  app.post("/api/ai/batch-import-story", async (req: Request, res: Response) => {
    const { fullText, targetStyle } = req.body || {};
    if (!fullText || typeof fullText !== "string" || !fullText.trim()) {
      res.status(400).json({ error: "Story text is required" });
      return;
    }

    const selectedModel = req.body?.selectedModel || "auto";

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const systemInstruction = `You are an elite Cambodian cinematic screenwriter and localization director (អ្នកនិពន្ធ និងអ្នកដឹកនាំការបញ្ចូលសំឡេងភាពយន្តខ្មែរ).
Parse the ENTIRE input story, script, novel chapter, or subtitle file into sequential movie scenes in natural Khmer spoken script (ភាសាខ្មែរនិយាយបញ្ចូលសំឡេង).
Rules:
1. Break the story chronologically into clean dialogue and narration scenes (8 to 25 scenes for a full segment), preserving all plot beats faithfully.
2. Cast each scene to the best fitting voice actor:
   - "sreymom": Female lead, princess, heroine, mother, gentle woman
   - "piseth": Male lead, hero, warrior, brave youth, prince
   - "kolap": Cheerful young girl, sister, lively female
   - "dara": Energetic young boy, brother, lively youth
   - "ta_sok": Wise grandfather, monk, elder, hermit
   - "narrator": Cinematic story narrator for background, scene setting, or descriptions
3. If the input is in a foreign language, translate and adapt every line into natural, expressive, idiomatic Khmer dubbing dialogue.
4. Inject natural speech pauses (commas, periods) so the voice synthesizer breathes naturally.
5. Strict JSON output:
{
  "title": "Story Title in Khmer",
  "synopsis": "Short summary in Khmer",
  "scenes": [
    {
      "id": "batch-1",
      "characterId": "narrator" | "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok",
      "emotion": "Emotion in Khmer e.g. រំភើប, កម្សត់, ម៉ឺងម៉ាត់, ក្លាហាន, អាថ៌កំបាំង",
      "text": "Clean Khmer spoken text without speaker name prefixes or emojis"
    }
  ]
}`;

      const prompt = `Batch import, segment, and translate this entire story into cinematic Khmer voiceover scenes (${targetStyle || "cinematic"}):
"""
${fullText.slice(0, 15000)}
"""`;

      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "batch_story",
        systemInstruction,
        contents: prompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        contextLabel: "Batch Import Story"
      });

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
      res.json({
        ...parsed,
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("Batch Import Story error:", err?.message || err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Batch story import failed",
        message: `មិនអាចបំបែកសាច់រឿងដោយ AI បានទេ៖ ${err?.message || "AI service error"}`
      });
    }
  });

  // AI Voice-Acting Humanizer (Transform dialogue into authentic human movie dubbing script)
  app.post("/api/ai/humanize-script", async (req: Request, res: Response) => {
    const { text, characterId, emotion, style } = req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Text is required" });
      return;
    }

    const charConfig = CHARACTERS.find((c) => c.id === characterId) || CHARACTERS[0];
    const selectedModel = req.body?.selectedModel || "auto";

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const prompt = `You are a master Cambodian film voice-over director (អ្នកដឹកនាំការបញ្ចូលសំឡេងភាពយន្តខ្មែរជើងចាស់).
Transform this dialogue line into realistic, expressive, authentic spoken Khmer movie dubbing (ភាសានិយាយបញ្ចូលសំឡេងភាពយន្តពិតៗដូចមនុស្សពិត).

Character: ${charConfig.khmerName} (${charConfig.role})
Emotion: ${emotion || "ធម្មជាតិ"}
Style: ${style || "បញ្ចូលសំឡេងភាពយន្ត (Movie Dubbing)"}
Original Text: "${text.trim()}"

Rules:
1. Make it sound like a real Cambodian actor speaking naturally in a movie or high-end voice-over production.
2. Use natural spoken Khmer phrasing and authentic dialogue particles where fitting.
3. Insert natural breathing and pacing pauses using commas (,) and Cambodian full stops (។) cleanly.
4. Keep the original intent and core message intact.
5. Return strictly a JSON object with:
{
  "humanizedText": "polished spoken dialogue in Khmer with natural breathing pauses",
  "actingDirection": "short advice in Khmer on tone and breathing",
  "suggestedRate": "-2% or -4% or +2%",
  "suggestedPitch": "-3Hz or +0Hz or +6Hz"
}`;

      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "humanize",
        contents: prompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        contextLabel: "AI Humanize Script"
      });

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
      res.json({
        ...parsed,
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("AI Humanize Script error:", err?.message || err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Script humanization failed",
        message: `មិនអាចកែសម្រួលឃ្លាសន្ទនាបានទេ៖ ${err?.message || "AI service error"}`
      });
    }
  });

  // AI Character Scene Video Choreography, Character Identity Lock & Period Authenticity Director
  app.post("/api/ai/direct-scene-video", async (req: Request, res: Response) => {
    try {
      const {
        text,
        characterId,
        emotion,
        fluxStyle,
        eraRealm,
        characterIdentity,
        storyTitle,
        storySynopsis
      } = req.body;
      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Scene text is required for video generation" });
        return;
      }

      const charConfig = CHARACTERS.find((c) => c.id === characterId) || CHARACTERS[0];
      const ai = getGeminiClient();

      if (!ai) {
        res.status(503).json({
          error: "Gemini API key is not configured",
          message: "GEMINI_API_KEY is missing on server"
        });
        return;
      }

      const styleDescriptions: Record<string, string> = {
        flux_infinity: "Flux Infinity High-Cinema with volumetric rim lighting, atmospheric depth, and authentic period detail",
        alen_holo: "Alen Future Cosmic Hologram with floating orbital runes, bioluminescent cyan aurora, and cosmic fog",
        angkor_gold: "Sacred Celestial Golden Majesty with 24K golden warm sunbeams and temple splendor",
        cyber_neon: "High-Contrast Dramatic Neon & Shadow with crisp electric edge lighting"
      };

      const eraHint =
        eraRealm && eraRealm !== "auto"
          ? `EXPLICIT ERA/REALM LOCK: "${eraRealm}" (you MUST set eraRealm to "${eraRealm}" and make all descriptions 100% faithful to it)`
          : `AUTO-DETECT ERA/REALM accurately from the story title/context/dialogue: use "modern_urban" for contemporary city, office, romance, drama, or action stories; "nightclub_edm" for club/music/party; "ancient_khmer" ONLY for historical Angkor/ancient legends; "celestial_heaven" for Xianxia/heaven; "chinese_palace" for ancient Chinese palace; "alen_future" for sci-fi.`;

      const identityHint = characterIdentity
        ? `LOCKED CHARACTER IDENTITY:
- Face Lock ID: ${characterIdentity.faceLockCode || charConfig.id}
- Facial Features: ${characterIdentity.facialTraits || charConfig.description}`
        : `Character: ${charConfig.khmerName} (${charConfig.name} — ${charConfig.role})`;

      const prompt = `You are an elite Film AI Director for J.K StudioAi.
Direct a grounded cinematic shot matching the exact story era and emotion.

Story Title: "${storyTitle || "សាច់រឿងភាពយន្ត"}"
Story Synopsis: "${storySynopsis || ""}"
Character: ${charConfig.khmerName} (${charConfig.name} — ${charConfig.role}, ${characterId === "sreymom" || characterId === "kolap" ? "Female" : "Male"})
${identityHint}
Emotion: ${emotion || "ស្ងប់ស្ងាត់"}
Visual Style: ${styleDescriptions[fluxStyle || "flux_infinity"] || styleDescriptions.flux_infinity}
${eraHint}
Khmer Dialogue: "${text.trim()}"

Return strictly a valid JSON object matching this exact schema:
{
  "eraRealm": "ancient_khmer" | "celestial_heaven" | "chinese_palace" | "alen_future" | "nightclub_edm" | "modern_urban",
  "countryCulture": "Exact country & era or modern setting in Khmer/English",
  "religionOrMythology": "Cultural or contemporary atmosphere in Khmer",
  "actingGesture": "sampeah_bow" | "martial_sword" | "hand_to_heart" | "jade_fan_poise" | "celestial_blessing" | "imperial_command",
  "facialExpression": "serene_noble" | "fierce_heroic" | "sorrowful_tender" | "wise_mystical" | "radiant_joy",
  "authenticProp": "none",
  "cameraMotion": "dolly_in" | "orbit_pan" | "drift_up" | "pulse_zoom",
  "lightingMood": "bioluminescent_cyan" | "angkor_gold" | "plasma_violet" | "solar_flare",
  "particleStyle": "cosmic_spores" | "gold_embers" | "quantum_grid" | "aurora_waves",
  "motionIntensity": 0.65,
  "auraColor": "#FACC15",
  "costumeNoteKhmer": "Short Khmer description (under 16 words) of authentic wardrobe matching the era",
  "architectureNoteKhmer": "Short Khmer description (under 16 words) of the set architecture and lighting",
  "directorNoteKhmer": "Short vivid Khmer directing note describing framing and mood",
  "transitionStyle": "dust_dissolve" | "light_sweep" | "cross_fade" | "golden_petal",
  "shotFraming": "medium_closeup" | "wide_palace" | "hero_low_angle" | "dramatic_over_shoulder",
  "subtitleHighlightWord": "One key emotional Khmer word/phrase from the dialogue",
  "fluxPrompt": "Concise English cinema shot description"
}`;

      const selectedModel = req.body?.selectedModel || "auto";
      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "scene_direct",
        contents: prompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        timeoutMs: 25000,
        contextLabel: "Video Choreography"
      });

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
      res.json({
        ...parsed,
        authenticProp: "none",
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("AI Direct Scene Video Error:", err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Scene video choreography failed",
        message: err?.message || String(err)
      });
    }
  });

  // AI Video Prompt Enhancer (expands short ideas into multi-shot visual direction + Khmer voiceover)
  app.post("/api/ai/enhance-video-prompt", async (req: Request, res: Response) => {
    try {
      const { prompt, cinemaFormat = "widescreen_169", selectedModel = "auto" } = req.body || {};
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Prompt text is required" });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const enhanceInstruction = `You are a Senior Commercial Video Director & Cinematographer.
Expand the user's video idea into:
1. "enhancedPrompt": A vivid, production-ready English visual prompt describing subject, materials/details, camera motion, lighting, framing (${cinemaFormat}), and pacing (3-5 concise sentences). Preserve every exact specification, code, price, or detail from the user's input.
2. "suggestedVoiceoverKhmer": A natural, persuasive 2-sentence Khmer voiceover script matching the visual prompt (zero emojis).
3. "suggestedTitleKhmer": Short Khmer video title.
Return strictly valid JSON:
{
  "enhancedPrompt": "...",
  "suggestedVoiceoverKhmer": "...",
  "suggestedTitleKhmer": "..."
}`;

      const aiResult = await runSmartAiInference({
        requestedModel: selectedModel,
        taskKind: "video_plan",
        systemInstruction: enhanceInstruction,
        contents: `USER IDEA:\n${prompt.trim()}`,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        timeoutMs: 25000,
        contextLabel: "Enhance Video Prompt"
      });

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const match = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : cleaned);

      res.json({
        enhancedPrompt: String(parsed.enhancedPrompt || prompt.trim()),
        suggestedVoiceoverKhmer: String(parsed.suggestedVoiceoverKhmer || ""),
        suggestedTitleKhmer: String(parsed.suggestedTitleKhmer || ""),
        _aiMeta: {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          latencyMs: aiResult.latencyMs
        }
      });
    } catch (err: any) {
      console.error("Enhance Video Prompt Error:", err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Failed to enhance prompt",
        message: err?.message || String(err)
      });
    }
  });

  // 100%-Prompt-Faithful Multi-Shot Video & Music Production Plan
  app.post("/api/ai/prompt-to-video-plan", async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        targetDurationSec = 12,
        audioModeOverride = "auto",
        narrationOverrideKhmer = ""
      } = req.body;
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Video prompt is required" });
        return;
      }

      const trimmedPrompt = prompt.trim();
      const isArchitecturalOrProduct =
        /(gtpc|powder coat|laser|cnc|railing|staircase|gate|stainless|kbs steel|glass|architecture|factory|product|showcase|បង្កាន់ដៃ|ទ្វារ|ដែក|ឡាស៊ែរ|កញ្ចក់|អ៊ីណុក|ចំហុយ|ផលិតផល|រោងចក្រ)/i.test(
          trimmedPrompt
        );
      const isClubOrDance =
        !isArchitecturalOrProduct &&
        /(ក្លឹប|club|dj|remix|រាំ|dance|disco|party|edm|house|ភ្លេង|concert|live house|បារ|bar)/i.test(
          trimmedPrompt
        );
      const isRunning = /(រត់|run|running|sprint|ប្រដេញ|chase|លឿន)/i.test(trimmedPrompt);
      const isFlying = /(ហោះ|fly|flying|float|hover|cloud|ពពក)/i.test(trimmedPrompt);
      const isCombat = /(វាយគ្នា|ប្រយុទ្ធ|ដាវ|គុន|fight|combat|martial|sword|duel|warrior)/i.test(trimmedPrompt);
      const isFemaleFocus =
        !isArchitecturalOrProduct &&
        /(ស្រី|នារី|កញ្ញា|ព្រះនាង|ទេពធីតា|girl|woman|women|lady|ladies|dancer|female)/i.test(
          trimmedPrompt
        );
      const isMaleFocus =
        !isArchitecturalOrProduct &&
        /(ប្រុស|បុរស|អ្នកចម្បាំង|វីរបុរស|ព្រះអង្គ|boy|man|hero|warrior|male)/i.test(trimmedPrompt) &&
        !isFemaleFocus;

      const fallbackCast = isFemaleFocus
        ? ["sreymom", "kolap"]
        : isMaleFocus || isCombat
        ? ["piseth", "dara"]
        : ["sreymom", "piseth"];

      const safeDur = Math.max(6, Math.min(30, Number(targetDurationSec) || 12));
      const shotDur = Number((safeDur / 4).toFixed(2));

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: "Gemini API key not configured",
          message: "មិនទាន់បានកំណត់ GEMINI_API_KEY នៅលើ Server ទេ"
        });
        return;
      }

      const aiPrompt = `You are a world-class Music Video, Commercial & Cinema Prompt Director.
Convert the user's EXACT video prompt into a coherent, grounded multi-shot cinema production JSON plan.

USER PROMPT: "${trimmedPrompt}"
TARGET TOTAL DURATION: ${safeDur} seconds
AUDIO MODE PREFERENCE: "${audioModeOverride}" (if "music_only", NEVER include voice narration; if "auto", use "music_only" for club/dance/remix/music prompts and "music_plus_vocal" when commercial showcase, product specs, or storytelling is requested).
${narrationOverrideKhmer ? `REQUESTED NARRATION SCRIPT: "${String(narrationOverrideKhmer).trim()}"` : ""}

CRITICAL PROMPT FIDELITY RULES:
1. If the user asks for architectural, metalwork, powder coating, laser welding, steel gates/railings, or product showcases:
   - set eraRealm = "modern_urban"
   - set environmentFX clubStage=false, djBooth=false, crowdSilhouettes=false, strobes=false, lasers=true (subtle laser precision aesthetic), confetti=false, speedLines=false
   - use clean architectural camera styles ("stage_wide_sweeps", "close_up_glamour", "tracking_run_pan") and smooth "slow_motion_pose" or "stage_vibe" pacing.
   - include concise bilingual/Khmer lower-third captionKhmer highlights per shot summarizing key features (or "" if pure visual).
2. If the user asks for girls/women dancing, running, or clubbing with music:
   - set eraRealm = "nightclub_edm" (or "modern_urban" if purely outdoor running without club)
   - set musicStyle = "club_funky_house" or "edm_festival", bpm between 124 and 136
   - set castCharacterIds strictly to female performers ["sreymom", "kolap"]
   - set environmentFX lasers=true, strobes=true, clubStage=true, crowdSilhouettes=true, djBooth=true, speedLines=(true if running is mentioned).
3. If the user asks for modern city/drama/romance/action, set eraRealm = "modern_urban". Only use "ancient_khmer", "celestial_heaven", or "chinese_palace" when historical/fantasy is explicitly requested.
4. Generate 4 sequential shots whose durationSec values sum to ${safeDur}, using smooth grounded cinema camera styles — avoid jarring shake unless needed.

Return STRICT valid JSON matching this schema:
{
  "prompt": "${trimmedPrompt.replace(/"/g, '\\"')}",
  "titleKhmer": "Short catchy Khmer title matching the prompt",
  "eraRealm": "nightclub_edm" | "modern_urban" | "ancient_khmer" | "celestial_heaven" | "chinese_palace" | "alen_future",
  "musicStyle": "club_funky_house" | "edm_festival" | "hiphop_trap" | "synthwave_cyber" | "khmer_classical_epic" | "celestial_ambient",
  "bpm": 128,
  "audioMode": "music_only" | "music_plus_vocal",
  "narrationTextKhmer": "",
  "castCharacterIds": ["sreymom", "kolap"],
  "environmentFX": {
    "lasers": true,
    "strobes": false,
    "clubStage": true,
    "crowdSilhouettes": true,
    "djBooth": true,
    "confetti": false,
    "speedLines": false
  },
  "palette": {
    "primaryHex": "#A855F7",
    "secondaryHex": "#22D3EE",
    "strobeHex": "#F97316"
  },
  "directorSummaryKhmer": "1-sentence Khmer summary confirming every requested element from the prompt",
  "shots": [
    {
      "id": "shot-1",
      "durationSec": ${shotDur},
      "action": "club_dance" | "sprint_run" | "stage_vibe" | "dj_hype" | "martial_action" | "slow_motion_pose" | "crowd_jump",
      "cameraStyle": "stage_wide_sweeps" | "close_up_glamour" | "tracking_run_pan" | "beat_pump_zoom" | "handheld_club_shake",
      "lightingHue": "violet_cyan" | "crimson_orange" | "emerald_laser" | "golden_strobe",
      "leadCharacterId": "sreymom",
      "dancerCount": 2,
      "captionKhmer": "",
      "visualPromptEn": "Detailed English visual description"
    }
  ]
}`;

      const aiResult = await runSmartAiInference({
        requestedModel: req.body?.selectedModel || "auto",
        taskKind: "video_plan",
        contents: aiPrompt,
        responseMimeType: "application/json",
        preferLiteFirst: false,
        timeoutMs: 30000,
        contextLabel: "Prompt-to-video plan"
      });
      const aiMeta = {
        requestedEngine: aiResult.requestedEngine,
        resolvedEngine: aiResult.resolvedEngine,
        liveBackendModel: aiResult.liveBackendModel,
        providerMode: aiResult.providerMode,
        latencyMs: aiResult.latencyMs
      };

      const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
      // Enforce audioModeOverride & cast safety
      if (audioModeOverride === "music_only" || audioModeOverride === "music_plus_vocal") {
        parsed.audioMode = audioModeOverride;
      }
      if (!Array.isArray(parsed.shots) || parsed.shots.length === 0) {
        throw new Error("AI video plan contained no shots");
      }
      // Normalize castCharacterIds and shot leadCharacterId to valid studio actor IDs
      const allowedCast = new Set(["sreymom", "kolap", "piseth", "dara"]);
      if (
        isFemaleFocus &&
        (!Array.isArray(parsed.castCharacterIds) ||
          !parsed.castCharacterIds.some((id: string) => id === "sreymom" || id === "kolap"))
      ) {
        parsed.castCharacterIds = ["sreymom", "kolap"];
      } else if (
        !Array.isArray(parsed.castCharacterIds) ||
        !parsed.castCharacterIds.some((id: string) => allowedCast.has(id))
      ) {
        parsed.castCharacterIds = fallbackCast;
      }
      parsed.shots = parsed.shots.map((shot: any, idx: number) => ({
        ...shot,
        leadCharacterId: allowedCast.has(shot?.leadCharacterId)
          ? shot.leadCharacterId
          : parsed.castCharacterIds[idx % parsed.castCharacterIds.length] || fallbackCast[0]
      }));
      if (isClubOrDance) {
        parsed.eraRealm = "nightclub_edm";
        parsed.environmentFX = { ...parsed.environmentFX, lasers: true, strobes: true, clubStage: true, crowdSilhouettes: true, djBooth: true };
      } else if (isArchitecturalOrProduct) {
        parsed.eraRealm = "modern_urban";
        parsed.environmentFX = {
          lasers: true,
          strobes: false,
          clubStage: false,
          crowdSilhouettes: false,
          djBooth: false,
          confetti: false,
          speedLines: false
        };
      }
      if (narrationOverrideKhmer && String(narrationOverrideKhmer).trim()) {
        parsed.narrationTextKhmer = String(narrationOverrideKhmer).trim();
        if (audioModeOverride !== "music_only") {
          parsed.audioMode = "music_plus_vocal";
        }
      }
      if (isRunning) {
        parsed.environmentFX = { ...parsed.environmentFX, speedLines: true };
        if (!parsed.shots.some((s: any) => s.action === "sprint_run")) {
          parsed.shots[1] = { ...parsed.shots[Math.min(1, parsed.shots.length - 1)], action: "sprint_run", cameraStyle: "tracking_run_pan" };
        }
      }
      if (isCombat) {
        parsed.environmentFX = { ...parsed.environmentFX, speedLines: true };
        if (!parsed.shots.some((s: any) => s.action === "martial_action")) {
          parsed.shots[0] = { ...parsed.shots[0], action: "martial_action", dancerCount: 2 };
        }
      }
      if (isFlying && !isClubOrDance) {
        parsed.environmentFX = { ...parsed.environmentFX, speedLines: true };
      }
      res.json({ ...parsed, _aiMeta: aiMeta });
    } catch (err: any) {
      console.error("Prompt-to-Video Plan Error:", err);
      const status = isQuotaOrUnavailableError(err) ? 429 : 502;
      res.status(status).json({
        error: "Failed to build prompt video plan",
        message: err?.message || String(err)
      });
    }
  });

  // Serve generated HD MP4 videos cleanly with Range/streaming support
  app.use("/api/video/generated", express.static(GENERATED_VIDEO_DIR));

  // Real Multi-Cut FFmpeg HD Renderer (only when user explicitly supplies customVideoBase64 footage)
  app.post("/api/video/render-prompt-video", async (req: Request, res: Response) => {
    const tempFilesToCleanup: string[] = [];
    try {
      const {
        plan,
        cinemaFormat = "widescreen_169",
        customVideoBase64,
        customAudioBase64
      } = req.body;

      if (!plan || !Array.isArray(plan.shots) || plan.shots.length === 0) {
        res.status(400).json({ error: "Valid PromptVideoPlan with shots is required" });
        return;
      }

      if (!customVideoBase64?.data) {
        res.status(400).json({
          error: "customVideoBase64 is required for custom-footage FFmpeg rendering; original prompt videos are synthesized directly from the prompt."
        });
        return;
      }

      const ext = String(customVideoBase64.ext || "mp4").replace(/[^a-z0-9]/gi, "") || "mp4";
      const customVideoPath = path.join(GENERATED_VIDEO_DIR, `custom_in_${crypto.randomUUID()}.${ext}`);
      fs.writeFileSync(customVideoPath, Buffer.from(customVideoBase64.data, "base64"));
      tempFilesToCleanup.push(customVideoPath);

      let customAudioPath: string | null = null;
      if (customAudioBase64?.data) {
        const audExt = String(customAudioBase64.ext || "mp3").replace(/[^a-z0-9]/gi, "") || "mp3";
        customAudioPath = path.join(GENERATED_VIDEO_DIR, `custom_aud_${crypto.randomUUID()}.${audExt}`);
        fs.writeFileSync(customAudioPath, Buffer.from(customAudioBase64.data, "base64"));
        tempFilesToCleanup.push(customAudioPath);
      }

      let narrationAudioPath: string | null = null;
      if (plan.audioMode === "music_plus_vocal" && plan.narrationTextKhmer && !customAudioPath) {
        try {
          const leadId = plan.castCharacterIds?.[0] || "sreymom";
          const charCfg = CHARACTERS.find((c) => c.id === leadId) || CHARACTERS[0];
          const tts = await synthesizeKhmerSpeech(
            String(plan.narrationTextKhmer).trim(),
            charCfg.voiceShortName,
            charCfg.defaultRate,
            charCfg.defaultPitch,
            charCfg.id
          );
          const ttsExt = tts.mimeType === "audio/wav" ? "wav" : "mp3";
          narrationAudioPath = path.join(GENERATED_VIDEO_DIR, `narr_${crypto.randomUUID()}.${ttsExt}`);
          fs.writeFileSync(narrationAudioPath, tts.buffer);
          tempFilesToCleanup.push(narrationAudioPath);
        } catch (ttsErr) {
          console.warn("Optional narration synthesis skipped:", ttsErr);
        }
      }

      const isVertical = cinemaFormat === "vertical_916";
      const isAnamorphic = cinemaFormat === "anamorphic_239";
      const outW = isVertical ? 720 : 1280;
      const outH = isVertical ? 1280 : 720;

      const shots = plan.shots.slice(0, 6);
      const ffmpegArgs: string[] = [];
      const filterParts: string[] = [];
      const concatInputs: string[] = [];

      let totalDuration = 0;

      shots.forEach((shot: any, idx: number) => {
        const shotDur = Math.max(1.5, Math.min(8, Number(shot.durationSec) || 3));
        totalDuration += shotDur;

        ffmpegArgs.push("-stream_loop", "-1", "-t", String((shotDur * 1.45).toFixed(2)), "-i", customVideoPath);

        const isSprint = shot.action === "sprint_run";
        const isSlow = shot.action === "slow_motion_pose";
        const speedExpr = isSprint ? "0.78*PTS" : isSlow ? "1.12*PTS" : "0.94*PTS";

        const preW = isVertical ? 840 : isSprint ? 1536 : 1408;
        const preH = isVertical ? 1492 : isSprint ? 864 : 792;
        const panExpr = isSprint
          ? `x='(iw-${outW})*(0.5+0.46*sin(t*2.9))':y='(ih-${outH})*0.5'`
          : `x='(iw-${outW})*(0.5+0.25*sin(t*1.6+${idx}))':y='(ih-${outH})*0.5'`;

        const hueBoost =
          shot.lightingHue === "crimson_orange"
            ? "colorbalance=rs=0.08:gs=-0.03:bs=-0.05"
            : shot.lightingHue === "emerald_laser"
            ? "colorbalance=rs=-0.05:gs=0.08:bs=0.03"
            : shot.lightingHue === "golden_strobe"
            ? "colorbalance=rs=0.09:gs=0.05:bs=-0.07"
            : "colorbalance=rs=0.03:gs=-0.04:bs=0.09";

        const beatFlash = plan.environmentFX?.strobes
          ? `:brightness='0.055*gt(mod(t,0.468),0.41)'`
          : "";

        const barsFilter = isAnamorphic
          ? `,drawbox=x=0:y=0:w=iw:h=82:color=black:t=fill,drawbox=x=0:y=ih-82:w=iw:h=82:color=black:t=fill`
          : "";

        filterParts.push(
          `[${idx}:v]setpts=${speedExpr},trim=duration=${shotDur.toFixed(2)},setpts=PTS-STARTPTS,` +
            `scale=${preW}:${preH}:force_original_aspect_ratio=increase,crop=${outW}:${outH}:${panExpr},` +
            `eq=contrast=1.10:saturation=1.22${beatFlash},${hueBoost}${barsFilter},` +
            `setsar=1,fps=30,format=yuv420p[v${idx}]`
        );
        concatInputs.push(`[v${idx}]`);
      });

      filterParts.push(`${concatInputs.join("")}concat=n=${shots.length}:v=1:a=0[vout]`);

      const fadeOutStart = Math.max(0.5, totalDuration - 0.55).toFixed(2);
      const audioSrcPath = customAudioPath || narrationAudioPath;
      if (audioSrcPath) {
        const audIdx = shots.length;
        ffmpegArgs.push("-stream_loop", customAudioPath ? "-1" : "0", "-i", audioSrcPath);
        if (customAudioPath && narrationAudioPath) {
          const narrIdx = shots.length + 1;
          ffmpegArgs.push("-i", narrationAudioPath);
          filterParts.push(
            `[${audIdx}:a]atrim=duration=${totalDuration.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.35[bgm];` +
              `[${narrIdx}:a]adelay=250|250,volume=1.35[vox];` +
              `[bgm][vox]amix=inputs=2:duration=first:dropout_transition=2,` +
              `afade=t=in:st=0:d=0.18,afade=t=out:st=${fadeOutStart}:d=0.5[aout]`
          );
        } else {
          filterParts.push(
            `[${audIdx}:a]atrim=duration=${totalDuration.toFixed(2)},asetpts=PTS-STARTPTS,` +
              `afade=t=in:st=0:d=0.18,afade=t=out:st=${fadeOutStart}:d=0.5[aout]`
          );
        }
      } else {
        ffmpegArgs.push("-f", "lavfi", "-t", totalDuration.toFixed(2), "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");
        const nullIdx = shots.length;
        filterParts.push(`[${nullIdx}:a]anull[aout]`);
      }

      const outFilename = `prompt_video_${Date.now()}_${crypto.randomBytes(3).toString("hex")}.mp4`;
      const outPath = path.join(GENERATED_VIDEO_DIR, outFilename);

      ffmpegArgs.push(
        "-filter_complex",
        filterParts.join(";"),
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "21",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-t",
        totalDuration.toFixed(2),
        "-y",
        outPath
      );

      await execFileAsync("ffmpeg", ffmpegArgs, { timeout: 90000, maxBuffer: 1024 * 1024 * 16 });

      // Prune old generated files older than 45 minutes
      try {
        const now = Date.now();
        for (const f of fs.readdirSync(GENERATED_VIDEO_DIR)) {
          if (f.startsWith("prompt_video_") && f.endsWith(".mp4")) {
            const p = path.join(GENERATED_VIDEO_DIR, f);
            const st = fs.statSync(p);
            if (now - st.mtimeMs > 45 * 60 * 1000) fs.unlinkSync(p);
          }
        }
      } catch {
        // ignore cleanup errors
      }

      res.json({
        videoUrl: `/api/video/generated/${outFilename}`,
        mimeType: "video/mp4",
        totalDuration,
        renderedBy: "ffmpeg_hd"
      });
    } catch (err: any) {
      console.error("FFmpeg Render Prompt Video Error:", err);
      res.status(500).json({
        error: "Failed to render HD prompt video",
        message: err?.message || String(err)
      });
    } finally {
      for (const fp of tempFilesToCleanup) {
        try {
          if (fs.existsSync(fp)) fs.unlinkSync(fp);
        } catch {
          // ignore
        }
      }
    }
  });

  // Multimodal Vision Analyzer for Talking Object 3D Pixar Mascot Rigging
  app.post("/api/ai/analyze-talking-object", async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType = "image/jpeg", prompt = "", dialogueText = "" } = req.body;
      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "imageBase64 is required" });
        return;
      }

      const rawBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "").trim();
      const clamp = (n: any, min: number, max: number, fb: number) => {
        const v = Number(n);
        return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;
      };

      const buildFallbackAnalysis = () => {
        const pLower = `${prompt} ${dialogueText}`.toLowerCase();
        const emotion = /angry|mad|ខឹង|grumpy|មួរម៉ៅ/i.test(pLower)
          ? "grumpy"
          : /shock|surprise|ភ្ញាក់|ស្រែក|wtf|wow/i.test(pLower)
          ? "surprised"
          : /happy|smile|រីករាយ|សប្បាយ|កំប្លែង/i.test(pLower)
          ? "happy"
          : /chill|calm|ស្ងប់|ងងុយ/i.test(pLower)
          ? "chill"
          : "excited";

        return {
          objectNameKhmer: "វត្ថុមានជីវិត 3D",
          emotion,
          eyeCenterX: 0.5,
          eyeCenterY: 0.44,
          eyeScale: 0.28,
          mouthCenterX: 0.5,
          mouthCenterY: 0.62,
          mouthScale: 0.22,
          objectBounds: { x: 0.22, y: 0.2, w: 0.56, h: 0.62 },
          eyebrowColor: "#1C1917",
          mouthRimColor: "#D6CFC7",
          irisColor: "#92541E",
          suggestedDialogueKhmer:
            dialogueText.trim() ||
            "ហ៊ើយ! សួស្តីអ្នកទាំងអស់គ្នា! ថ្ងៃនេះខ្ញុំភ្ញាក់ឡើងហើយ ចាប់ផ្តើមថ្ងៃថ្មីជាមួយគ្នាណា!",
          suggestedVoiceCharacterId: "kolap"
        };
      };

      const ai = getGeminiClient();
      if (!ai) {
        res.json(buildFallbackAnalysis());
        return;
      }

      const analysisPrompt = `You are a Pixar / DreamWorks 3D Character Rigging Director.
Inspect this uploaded photo of a real-world object (e.g., coffee mug, bottle, cup, toy, appliance, food, etc.).
Locate the MAIN foreground everyday object and compute exact normalized coordinates (0.0 to 1.0, where top-left is 0,0 and bottom-right is 1,1) to graft a pair of big expressive 3D cartoon eyes, eyebrows, and a rubbery animated mouth naturally onto the front surface of that object (just like a talking Pixar mascot keeping the real photo's shape, material, and background).

USER PROMPT: "${String(prompt || "").trim()}"
USER DIALOGUE: "${String(dialogueText || "").trim()}"

Guidelines:
- eyeCenterX / eyeCenterY: exact center on the upper-middle front face of the object where the pair of big 3D eyes should sit.
- eyeScale: total width of the two eyes combined as a fraction of the image width (typically 0.14 to 0.34 depending on how big the object is in frame).
- mouthCenterX / mouthCenterY: exact center on the lower-middle front face of the object below the eyes (typically eyeCenterY + 0.12 to 0.22).
- mouthScale: width of the mouth as a fraction of the image width (typically 0.10 to 0.24).
- objectBounds: normalized bounding box {x, y, w, h} enclosing the main object.
- eyebrowColor: hex color with strong natural contrast against the object's surface (e.g., #1C1917 for white/light ceramic mug, #F8FAFC for dark black bottle).
- mouthRimColor: hex color slightly darker/shaded than the object's front surface material so a 3D molded lip rim blends seamlessly into the object's surface.
- irisColor: warm expressive Pixar iris color (e.g., #9A5B13 amber-hazel, #0EA5E9 sky blue, #10B981 emerald).
- emotion: pick best match from "excited", "surprised", "happy", "grumpy", "dramatic", "chill".
- suggestedDialogueKhmer: If USER DIALOGUE is provided and non-empty, return it cleanly; otherwise write a fun, vivid 1-2 sentence spoken Khmer line from the object's perspective matching the USER PROMPT!
- suggestedVoiceCharacterId: pick from "kolap" (playful high voice), "dara" (energetic youth), "sreymom" (sweet female), "piseth" (confident male), "ta_sok" (grumpy/deep elder).`;

      let parsed: any = null;
      let visionAiMeta: any = null;
      try {
        const aiResult = await runSmartAiInference({
          requestedModel: req.body?.selectedModel || "auto",
          taskKind: "vision_rig",
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawBase64 } },
              { text: analysisPrompt }
            ]
          },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              objectNameKhmer: { type: Type.STRING },
              emotion: { type: Type.STRING },
              eyeCenterX: { type: Type.NUMBER },
              eyeCenterY: { type: Type.NUMBER },
              eyeScale: { type: Type.NUMBER },
              mouthCenterX: { type: Type.NUMBER },
              mouthCenterY: { type: Type.NUMBER },
              mouthScale: { type: Type.NUMBER },
              objectBounds: {
                type: Type.OBJECT,
                properties: {
                  x: { type: Type.NUMBER },
                  y: { type: Type.NUMBER },
                  w: { type: Type.NUMBER },
                  h: { type: Type.NUMBER }
                }
              },
              eyebrowColor: { type: Type.STRING },
              mouthRimColor: { type: Type.STRING },
              irisColor: { type: Type.STRING },
              suggestedDialogueKhmer: { type: Type.STRING },
              suggestedVoiceCharacterId: { type: Type.STRING }
            }
          },
          preferLiteFirst: false,
          timeoutMs: 35000,
          contextLabel: "Talking-object vision"
        });
        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        parsed = JSON.parse(cleaned);
        visionAiMeta = {
          requestedEngine: aiResult.requestedEngine,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        };
      } catch {
        // fallback analysis below
      }

      if (!parsed) {
        res.json(buildFallbackAnalysis());
        return;
      }

      const validEmotions = ["excited", "surprised", "happy", "grumpy", "dramatic", "chill"];
      const validVoices = ["kolap", "dara", "sreymom", "piseth", "ta_sok"];
      const fb = buildFallbackAnalysis();

      const eyeY = clamp(parsed.eyeCenterY, 0.14, 0.78, fb.eyeCenterY);
      const mouthY = clamp(parsed.mouthCenterY, eyeY + 0.08, 0.9, Math.min(0.88, eyeY + 0.16));

      res.json({
        objectNameKhmer: String(parsed.objectNameKhmer || fb.objectNameKhmer),
        emotion: validEmotions.includes(parsed.emotion) ? parsed.emotion : fb.emotion,
        eyeCenterX: clamp(parsed.eyeCenterX, 0.15, 0.85, fb.eyeCenterX),
        eyeCenterY: eyeY,
        eyeScale: clamp(parsed.eyeScale, 0.1, 0.48, fb.eyeScale),
        mouthCenterX: clamp(parsed.mouthCenterX, 0.15, 0.85, fb.mouthCenterX),
        mouthCenterY: mouthY,
        mouthScale: clamp(parsed.mouthScale, 0.08, 0.42, fb.mouthScale),
        objectBounds: {
          x: clamp(parsed.objectBounds?.x, 0.02, 0.75, fb.objectBounds.x),
          y: clamp(parsed.objectBounds?.y, 0.02, 0.75, fb.objectBounds.y),
          w: clamp(parsed.objectBounds?.w, 0.15, 0.95, fb.objectBounds.w),
          h: clamp(parsed.objectBounds?.h, 0.15, 0.95, fb.objectBounds.h)
        },
        eyebrowColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.eyebrowColor) ? parsed.eyebrowColor : fb.eyebrowColor,
        mouthRimColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.mouthRimColor) ? parsed.mouthRimColor : fb.mouthRimColor,
        irisColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.irisColor) ? parsed.irisColor : fb.irisColor,
        suggestedDialogueKhmer:
          String(dialogueText || "").trim() ||
          String(parsed.suggestedDialogueKhmer || fb.suggestedDialogueKhmer),
        suggestedVoiceCharacterId: validVoices.includes(parsed.suggestedVoiceCharacterId)
          ? parsed.suggestedVoiceCharacterId
          : fb.suggestedVoiceCharacterId,
        ...(visionAiMeta ? { _aiMeta: visionAiMeta } : {})
      });
    } catch (err: any) {
      console.error("Analyze Talking Object Error:", err);
      res.status(500).json({
        error: "Failed to analyze uploaded object",
        message: err?.message || String(err)
      });
    }
  });

  // Live AI 3D Stage Director for ThreeSceneStudio
  app.post("/api/ai/direct-3d-stage", async (req: Request, res: Response) => {
    try {
      const { prompt, selectedModel = "auto" } = req.body || {};
      const cleanPrompt = String(prompt || "").trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: "prompt is required" });
        return;
      }

      const systemInstruction = `You are a 3D PBR Stage & Lighting Cinematography Director for J.K StudioAi (Three.js PBR Studio).
Convert the user's Khmer or English scene direction into exact 3D stage controls JSON.
Available values:
- stageId: "angkor_sanctuary" | "celestial_sky_arch" | "cyber_cinema_rig"
- finishId: "royal_gold" | "sacred_jade" | "cyber_titanium"
- moodId: "golden_dawn" | "neon_midnight" | "celestial_cyan"
- cameraPreset: "hero" | "closeup" | "aerial" | "low_cinema"
- explodeTarget: number between 0 and 1
- motionSpeed: number between 0.2 and 2.4
- directorNoteKhmer: concise 1-sentence Khmer director explanation

Return strictly valid JSON matching those keys.`;

      const resolvedEngine3d = resolveRequestedEngine(selectedModel, "scene_direct");
      const validStages = ["angkor_sanctuary", "celestial_sky_arch", "cyber_cinema_rig"];
      const validFinishes = ["royal_gold", "sacred_jade", "cyber_titanium"];
      const validMoods = ["golden_dawn", "neon_midnight", "celestial_cyan"];
      const validCams = ["hero", "closeup", "aerial", "low_cinema"];
      const clampNum = (v: any, min: number, max: number, fb: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
      };

      const pLow3d = cleanPrompt.toLowerCase();
      const fbStage = /cyber|neon|future|អនាគត|វិទ្យាសាស្ត្រ/i.test(pLow3d)
        ? "cyber_cinema_rig"
        : /sky|heaven|celestial|សួគ៌|ទេព|មេឃ/i.test(pLow3d)
          ? "celestial_sky_arch"
          : "angkor_sanctuary";
      const fbMood = /night|neon|dark|រាត្រី|យប់/i.test(pLow3d)
        ? "neon_midnight"
        : /cyan|water|sky|ខៀវ|ទឹក/i.test(pLow3d)
          ? "celestial_cyan"
          : "golden_dawn";
      const fbCam = /close|មុខ|ជិត/i.test(pLow3d)
        ? "closeup"
        : /aerial|top|fly|លើ|ហោះ/i.test(pLow3d)
          ? "aerial"
          : /low|hero|ក្រោម/i.test(pLow3d)
            ? "low_cinema"
            : "hero";

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: "scene_direct",
          systemInstruction,
          contents: `Direct 3D stage for user prompt: "${cleanPrompt}"`,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 25000,
          contextLabel: "AI Direct 3D Stage"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);

        res.json({
          stageId: validStages.includes(parsed.stageId) ? parsed.stageId : fbStage,
          finishId: validFinishes.includes(parsed.finishId) ? parsed.finishId : "royal_gold",
          moodId: validMoods.includes(parsed.moodId) ? parsed.moodId : fbMood,
          cameraPreset: validCams.includes(parsed.cameraPreset) ? parsed.cameraPreset : fbCam,
          explodeTarget: Number(clampNum(parsed.explodeTarget, 0, 1, 0).toFixed(2)),
          motionSpeed: Number(clampNum(parsed.motionSpeed, 0.2, 2.4, 1).toFixed(1)),
          directorNoteKhmer: String(
            parsed.directorNoteKhmer || "បានរៀបចំឆាក 3D និងពន្លឺភាពយន្តតាមបញ្ជា AI រួចរាល់"
          ),
          _aiMeta: {
            requestedEngine: aiResult.requestedEngine,
            resolvedEngine: aiResult.resolvedEngine,
            liveBackendModel: aiResult.liveBackendModel,
            providerMode: aiResult.providerMode,
            latencyMs: aiResult.latencyMs
          }
        });
      } catch (aiErr: any) {
        console.warn("AI Direct 3D Stage fallback:", aiErr?.message || aiErr);
        res.json({
          stageId: fbStage,
          finishId: fbStage === "cyber_cinema_rig" ? "cyber_titanium" : "royal_gold",
          moodId: fbMood,
          cameraPreset: fbCam,
          explodeTarget: /explode|split|បំបែក/i.test(pLow3d) ? 0.65 : 0,
          motionSpeed: /fast|លឿន/i.test(pLow3d) ? 1.8 : 1.0,
          directorNoteKhmer: `បានរៀបចំឆាក 3D (${fbStage}) និងពន្លឺភាពយន្តតាមបញ្ជារួចរាល់`,
          _aiMeta: {
            requestedEngine: selectedModel,
            resolvedEngine: resolvedEngine3d,
            liveBackendModel: "deterministic-3d-fallback",
            providerMode: "deterministic_fallback",
            latencyMs: 0
          }
        });
      }
    } catch (err: any) {
      console.error("AI Direct 3D Stage Error:", err);
      res.status(500).json({
        error: "Failed to direct 3D stage",
        message: err?.message || String(err)
      });
    }
  });

  // =========================================================================
  // HYBRID AI FILM STUDIO (iQIYI NadouPro Workflow: Live-Action + AI Scene/Light/Costume)
  // =========================================================================
  app.post("/api/ai/hybrid-film-direct", async (req: Request, res: Response) => {
    try {
      const {
        prompt = "",
        targetScenePreset = "ancient_khmer",
        lightingPreset = "golden_cinema",
        costumeStyle = "",
        aspectRatio = "21:9",
        resolution = "4K",
        targetDurationSec = 15,
        actorMediaKind = "video",
        selectedModel = "auto"
      } = req.body || {};

      const cleanPrompt = String(prompt || "").trim() || "តួអង្គពិតដើរកាត់ប្រាសាទបុរាណក្រោមពន្លឺភ្លើងភាពយន្ត 21:9";
      const validRealms = new Set([
        "ancient_khmer",
        "celestial_heaven",
        "chinese_palace",
        "alen_future",
        "nightclub_edm",
        "modern_urban"
      ]);
      const validParticles = new Set(["rain", "embers", "dust", "lasers", "petals"]);
      const validCameras = new Set(["steadicam_orbit", "dolly_push", "anamorphic_pan", "crane_reveal"]);
      const safeEraFb = validRealms.has(targetScenePreset) ? targetScenePreset : "modern_urban";

      const systemInstruction = `You are the Chief Hybrid Film Compositing Director (modeled after iQIYI AI Film Studio / NadouPro using Seedance 2.5, Kling 4.0, and Hailuo 2.3).
Your task is to combine real live-action actor performance footage/photos (acting, lighting, composition on set) with AI background, lighting, and costume/VFX replacement while strictly preserving the actor's authentic facial expressions and body performance.

Return strictly valid JSON matching this schema:
{
  "titleKhmer": "Short cinematic Khmer title",
  "sceneReplacementSummaryKhmer": "1-2 sentence Khmer summary of how the live-action actor is integrated into the AI background, lighting & VFX",
  "eraRealm": "ancient_khmer" | "celestial_heaven" | "chinese_palace" | "alen_future" | "nightclub_edm" | "modern_urban",
  "lightingGrade": {
    "filterCss": "Valid CSS filter string e.g. contrast(1.12) saturate(1.15) brightness(0.96)",
    "tintHex": "#RRGGBB atmospheric key light tint",
    "rimLightHex": "#RRGGBB edge rim highlight hex",
    "contrastBoost": 1.12,
    "fogOpacity": 0.25,
    "particleMode": "rain" | "embers" | "dust" | "lasers" | "petals"
  },
  "costumeAdaptationKhmer": "Concise Khmer description of wardrobe/prop blending & lighting reflection",
  "cameraTrackingStyle": "steadicam_orbit" | "dolly_push" | "anamorphic_pan" | "crane_reveal",
  "actingPreservationNoteKhmer": "Concise Khmer note on preserving micro-expressions & original set acting",
  "vfxLayerPromptEn": "Detailed English prompt for Kling 4.0 / Seedance 2.5 hybrid VFX & 21:9 cinema look"
}`;

      const userContents = `Direct a Hybrid Live-Action + AI Scene Replacement setup:
- User Scene Direction: "${cleanPrompt}"
- Target Backdrop Realm: ${targetScenePreset}
- Lighting Mood Preset: ${lightingPreset}
- Wardrobe / Costume Adjustment: ${costumeStyle || "Auto-match scene era & lighting"}
- Cinema Aspect & Resolution: ${aspectRatio} (${resolution}), ${targetDurationSec}s
- Live-Action Actor Source Type: ${actorMediaKind}`;

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: "hybrid_scene_replace",
          systemInstruction,
          contents: userContents,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 25000,
          contextLabel: "Hybrid AI Film Direct"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const lg = parsed.lightingGrade || {};

        const safeEra = validRealms.has(parsed.eraRealm)
          ? parsed.eraRealm
          : safeEraFb;

        res.json({
          titleKhmer: String(parsed.titleKhmer || "ឈុតភាពយន្ត Hybrid AI 21:9"),
          sceneReplacementSummaryKhmer: String(
            parsed.sceneReplacementSummaryKhmer ||
              "រក្សាការសម្ដែង និងទឹកមុខតួអង្គដើម ដោយជំនួសផ្ទៃខាងក្រោយ ពន្លឺភាពយន្ត និងឥទ្ធិពល VFX ដោយ AI។"
          ),
          eraRealm: safeEra,
          lightingGrade: {
            filterCss: String(lg.filterCss || "contrast(1.12) saturate(1.14) brightness(0.97)"),
            tintHex: /^#[0-9a-f]{6}$/i.test(String(lg.tintHex || "")) ? lg.tintHex : "#0EA5E9",
            rimLightHex: /^#[0-9a-f]{6}$/i.test(String(lg.rimLightHex || "")) ? lg.rimLightHex : "#FBBF24",
            contrastBoost: Math.max(0.8, Math.min(1.5, Number(lg.contrastBoost) || 1.12)),
            fogOpacity: Math.max(0.05, Math.min(0.6, Number(lg.fogOpacity) || 0.22)),
            particleMode: validParticles.has(lg.particleMode) ? lg.particleMode : "embers"
          },
          costumeAdaptationKhmer: String(
            parsed.costumeAdaptationKhmer || "កែពន្លឺ Rim Light និងពណ៌សម្លៀកបំពាក់ឲ្យស៊ីជាមួយឆាកថ្មី"
          ),
          cameraTrackingStyle: validCameras.has(parsed.cameraTrackingStyle)
            ? parsed.cameraTrackingStyle
            : "anamorphic_pan",
          actingPreservationNoteKhmer: String(
            parsed.actingPreservationNoteKhmer ||
              "រក្សាទឹកមុខ ចលនាភ្នែក និងសកម្មភាពសម្ដែងដើមរបស់តួអង្គ 100%"
          ),
          vfxLayerPromptEn: String(
            parsed.vfxLayerPromptEn ||
              `Cinematic ${aspectRatio} ${resolution} live-action hybrid compositing, matched rim lighting, preserved actor performance`
          ),
          _aiMeta: {
            requestedEngine: aiResult.requestedEngine,
            resolvedEngine: aiResult.resolvedEngine,
            liveBackendModel: aiResult.liveBackendModel,
            providerMode: aiResult.providerMode,
            latencyMs: aiResult.latencyMs
          }
        });
      } catch (aiErr: any) {
        console.error("Hybrid Film Direct error:", aiErr?.message || aiErr);
        const status = isQuotaOrUnavailableError(aiErr) ? 429 : 502;
        res.status(status).json({
          error: "Hybrid film direction failed",
          message: `មិនអាចដឹកនាំឈុត Hybrid ដោយ AI បានទេ៖ ${aiErr?.message || "AI service error"}`
        });
      }
    } catch (err: any) {
      console.error("Hybrid Film Direct Error:", err);
      res.status(500).json({
        error: "Failed to generate hybrid film direction",
        message: err?.message || String(err)
      });
    }
  });

  // =========================================================================
  // DIRECTOR-LEVEL AGENT STORYBOARD (Wondershare Wanxing Juchang / 万兴剧厂)
  // =========================================================================
  app.post("/api/ai/director-storyboard", async (req: Request, res: Response) => {
    try {
      const {
        concept = "",
        characterBibleSummary = "",
        targetDurationSec = 60,
        aspectRatio = "21:9",
        resolution = "4K",
        shotCount = 6,
        eraRealmHint = "auto",
        referenceImageBase64 = "",
        referenceMimeType = "image/jpeg",
        selectedModel = "auto"
      } = req.body || {};

      const cleanConcept = String(concept || "").trim();
      if (!cleanConcept) {
        res.status(400).json({ error: "Story/script concept is required" });
        return;
      }

      const safeTotalDuration = Math.max(30, Math.min(180, Number(targetDurationSec) || 60));
      const safeShotCount = Math.max(4, Math.min(10, Number(shotCount) || 6));
      const validRealms = new Set([
        "ancient_khmer",
        "celestial_heaven",
        "chinese_palace",
        "alen_future",
        "nightclub_edm",
        "modern_urban"
      ]);
      const validShotSizes = new Set(["ECU", "MCU", "CU", "WS", "TRACK"]);
      const validChars = new Set(["sreymom", "piseth", "kolap", "dara", "ta_sok", "narrator"]);
      const fallbackPerShot = Math.max(4, Math.round(safeTotalDuration / safeShotCount));

      const systemInstruction = `You are a Director-Level AI Drama Agent (modeled after Wondershare Wanxing Juchang / 万兴剧厂 powered by Seedance 2.5, Kling 4.0, and Hailuo 2.3).
You precisely orchestrate camera language, shot composition, lighting continuity, micro-facial expressions, body choreography, and wardrobe locks across multi-scene shoots so every shot connects into cohesive cinema quality (${aspectRatio}, ${resolution}, total ${safeTotalDuration}s).

Return strictly valid JSON matching this schema:
{
  "titleKhmer": "Drama Title in Khmer",
  "synopsisKhmer": "Concise Khmer drama synopsis",
  "eraRealm": "ancient_khmer" | "celestial_heaven" | "chinese_palace" | "alen_future" | "nightclub_edm" | "modern_urban",
  "styleNotesKhmer": "Director notes in Khmer on pacing, camera rhythm & color palette",
  "consistencyBibleSummaryKhmer": "Khmer summary locking character wardrobe, props & set lighting across all shots",
  "shots": [
    {
      "shotNumber": 1,
      "shotSize": "ECU" | "MCU" | "CU" | "WS" | "TRACK",
      "cameraLanguage": "e.g. 21:9 Anamorphic Dolly Push-In, 35mm f/1.8",
      "lightingSetup": "e.g. Warm golden key 3200K + cyan volumetric moonlight rim",
      "characterId": "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok" | "narrator",
      "microExpressionCue": "Hailuo 2.3 micro-expression cue in Khmer/English (e.g. ភ្នែកញ័ររំភើប កែវភ្នែកភ្លឺ)",
      "bodyMovementCue": "Complex body motion cue (e.g. បង្វិលខ្លួនទាញដាវ ឈានជើងម៉ឺងម៉ាត់)",
      "costumeConsistencyLock": "Consistent wardrobe & hair lock across cuts",
      "durationSec": 10,
      "dialogueOrActionKhmer": "Natural spoken Khmer dialogue or narration for this shot",
      "renderPromptEn": "Seedance 2.5 / Kling 4.0 cinematic video generation prompt in English"
    }
  ]
}
Create exactly ${safeShotCount} sequential shots whose durationSec sum roughly equals ${safeTotalDuration} seconds.`;

      const promptText = `Director Storyboard Request:
- Story Concept / Script: "${cleanConcept}"
- Target Total Film Duration: ${safeTotalDuration} seconds (${Math.round(safeTotalDuration / 60 * 10) / 10} min, Seedance 2.5 long-form cadence)
- Aspect Ratio & Quality: ${aspectRatio} / ${resolution}
- Era / World Preference: ${eraRealmHint}
- Cast Bible Notes: ${characterBibleSummary || "Use main Khmer studio cast (Sreymom, Piseth, Kolap, Dara, Ta Sok, Narrator)"}`;

      let contents: any = promptText;
      const b64Clean = String(referenceImageBase64 || "").replace(/^data:[^;]+;base64,/, "");
      if (b64Clean && b64Clean.length > 50 && b64Clean.length < 10_000_000) {
        contents = [
          {
            inlineData: {
              mimeType: String(referenceMimeType || "image/jpeg"),
              data: b64Clean
            }
          },
          promptText + "\nAnalyze the attached visual reference to lock character look, lighting mood, and costume continuity."
        ];
      }

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: "director_storyboard",
          systemInstruction,
          contents,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 35000,
          contextLabel: "Director Agent Storyboard"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const rawShots = Array.isArray(parsed.shots) ? parsed.shots : [];

        const normalizedShots = rawShots.slice(0, 12).map((s: any, idx: number) => ({
          id: `dshot-${Date.now()}-${idx + 1}`,
          shotNumber: Number(s?.shotNumber) || idx + 1,
          shotSize: validShotSizes.has(s?.shotSize) ? s.shotSize : idx % 2 === 0 ? "MCU" : "TRACK",
          cameraLanguage: String(s?.cameraLanguage || "Anamorphic Steadicam Dolly, 35mm Cinema Lens"),
          lightingSetup: String(s?.lightingSetup || "Key 3400K Warm Gold + Teal Rim Backlight"),
          characterId: validChars.has(s?.characterId) ? s.characterId : idx % 2 === 0 ? "sreymom" : "piseth",
          microExpressionCue: String(s?.microExpressionCue || "ទឹកមុខម៉ឺងម៉ាត់ ភ្នែកបង្ហាញអារម្មណ៍ជ្រាលជ្រៅ"),
          bodyMovementCue: String(s?.bodyMovementCue || "ដើរយឺតៗតាមប្លង់កាមេរ៉ាដោយធម្មជាតិ"),
          costumeConsistencyLock: String(s?.costumeConsistencyLock || "រក្សាសម្លៀកបំពាក់ និងពណ៌សម្បុរដូចឈុតមុន"),
          durationSec: Math.max(3, Math.min(30, Number(s?.durationSec) || fallbackPerShot)),
          dialogueOrActionKhmer: String(s?.dialogueOrActionKhmer || "ឈុតសន្ទនានិងសកម្មភាពភាពយន្ត"),
          renderPromptEn: String(s?.renderPromptEn || `${aspectRatio} ${resolution} cinematic scene`),
          approved: true
        }));

        res.json({
          titleKhmer: String(parsed.titleKhmer || "គម្រោងភាពយន្ត AI Director Storyboard"),
          synopsisKhmer: String(parsed.synopsisKhmer || cleanConcept.slice(0, 180)),
          eraRealm: validRealms.has(parsed.eraRealm)
            ? parsed.eraRealm
            : validRealms.has(eraRealmHint)
              ? eraRealmHint
              : "modern_urban",
          aspectRatio,
          resolution,
          totalDurationSec: normalizedShots.reduce((sum: number, s: any) => sum + s.durationSec, 0) || safeTotalDuration,
          styleNotesKhmer: String(
            parsed.styleNotesKhmer || "ភាសាកាមេរ៉ានិងពន្លឺត្រូវបានរៀបចំឲ្យស៊ីចង្វាក់គ្នាតាមស្តង់ដារភាពយន្ត"
          ),
          consistencyBibleSummaryKhmer: String(
            parsed.consistencyBibleSummaryKhmer || "រក្សាទម្រង់មុខ សម្លៀកបំពាក់ និងពន្លឺស្មើគ្នាគ្រប់ឈុត"
          ),
          shots: normalizedShots,
          _aiMeta: {
            requestedEngine: aiResult.requestedEngine,
            resolvedEngine: aiResult.resolvedEngine,
            liveBackendModel: aiResult.liveBackendModel,
            providerMode: aiResult.providerMode,
            latencyMs: aiResult.latencyMs
          }
        });
      } catch (aiErr: any) {
        console.error("Director Storyboard AI error:", aiErr?.message || aiErr);
        const status = isQuotaOrUnavailableError(aiErr) ? 429 : 502;
        res.status(status).json({
          error: "Director storyboard AI failed",
          message: `មិនអាចបង្កើត Storyboard ដោយ AI បានទេ៖ ${aiErr?.message || "AI service error"}`
        });
      }
    } catch (err: any) {
      console.error("Director Storyboard Error:", err);
      res.status(500).json({
        error: "Failed to generate director storyboard",
        message: err?.message || String(err)
      });
    }
  });

  // =========================================================================
  // AJIKA AI – STUDIO (AZLAN AI Video Studio 5-Step Cinema Pipeline)
  // =========================================================================
  app.post("/api/ai/ajika-breakdown", async (req: Request, res: Response) => {
    try {
      const {
        storyInput = "",
        artStyle = "cinematic",
        outputLanguage = "km",
        lightingMode = "auto",
        sceneCount = 5,
        qualityMode = "high",
        selectedModel = "auto"
      } = req.body || {};

      const cleanStory = String(storyInput || "").trim();
      if (!cleanStory) {
        res.status(400).json({ error: "Story or concept input is required" });
        return;
      }

      const safeCount = Math.max(3, Math.min(8, Number(sceneCount) || 5));
      const langNames: Record<string, string> = {
        km: "Khmer (ភាសាខ្មែរ)",
        en: "English",
        zh: "Simplified Chinese (简体中文)",
        th: "Thai (ภาษาไทย)",
        vi: "Vietnamese (Tiếng Việt)",
        ja: "Japanese (日本語)",
        ko: "Korean (한국어)",
        fr: "French (Français)"
      };
      const targetLangLabel = langNames[String(outputLanguage)] || "Khmer (ភាសាខ្មែរ)";

      const validRealms = new Set([
        "ancient_khmer",
        "celestial_heaven",
        "chinese_palace",
        "alen_future",
        "nightclub_edm",
        "modern_urban"
      ]);
      const validCams = new Set(["dolly_in", "pan_left", "pan_right", "crane_up", "handheld_track"]);
      const validChars = new Set(["sreymom", "piseth", "kolap", "dara", "ta_sok", "narrator"]);

      const systemInstruction = `You are the Lead Film Director of AJIKA AI – Studio.
The user may write a short sentence, concept, or full long story in ANY language.
Break the story into ${safeCount} cohesive, dramatically escalating cinema scenes with a real 3-act narrative progression (Setup -> Conflict/Turning Point -> Climax & Resolution), accurate historical/modern era selection, and natural voiceover dialogue.
CRITICAL RULES:
- Match "eraRealm" accurately to the user's story: use "modern_urban" for contemporary/city/romance/office stories, "nightclub_edm" for music/club, "alen_future" for sci-fi/cyber, "ancient_khmer" only for historical Angkor/ancient temple legends, "celestial_heaven" for heaven/Xianxia, "chinese_palace" for ancient Chinese imperial drama.
- Write "title", "logline", "characterContinuityBible", "globalSetConsistencyNote", each scene's "title", "characterNameDisplay", "actionDescription", and "narrationVoiceoverText" cleanly in ${targetLangLabel}.
- Every scene must advance the story with distinct visual action and 1–3 substantive, emotionally natural sentences in "narrationVoiceoverText" (no speaker prefixes, no emojis, natural punctuation).

Return strictly valid JSON:
{
  "title": "Film title in ${targetLangLabel}",
  "logline": "1-sentence film summary in ${targetLangLabel}",
  "eraRealm": "ancient_khmer" | "celestial_heaven" | "chinese_palace" | "alen_future" | "nightclub_edm" | "modern_urban",
  "characterContinuityBible": "Consistent character face/hair/outfit description locked across all scenes",
  "globalSetConsistencyNote": "Consistent world, architecture, and color-grade continuity rule",
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Short scene title in ${targetLangLabel}",
      "location": "Set location description",
      "timeOfDay": "Dawn / Noon / Dusk / Night / Storm",
      "lightingSetup": "Director lighting setup e.g. Golden key light + cool teal rim",
      "compositionFraming": "e.g. Wide Establishing 24mm / Medium Close-Up 50mm / Low-Angle Hero",
      "cameraMovement": "dolly_in" | "pan_left" | "pan_right" | "crane_up" | "handheld_track",
      "characterId": "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok" | "narrator",
      "characterNameDisplay": "Character name in ${targetLangLabel}",
      "actionDescription": "Visual action occurring in this scene in ${targetLangLabel}",
      "narrationVoiceoverText": "Substantive spoken narration or dialogue line in ${targetLangLabel}",
      "durationSec": 6,
      "paletteHexes": ["#0EA5E9", "#F59E0B", "#0F172A"],
      "continuitySeedNote": "Same costume & visual anchor carried from previous scene"
    }
  ]
}`;

      const userContents = `Break down this story into ${safeCount} progressive cinema scenes:
- Art Style: ${artStyle}
- Lighting Preference: ${lightingMode}
- Quality Mode: ${qualityMode}
- Output Language: ${targetLangLabel}
- Story Input:
"""
${cleanStory.slice(0, 12000)}
"""`;

      const safeHex = (v: unknown, fb: string) =>
        /^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : fb;

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: "ajika_breakdown",
          systemInstruction,
          contents: userContents,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 32000,
          contextLabel: "AJIKA 5-Step Breakdown"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
        const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
        if (rawScenes.length === 0) {
          throw new Error("AJIKA AI returned no scenes");
        }

        const normalizedScenes = rawScenes.slice(0, 8).map((s: any, idx: number) => {
          const pal = Array.isArray(s?.paletteHexes) ? s.paletteHexes : [];
          return {
            id: `ajika-sc-${Date.now()}-${idx + 1}`,
            sceneNumber: Number(s?.sceneNumber) || idx + 1,
            title: String(s?.title || `Scene ${idx + 1}`),
            location: String(s?.location || "Cinema Set"),
            timeOfDay: String(s?.timeOfDay || "Golden Hour"),
            lightingSetup: String(s?.lightingSetup || "Key 3400K Warm + Cool Rim"),
            compositionFraming: String(s?.compositionFraming || "Cinematic Medium Shot 35mm"),
            cameraMovement: validCams.has(s?.cameraMovement)
              ? s.cameraMovement
              : idx % 2 === 0
                ? "dolly_in"
                : "pan_right",
            characterId: validChars.has(s?.characterId)
              ? s.characterId
              : idx === 0
                ? "narrator"
                : idx % 2 === 1
                  ? "sreymom"
                  : "piseth",
            characterNameDisplay: String(s?.characterNameDisplay || "Narrator"),
            actionDescription: String(s?.actionDescription || cleanStory.slice(0, 120)),
            narrationVoiceoverText: String(s?.narrationVoiceoverText || cleanStory.slice(0, 140)),
            durationSec: Math.max(4, Math.min(18, Number(s?.durationSec) || 6)),
            paletteHexes: [
              safeHex(pal[0], "#22D3EE"),
              safeHex(pal[1], "#F59E0B"),
              safeHex(pal[2], "#0B152C")
            ] as [string, string, string],
            continuitySeedNote: String(s?.continuitySeedNote || "Locked character & lighting continuity")
          };
        });

        res.json({
          title: String(parsed.title || "AJIKA AI Film"),
          logline: String(parsed.logline || cleanStory.slice(0, 160)),
          artStyle,
          outputLanguage,
          eraRealm: validRealms.has(parsed.eraRealm) ? parsed.eraRealm : "modern_urban",
          characterContinuityBible: String(
            parsed.characterContinuityBible || "Consistent character look, wardrobe, and color grade"
          ),
          globalSetConsistencyNote: String(
            parsed.globalSetConsistencyNote || "Seamless visual continuity across all scenes"
          ),
          scenes: normalizedScenes,
          _aiMeta: {
            requestedEngine: aiResult.requestedEngine,
            resolvedEngine: aiResult.resolvedEngine,
            liveBackendModel: aiResult.liveBackendModel,
            providerMode: aiResult.providerMode,
            latencyMs: aiResult.latencyMs
          }
        });
      } catch (aiErr: any) {
        console.error("AJIKA Breakdown AI error:", aiErr?.message || aiErr);
        const status = isQuotaOrUnavailableError(aiErr) ? 429 : 502;
        res.status(status).json({
          error: "AJIKA breakdown failed",
          message: `មិនអាចបំបែកសាច់រឿងដោយ AI បានទេ៖ ${aiErr?.message || "AI service error"}`
        });
      }
    } catch (err: any) {
      console.error("AJIKA Breakdown Error:", err);
      res.status(500).json({
        error: "Failed to break down story into AJIKA scenes",
        message: err?.message || String(err)
      });
    }
  });

  // Auto-Sync AI Dubbing: matches Khmer neural voice character to scene dialogue & flags lines needing emotion re-recording
  app.post("/api/ai/auto-sync-dubbing", async (req: Request, res: Response) => {
    try {
      const {
        scenes = [],
        storyTitle = "",
        eraRealm = "auto",
        selectedModel = "auto"
      } = req.body || {};

      if (!Array.isArray(scenes) || scenes.length === 0) {
        res.status(400).json({ error: "Scenes array is required" });
        return;
      }

      const VALID_CHARS: Record<
        string,
        { voiceShortName: string; defaultRate: string; defaultPitch: string; khmerName: string }
      > = {
        sreymom: { voiceShortName: "km-KH-SreymomNeural", defaultRate: "+0%", defaultPitch: "+0Hz", khmerName: "ស្រីមុំ" },
        piseth: { voiceShortName: "km-KH-PisethNeural", defaultRate: "+0%", defaultPitch: "+0Hz", khmerName: "ពិសិដ្ឋ" },
        kolap: { voiceShortName: "km-KH-SreymomNeural", defaultRate: "+8%", defaultPitch: "+12Hz", khmerName: "កុលាប" },
        dara: { voiceShortName: "km-KH-PisethNeural", defaultRate: "+10%", defaultPitch: "+8Hz", khmerName: "តារា" },
        ta_sok: { voiceShortName: "km-KH-PisethNeural", defaultRate: "-10%", defaultPitch: "-24Hz", khmerName: "លោកតាសុខ" },
        narrator: { voiceShortName: "km-KH-PisethNeural", defaultRate: "-5%", defaultPitch: "-8Hz", khmerName: "អ្នកនិទានរឿង" }
      };

      const EMOTION_PROSODY: Record<string, { rate: string; pitch: string }> = {
        ស្ងប់ស្ងាត់: { rate: "-2%", pitch: "+0Hz" },
        សប្បាយរីករាយ: { rate: "+10%", pitch: "+12Hz" },
        សោកសៅ: { rate: "-12%", pitch: "-10Hz" },
        ខឹង: { rate: "+12%", pitch: "+8Hz" },
        អាថ៌កំបាំង: { rate: "-8%", pitch: "-12Hz" },
        ភ័យខ្លាច: { rate: "+14%", pitch: "+14Hz" },
        សង្ឃឹម: { rate: "+4%", pitch: "+6Hz" },
        ម៉ឺងម៉ាត់: { rate: "+2%", pitch: "-6Hz" },
        ក្លាហាន: { rate: "+8%", pitch: "+4Hz" }
      };

      const inferEmotionFallback = (text: string): string => {
        if (/(យំ|សោកសៅ|ឈឺចាប់|អាណិត|ស្រក់ទឹកភ្នែក|បែកបាក់|ស្លាប់|លា|sad|cry|tears|sorrow|grief)/i.test(text)) return "សោកសៅ";
        if (/(ខឹង|ឆ្កួត|កុំប៉ះ|អាក្រក់|សងសឹក|angry|furious|rage|stop)/i.test(text)) return "ខឹង";
        if (/(ភ័យ|ខ្លាច|រត់|ជួយផង|គ្រោះថ្នាក់|scared|fear|danger|help)/i.test(text)) return "ភ័យខ្លាច";
        if (/(ក្លាហាន|ប្រយុទ្ធ|តស៊ូ|ជ័យជម្នះ|ការពារ|brave|fight|hero|defend|victory)/i.test(text)) return "ក្លាហាន";
        if (/(សប្បាយ|រីករាយ|សើច|អរគុណ|ស្រស់ស្អាត|happy|joy|wonderful|celebrate)/i.test(text)) return "សប្បាយរីករាយ";
        if (/(អាថ៌កំបាំង|រាត្រី|ងងឹត|ខ្សឹប|mystery|shadow|secret|night)/i.test(text)) return "អាថ៌កំបាំង";
        if (/(ប្រយ័ត្ន|បញ្ជា|ដាច់ខាត|serious|command|must)/i.test(text)) return "ម៉ឺងម៉ាត់";
        if (/(សង្ឃឹម|ពន្លឺ|ថ្ងៃស្អែក|hope|dawn|shine)/i.test(text)) return "សង្ឃឹម";
        return "ស្ងប់ស្ងាត់";
      };

      const inferCharacterFallback = (text: string, currentCharId: string): string => {
        if (/(លោកតា|ចៅៗ|កូនចៅ|អាត្មា|បុរាណ|wise|elder|grandchild)/i.test(text)) return "ta_sok";
        if (/(អូន|ស្រី|ម៉ែ|ព្រះនាង|នាង|nang|princess|sister)/i.test(text)) {
          return /(ក្មេង|សប្បាយ|បងស្រី|ផ្កា|little|cheerful)/i.test(text) ? "kolap" : "sreymom";
        }
        if (/(ខ្ញុំបាទ|បងប្រុស|ព្រះអង្គ|កំលោះ|វីរបុរស|prince|hero)/i.test(text)) return "piseth";
        if (/(នៅពេល|ថ្ងៃមួយ|រាត្រី|កាលពី|ដំណើរ|meanwhile|long ago|in the)/i.test(text)) return "narrator";
        return VALID_CHARS[currentCharId] ? currentCharId : "narrator";
      };

      const buildFallbackResults = () =>
        scenes.map((s: any, idx: number) => {
          const text = String(s?.text || "").trim();
          const currentCharId = VALID_CHARS[String(s?.characterId || "")]
            ? String(s.characterId)
            : "narrator";
          const currentEmotion = String(s?.emotion || "ស្ងប់ស្ងាត់").trim();
          const matchedCharId = inferCharacterFallback(text, currentCharId);
          const charCfg = VALID_CHARS[matchedCharId] || VALID_CHARS.narrator;
          const inferredEmotion = inferEmotionFallback(text);
          const hasAudioAlready = Boolean(s?.hasAudio);
          const isEmotionConflict =
            inferredEmotion !== "ស្ងប់ស្ងាត់" && inferredEmotion !== currentEmotion;
          const isEditedAfterAudio = Boolean(s?.editedAfterAudio);
          const needsEmotionRerecord = isEmotionConflict || isEditedAfterAudio;
          const targetEmotion = isEmotionConflict ? inferredEmotion : currentEmotion;
          const emoProsody = EMOTION_PROSODY[targetEmotion];
          const suggestedRate = emoProsody?.rate || charCfg.defaultRate;
          const suggestedPitch = matchedCharId === "ta_sok" ? "-24Hz" : emoProsody?.pitch || charCfg.defaultPitch;

          const reasons: string[] = [];
          if (matchedCharId !== currentCharId) {
            reasons.push(`ប្តូរសំឡេងតួអង្គទៅ "${charCfg.khmerName}" (${charCfg.voiceShortName}) ឲ្យស៊ីនឹងពាក្យសន្ទនា`);
          }
          if (isEmotionConflict) {
            reasons.push(
              `ឈុតទី ${idx + 1} មានអត្ថន័យ "${inferredEmotion}" ខុសពីអារម្មណ៍ "${currentEmotion}" ដែលបានជ្រើស — គួរថតសំឡេងអារម្មណ៍ឡើងវិញ`
            );
          } else if (isEditedAfterAudio) {
            reasons.push(`អត្ថបទ ឬអារម្មណ៍ត្រូវបានកែប្រែបន្ទាប់ពីថត — គួរថតសំឡេងឡើងវិញ`);
          } else if (!hasAudioAlready) {
            reasons.push(`ផ្គូផ្គងសំឡេង "${charCfg.khmerName}" រួចរាល់`);
          } else {
            reasons.push(`សំឡេង និងអារម្មណ៍ "${currentEmotion}" ស៊ីគ្នាល្អឥតខ្ចោះ`);
          }

          return {
            sceneId: String(s?.id || `scene-${idx}`),
            matchedCharacterId: matchedCharId,
            matchedVoiceShortName: charCfg.voiceShortName,
            suggestedRate,
            suggestedPitch,
            characterChanged: matchedCharId !== currentCharId,
            needsEmotionRerecord,
            recommendedEmotion: targetEmotion,
            reasonKhmer: reasons.join(" • ")
          };
        });

      const ai = getGeminiClient();
      if (!ai) {
        res.json({ results: buildFallbackResults() });
        return;
      }

      const systemInstruction = `You are a Khmer Neural Voice Casting & Emotion Dubbing Director for J.K StudioAi.
Analyze each dialogue scene and match the optimal Khmer neural voice character, prosody, and detect if emotion re-recording is needed.

Available Khmer Neural Voice Characters:
- "sreymom" (km-KH-SreymomNeural): Female lead, gentle heroine, princess, emotional drama
- "piseth" (km-KH-PisethNeural): Male lead, strong hero, warrior, serious lead
- "kolap" (km-KH-SreymomNeural +8% +12Hz): Cheerful young girl, lively sister, bright tone
- "dara" (km-KH-PisethNeural +10% +8Hz): Energetic young man, upbeat friend
- "ta_sok" (km-KH-PisethNeural -10% -24Hz): Wise elderly grandfather, monk, deep authority
- "narrator" (km-KH-PisethNeural -5% -8Hz): Calm cinematic narrator describing scenes/time

Available Emotion Labels (ONLY choose from these exact strings):
"ស្ងប់ស្ងាត់", "សប្បាយរីករាយ", "សោកសៅ", "ខឹង", "អាថ៌កំបាំង", "ភ័យខ្លាច", "សង្ឃឹម", "ម៉ឺងម៉ាត់", "ក្លាហាន"

Rules:
1. For "matchedCharacterId": Keep the scene's current characterId if it fits the dialogue speaker well; switch ONLY if dialogue clearly belongs to narrator vs male vs female vs elder (e.g. third-person description -> narrator, elder speech -> ta_sok, female speaker -> sreymom/kolap).
2. For "needsEmotionRerecord": Set true IF the emotional tone expressed inside "text" (crying, anger, fear, excitement, heroism, mystery) mismatches the scene's current "emotion", OR if "editedAfterAudio" is true, OR if current "emotion" is flat "ស្ងប់ស្ងាត់" on a clearly emotional exclamation/line.
3. Keep "reasonKhmer" crisp and natural in Khmer (1 sentence).
4. Return STRICTLY valid JSON:
{
  "results": [
    {
      "sceneId": "exact scene id",
      "matchedCharacterId": "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok" | "narrator",
      "suggestedRate": "+0%",
      "suggestedPitch": "+0Hz",
      "needsEmotionRerecord": true | false,
      "recommendedEmotion": "exact emotion string from list above",
      "reasonKhmer": "Concise Khmer explanation"
    }
  ]
}`;

      const scenePayload = scenes.slice(0, 24).map((s: any, idx: number) => ({
        index: idx + 1,
        sceneId: String(s?.id || `scene-${idx}`),
        currentCharacterId: String(s?.characterId || "narrator"),
        currentEmotion: String(s?.emotion || "ស្ងប់ស្ងាត់"),
        hasAudio: Boolean(s?.hasAudio),
        editedAfterAudio: Boolean(s?.editedAfterAudio),
        text: String(s?.text || "").slice(0, 400)
      }));

      const userPrompt = `Story Title: "${storyTitle}" | Era: "${eraRealm}"
Analyze and auto-sync Khmer neural voice dubbing for these ${scenePayload.length} scenes:
${JSON.stringify(scenePayload, null, 2)}`;

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: "auto_sync_dubbing",
          systemInstruction,
          contents: userPrompt,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 24000,
          contextLabel: "Auto-Sync AI Dubbing"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const aiRows: any[] = Array.isArray(parsed?.results) ? parsed.results : [];
        const fallbackRows = buildFallbackResults();

        const normalizedResults = scenes.map((s: any, idx: number) => {
          const sid = String(s?.id || `scene-${idx}`);
          const aiRow = aiRows.find((r) => String(r?.sceneId) === sid) || aiRows[idx];
          const fb = fallbackRows[idx];
          if (!aiRow) return fb;

          const matchedCharId = VALID_CHARS[String(aiRow.matchedCharacterId || "")]
            ? String(aiRow.matchedCharacterId)
            : fb.matchedCharacterId;
          const charCfg = VALID_CHARS[matchedCharId] || VALID_CHARS.narrator;
          const currentCharId = String(s?.characterId || "narrator");
          const recommendedEmotion = EMOTION_PROSODY[String(aiRow.recommendedEmotion || "")]
            ? String(aiRow.recommendedEmotion)
            : fb.recommendedEmotion;
          const safeRate = /^[+-]?\d+%$/.test(String(aiRow.suggestedRate || "").trim())
            ? String(aiRow.suggestedRate).trim()
            : fb.suggestedRate;
          const safePitch = /^[+-]?\d+Hz$/i.test(String(aiRow.suggestedPitch || "").trim())
            ? String(aiRow.suggestedPitch).trim()
            : fb.suggestedPitch;
          const needsEmotionRerecord =
            Boolean(aiRow.needsEmotionRerecord) || Boolean(s?.editedAfterAudio);

          return {
            sceneId: sid,
            matchedCharacterId: matchedCharId,
            matchedVoiceShortName: charCfg.voiceShortName,
            suggestedRate: safeRate,
            suggestedPitch: safePitch,
            characterChanged: matchedCharId !== currentCharId,
            needsEmotionRerecord,
            recommendedEmotion,
            reasonKhmer: String(aiRow.reasonKhmer || fb.reasonKhmer)
          };
        });

        res.json({
          results: normalizedResults,
          _aiMeta: {
            requestedEngine: aiResult.requestedEngine,
            resolvedEngine: aiResult.resolvedEngine,
            liveBackendModel: aiResult.liveBackendModel,
            providerMode: aiResult.providerMode,
            latencyMs: aiResult.latencyMs
          }
        });
      } catch (aiErr) {
        console.warn("Auto-Sync Dubbing AI fallback:", aiErr);
        res.json({ results: buildFallbackResults() });
      }
    } catch (err: any) {
      console.error("Auto-Sync AI Dubbing Error:", err);
      res.status(500).json({
        error: "Auto-Sync AI Dubbing failed",
        message: err?.message || String(err)
      });
    }
  });

  // =========================================================================
  // J.K StudioAi Multi-Platform Video & Drama Downloader Endpoints
  // =========================================================================
  interface DownloaderCatalogEntry {
    id: string;
    platform: "hongguo" | "reelshort" | "kuaikaw" | "mydrama" | "wetv" | "web";
    title: string;
    khmerTitle: string;
    contentType: "live_action" | "comic" | "ai_drama" | "rankings";
    genres: string[];
    totalEpisodes: number;
    quality: "4K" | "Full HD" | "HD";
    rating: string;
    accentColor: string;
    secondaryColor: string;
    sourceUrl: string;
    synopsisKhmer: string;
  }

  const DOWNLOADER_CATALOG: DownloaderCatalogEntry[] = [
    {
      id: "hg-8001",
      platform: "hongguo",
      title: "东北婆婆，笑护全家",
      khmerTitle: "ម្តាយក្មេកកំពូលចិត្តល្អ ការពារគ្រួសារទាំងមូល",
      contentType: "live_action",
      genres: ["Family", "Comedy", "Romance"],
      totalEpisodes: 80,
      quality: "Full HD",
      rating: "9.8",
      accentColor: "#F97316",
      secondaryColor: "#F43F5E",
      sourceUrl: "https://hongguo.app/series/hg-8001",
      synopsisKhmer: "រឿងគ្រួសារកំប្លែង និងមនោសញ្ចេតនាកក់ក្តៅ កម្រិត Full HD 80 ភាគពេញ។"
    },
    {
      id: "hg-8002",
      platform: "hongguo",
      title: "家有五女，穿越来的他连夜搞事业啦",
      khmerTitle: "ឆ្លងភពមកសម័យបុរាណ កសាងមុខជំនួញជួយកូនស្រីទាំង ៥",
      contentType: "live_action",
      genres: ["Period", "Comeback", "Family"],
      totalEpisodes: 1000,
      quality: "Full HD",
      rating: "9.9",
      accentColor: "#EAB308",
      secondaryColor: "#EF4444",
      sourceUrl: "https://hongguo.app/series/hg-8002",
      synopsisKhmer: "សាច់រឿងឆ្លងភពកសាងជីវភាពថ្មី កម្រិត Full HD ដល់ 1000 ភាគ។"
    },
    {
      id: "hg-8003",
      platform: "hongguo",
      title: "我本是魔之阴阳魔帝",
      khmerTitle: "អធិរាជមន្តអាគម យីន-យ៉ាង ត្រឡប់មកវិញ",
      contentType: "ai_drama",
      genres: ["Fantasy", "Action & Adventure", "Legend"],
      totalEpisodes: 1000,
      quality: "4K",
      rating: "9.7",
      accentColor: "#DC2626",
      secondaryColor: "#7C3AED",
      sourceUrl: "https://hongguo.app/series/hg-8003",
      synopsisKhmer: "រឿង AI Drama កំពូលយុទ្ធសិល្ប៍ និងពិភពវេទមន្តកម្រិត 4K។"
    },
    {
      id: "hg-8004",
      platform: "hongguo",
      title: "我乃京师第一纨绔",
      khmerTitle: "កំពូលអ្នកប្រយុទ្ធប្រចាំរាជធានីបុរាណ",
      contentType: "rankings",
      genres: ["Period", "Action & Adventure", "Romance"],
      totalEpisodes: 999,
      quality: "Full HD",
      rating: "9.8",
      accentColor: "#F59E0B",
      secondaryColor: "#06B6D4",
      sourceUrl: "https://hongguo.app/series/hg-8004",
      synopsisKhmer: "ជាប់ចំណាត់ថ្នាក់លេខ ១ ប្រចាំសប្តាហ៍ ប្រភេទរឿងភាគបុរាណកម្រិត Full HD។"
    },
    {
      id: "hg-8005",
      platform: "hongguo",
      title: "他的生理性喜欢",
      khmerTitle: "ស្នេហាពិតមិនអាចប្រកែកបាន",
      contentType: "live_action",
      genres: ["Romance", "Urban", "Youth"],
      totalEpisodes: 85,
      quality: "Full HD",
      rating: "9.6",
      accentColor: "#EC4899",
      secondaryColor: "#8B5CF6",
      sourceUrl: "https://hongguo.app/series/hg-8005",
      synopsisKhmer: "រឿងស្នេហាទីក្រុងទំនើប រ៉ូមែនទិកកម្រិត Full HD 85 ភាគ។"
    },
    {
      id: "hg-8006",
      platform: "hongguo",
      title: "我只想找死，却被奉为九州战神了",
      khmerTitle: "អ្នកចម្បាំងទេវកថា ៩ តំបន់",
      contentType: "comic",
      genres: ["Fantasy", "Supernatural", "Action & Adventure"],
      totalEpisodes: 852,
      quality: "Full HD",
      rating: "9.5",
      accentColor: "#0EA5E9",
      secondaryColor: "#F59E0B",
      sourceUrl: "https://hongguo.app/series/hg-8006",
      synopsisKhmer: "តុក្កតាគំនូរជីវចល 3D បែបប្រយុទ្ធវេទមន្តពេញនិយម។"
    },
    {
      id: "hg-8007",
      platform: "hongguo",
      title: "末世降临，我是末日生存方案供应商",
      khmerTitle: "ពិភពអនាគត និងផែនការរស់រានមានជីវិត",
      contentType: "ai_drama",
      genres: ["Sci-Fi", "Thriller", "Disaster"],
      totalEpisodes: 700,
      quality: "4K",
      rating: "9.6",
      accentColor: "#06B6D4",
      secondaryColor: "#EC4899",
      sourceUrl: "https://hongguo.app/series/hg-8007",
      synopsisKhmer: "រឿងវិទ្យាសាស្ត្រអនាគត Sci-Fi ភ្លឺច្បាស់កម្រិត 4K។"
    },
    {
      id: "hg-8008",
      platform: "hongguo",
      title: "步步登阶",
      khmerTitle: "ឈានជើងម្តងមួយជំហានឆ្ពោះទៅកំពូល",
      contentType: "rankings",
      genres: ["Growth", "Urban", "Drama"],
      totalEpisodes: 103,
      quality: "Full HD",
      rating: "9.4",
      accentColor: "#10B981",
      secondaryColor: "#F59E0B",
      sourceUrl: "https://hongguo.app/series/hg-8008",
      synopsisKhmer: "រឿងតស៊ូជីវិត និងអាជីវកម្មកម្រិត Full HD។"
    },
    {
      id: "rs-2001",
      platform: "reelshort",
      title: "The Billionaire's Secret Bride",
      khmerTitle: "កូនក្រមុំសម្ងាត់របស់មហាសេដ្ឋី",
      contentType: "live_action",
      genres: ["Romance", "Urban", "Drama"],
      totalEpisodes: 72,
      quality: "Full HD",
      rating: "9.8",
      accentColor: "#F43F5E",
      secondaryColor: "#A855F7",
      sourceUrl: "https://www.reelshort.com/series/rs-2001",
      synopsisKhmer: "ReelShort Top Hit — រឿងស្នេហាក្រុមហ៊ុនមហាសេដ្ឋី 72 ភាគ។"
    },
    {
      id: "rs-2002",
      platform: "reelshort",
      title: "Return of the Dragon Sovereign",
      khmerTitle: "ការត្រឡប់មកវិញរបស់ស្តេចនាគ",
      contentType: "rankings",
      genres: ["Action & Adventure", "Comeback", "Urban"],
      totalEpisodes: 90,
      quality: "4K",
      rating: "9.9",
      accentColor: "#F59E0B",
      secondaryColor: "#0EA5E9",
      sourceUrl: "https://www.reelshort.com/series/rs-2002",
      synopsisKhmer: "ឈុតឆាកវាយប្រហារ និងសងសឹកដ៏ជក់ចិត្ត កម្រិត 4K។"
    },
    {
      id: "kk-3001",
      platform: "kuaikaw",
      title: "凤归朝：女帝归来",
      khmerTitle: "ព្រះមហាក្សត្រិយានីហង្សមាសត្រឡប់រាជ្យ",
      contentType: "live_action",
      genres: ["Period", "Legend", "Comeback"],
      totalEpisodes: 64,
      quality: "Full HD",
      rating: "9.7",
      accentColor: "#F59E0B",
      secondaryColor: "#EC4899",
      sourceUrl: "https://kuaikaw.tv/series/kk-3001",
      synopsisKhmer: "រឿងភាគបុរាណរាជវាំង 64 ភាគច្បាស់ត្រជាក់ភ្នែក។"
    },
    {
      id: "md-4001",
      platform: "mydrama",
      title: "Midnight Neon Heartbeat",
      khmerTitle: "ចង្វាក់បេះដូងរាត្រី Neon",
      contentType: "ai_drama",
      genres: ["Romance", "Youth", "Sci-Fi"],
      totalEpisodes: 48,
      quality: "Full HD",
      rating: "9.5",
      accentColor: "#8B5CF6",
      secondaryColor: "#22D3EE",
      sourceUrl: "https://mydrama.app/series/md-4001",
      synopsisKhmer: "MyDrama Exclusive រឿងស្នេហាយុវវ័យនាទីក្រុងអនាគត។"
    },
    {
      id: "wt-5001",
      platform: "wetv",
      title: "Starlight Over Angkor & Yangtze",
      khmerTitle: "ពន្លឺផ្កាយលើប្រាង្គប្រាសាទ",
      contentType: "rankings",
      genres: ["Fantasy", "Romance", "Period"],
      totalEpisodes: 40,
      quality: "4K",
      rating: "9.9",
      accentColor: "#22D3EE",
      secondaryColor: "#F59E0B",
      sourceUrl: "https://wetv.vip/en/play/wt-5001",
      synopsisKhmer: "WeTV 4K Ultra HD ភាពយន្តភាគបុរាណផ្សងព្រេង 40 ភាគ។"
    },
    {
      id: "wb-6001",
      platform: "web",
      title: "Universal Direct Link Extractor",
      khmerTitle: "ប្រភព 20+ Web Sources (MP4 / WebM / HLS)",
      contentType: "live_action",
      genres: ["Drama", "Action & Adventure", "Comedy"],
      totalEpisodes: 25,
      quality: "Full HD",
      rating: "9.6",
      accentColor: "#06B6D4",
      secondaryColor: "#10B981",
      sourceUrl: "https://media.example.org/watch/wb-6001",
      synopsisKhmer: "ទាញយកដោយផ្ទាល់ពី Link វីដេអូ MP4, WebM ឬគេហទំព័រជាង 20+។"
    }
  ];

  const isSafePublicHttpUrl = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const host = parsed.hostname.toLowerCase();
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        host.endsWith(".local")
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  app.get("/api/downloader/catalog", (req, res) => {
    const platform = String(req.query.platform || "all").toLowerCase();
    const contentType = String(req.query.contentType || "all").toLowerCase();
    const genre = String(req.query.genre || "All").trim();
    const q = String(req.query.q || "").trim().toLowerCase();

    const filtered = DOWNLOADER_CATALOG.filter((item) => {
      if (platform !== "all" && item.platform !== platform) return false;
      if (contentType !== "all" && item.contentType !== contentType) return false;
      if (genre && genre.toLowerCase() !== "all" && genre.toLowerCase() !== "all dramas") {
        if (!item.genres.some((g) => g.toLowerCase().includes(genre.toLowerCase()))) return false;
      }
      if (q) {
        const hay = `${item.id} ${item.title} ${item.khmerTitle} ${item.genres.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({
      items: filtered,
      total: filtered.length
    });
  });

  app.post("/api/downloader/resolve", async (req, res) => {
    try {
      const { urlOrId = "", platform = "hongguo" } = req.body || {};
      const input = String(urlOrId).trim();
      if (!input) {
        res.status(400).json({ error: "សូមបញ្ចូល Series ID ឬ URL Link ជាមុនសិន" });
        return;
      }

      // Check catalog match first (by ID or title fragment)
      const matched = DOWNLOADER_CATALOG.find(
        (d) =>
          d.id.toLowerCase() === input.toLowerCase() ||
          d.sourceUrl.toLowerCase() === input.toLowerCase() ||
          d.title.toLowerCase().includes(input.toLowerCase()) ||
          d.khmerTitle.toLowerCase().includes(input.toLowerCase())
      );

      if (matched) {
        res.json({
          resolved: true,
          series: matched,
          directMediaUrl: null
        });
        return;
      }

      // If user pasted an external http(s) URL, inspect metadata safely on server
      if (/^https?:\/\//i.test(input) && isSafePublicHttpUrl(input)) {
        const isDirectMedia = /\.(mp4|webm|m4v|mov|mp3|wav|ogg)(\?|$)/i.test(input);
        if (isDirectMedia) {
          const urlName = decodeURIComponent(input.split("/").pop()?.split("?")[0] || "Direct_Video.mp4");
          res.json({
            resolved: true,
            directMediaUrl: input,
            series: {
              id: `direct-${Date.now()}`,
              platform: platform as DownloaderCatalogEntry["platform"],
              title: urlName,
              khmerTitle: urlName,
              contentType: "live_action",
              genres: ["Direct Video"],
              totalEpisodes: 1,
              quality: "Full HD",
              rating: "10.0",
              accentColor: "#22D3EE",
              secondaryColor: "#8B5CF6",
              sourceUrl: input,
              synopsisKhmer: "វីដេអូផ្ទាល់ពី URL Link — រួចរាល់សម្រាប់ទាញយក ឬបញ្ជូនចូល Pro Editor!"
            }
          });
          return;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        try {
          const pageResp = await fetch(input, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; JKStudioAiBot/1.0)"
            }
          });
          clearTimeout(timer);

          const ctype = pageResp.headers.get("content-type") || "";
          if (ctype.startsWith("video/") || ctype.startsWith("audio/")) {
            res.json({
              resolved: true,
              directMediaUrl: input,
              series: {
                id: `media-${Date.now()}`,
                platform: platform as DownloaderCatalogEntry["platform"],
                title: input.split("/").pop()?.split("?")[0] || "Stream Video",
                khmerTitle: "វីដេអូពីតំណភ្ជាប់ផ្ទាល់",
                contentType: "live_action",
                genres: ["Direct Stream"],
                totalEpisodes: 1,
                quality: "Full HD",
                rating: "10.0",
                accentColor: "#22D3EE",
                secondaryColor: "#EC4899",
                sourceUrl: input,
                synopsisKhmer: "រកឃើញ Stream វីដេអូដោយផ្ទាល់ពី Link!"
              }
            });
            return;
          }

          const html = (await pageResp.text()).slice(0, 120000);
          const extractMeta = (regex: RegExp) => {
            const m = html.match(regex);
            return m ? m[1].trim() : "";
          };
          const title =
            extractMeta(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
            extractMeta(/<title[^>]*>([^<]+)<\/title>/i) ||
            input;
          const ogImage =
            extractMeta(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || "";
          const ogVideo =
            extractMeta(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) ||
            extractMeta(/<video[^>]+src=["']([^"']+)["']/i) ||
            extractMeta(/<source[^>]+src=["']([^"']+)["']/i) ||
            "";
          const description =
            extractMeta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
            extractMeta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
            "ទិន្នន័យរឿងត្រូវបានទាញចេញពី Link ដោយជោគជ័យ។";

          const resolvedVideoUrl =
            ogVideo && /^https?:\/\//i.test(ogVideo) && isSafePublicHttpUrl(ogVideo) ? ogVideo : null;

          res.json({
            resolved: true,
            directMediaUrl: resolvedVideoUrl,
            thumbnailUrl: ogImage && /^https?:\/\//i.test(ogImage) ? ogImage : null,
            series: {
              id: `link-${Date.now()}`,
              platform: platform as DownloaderCatalogEntry["platform"],
              title,
              khmerTitle: title,
              contentType: "live_action",
              genres: ["Web Source"],
              totalEpisodes: 12,
              quality: "Full HD",
              rating: "9.7",
              accentColor: "#06B6D4",
              secondaryColor: "#A855F7",
              sourceUrl: input,
              synopsisKhmer: description
            }
          });
          return;
        } catch {
          clearTimeout(timer);
        }
      }

      // Fallback structured resolved entry for custom Series ID
      res.json({
        resolved: true,
        directMediaUrl: null,
        series: {
          id: input.slice(0, 32),
          platform: platform as DownloaderCatalogEntry["platform"],
          title: `Series ${input}`,
          khmerTitle: `រឿងភាគលេខសម្គាល់ ${input}`,
          contentType: "live_action",
          genres: ["Drama", "Romance"],
          totalEpisodes: 60,
          quality: "Full HD",
          rating: "9.6",
          accentColor: "#F97316",
          secondaryColor: "#22D3EE",
          sourceUrl: /^https?:\/\//i.test(input) ? input : `https://hongguo.app/series/${encodeURIComponent(input)}`,
          synopsisKhmer: "បានស្វែងរកឃើញ Series ID រួចរាល់ — ជ្រើសរើសភាគខាងក្រោមដើម្បីទាញយក ឬបញ្ចូលកាត់ត។"
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to resolve link" });
    }
  });

  app.get("/api/downloader/proxy-media", async (req, res) => {
    try {
      const targetUrl = String(req.query.url || "");
      if (!targetUrl || !isSafePublicHttpUrl(targetUrl)) {
        res.status(400).json({ error: "Invalid media URL" });
        return;
      }
      const upstream = await fetch(targetUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; JKStudioAiBot/1.0)" }
      });
      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({ error: "Upstream media unavailable" });
        return;
      }
      const contentType = upstream.headers.get("content-type") || "video/mp4";
      res.setHeader("Content-Type", contentType);
      const filename = String(req.query.filename || "jk_studio_video.mp4").replace(/[^a-zA-Z0-9._-]/g, "_");
      if (req.query.download === "1") {
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Proxy download failed" });
    }
  });

  // =========================================================================
  // LOCAL AI CINEMA ENGINE PROXY (Strictly confined to 127.0.0.1 / localhost)
  // =========================================================================
  const validateLocalAiEndpoint = (rawUrl: string): string | null => {
    try {
      const parsed = new URL(String(rawUrl || "").trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      if (parsed.username || parsed.password) return null;
      const host = parsed.hostname.toLowerCase();
      if (host !== "127.0.0.1" && host !== "localhost") return null;
      const portNum = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
      if (!Number.isInteger(portNum) || portNum < 1024 || portNum > 65535) return null;
      return parsed.origin;
    } catch {
      return null;
    }
  };

  const sanitizeComfyFileParam = (value: unknown, fallback: string): string => {
    const cleaned = String(value || "")
      .replace(/\.\./g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    return cleaned.slice(0, 120) || fallback;
  };

  app.post("/api/local-ai/ping", async (req, res) => {
    const comfyOrigin = validateLocalAiEndpoint(req.body?.comfyUrl || "http://127.0.0.1:8188");
    const f5Origin = validateLocalAiEndpoint(req.body?.f5TtsUrl || "http://127.0.0.1:7860");
    const xttsOrigin = validateLocalAiEndpoint(req.body?.xttsUrl || "http://127.0.0.1:8020");

    const checkComfy = async () => {
      if (!comfyOrigin) {
        return { online: false, error: "Only localhost / 127.0.0.1 endpoints allowed" };
      }
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1600);
      try {
        const r = await fetch(`${comfyOrigin}/system_stats`, { signal: ctrl.signal });
        if (!r.ok) return { online: false, error: `HTTP ${r.status}` };
        const data = (await r.json().catch(() => ({}))) as {
          devices?: Array<{ name?: string; vram_free?: number; vram_total?: number }>;
        };
        const gpu = data.devices?.[0];
        return {
          online: true,
          deviceName: gpu?.name || "Local GPU",
          vramFreeGb: gpu?.vram_free ? Number((gpu.vram_free / 1024 ** 3).toFixed(1)) : undefined,
          vramTotalGb: gpu?.vram_total ? Number((gpu.vram_total / 1024 ** 3).toFixed(1)) : undefined
        };
      } catch {
        return { online: false, error: "ComfyUI offline on loopback" };
      } finally {
        clearTimeout(t);
      }
    };

    const probeHttp = async (origin: string | null, paths: string[]) => {
      if (!origin) return false;
      for (const p of paths) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 1200);
        try {
          const r = await fetch(`${origin}${p}`, { signal: ctrl.signal });
          if (r.ok) {
            clearTimeout(t);
            return true;
          }
        } catch {
          // continue probing next path
        } finally {
          clearTimeout(t);
        }
      }
      return false;
    };

    const [comfy, f5Online, xttsOnline] = await Promise.all([
      checkComfy(),
      probeHttp(f5Origin, ["/info", "/config", "/"]),
      probeHttp(xttsOrigin, ["/speakers_list", "/docs", "/"])
    ]);

    res.json({
      comfyOnline: comfy.online,
      comfyDeviceName: comfy.deviceName,
      comfyVramFreeGb: comfy.vramFreeGb,
      comfyVramTotalGb: comfy.vramTotalGb,
      comfyError: comfy.error,
      f5TtsOnline: f5Online,
      xttsOnline
    });
  });

  app.post("/api/local-ai/comfyui/upload", async (req, res) => {
    try {
      const comfyOrigin = validateLocalAiEndpoint(req.body?.comfyUrl || "http://127.0.0.1:8188");
      if (!comfyOrigin) {
        res.status(400).json({ error: "Invalid ComfyUI loopback URL (127.0.0.1/localhost only)" });
        return;
      }

      const rawBase64 = String(req.body?.base64Data || "");
      const match = rawBase64.match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = match ? match[1] : "image/png";
      const b64Payload = match ? match[2] : rawBase64;
      if (!b64Payload) {
        res.status(400).json({ error: "Missing base64Data payload" });
        return;
      }

      const fileBuf = Buffer.from(b64Payload, "base64");
      if (fileBuf.length === 0 || fileBuf.length > 25 * 1024 * 1024) {
        res.status(413).json({ error: "Uploaded media must be between 1B and 25MB" });
        return;
      }

      const safeFilename = sanitizeComfyFileParam(req.body?.filename, "jk_studio_input.png");
      const form = new FormData();
      form.append("image", new Blob([fileBuf], { type: mimeType }), safeFilename);
      form.append("overwrite", "true");

      const upstream = await fetch(`${comfyOrigin}/upload/image`, {
        method: "POST",
        body: form
      });
      if (!upstream.ok) {
        const msg = await upstream.text().catch(() => "ComfyUI upload error");
        res.status(upstream.status).json({ error: msg.slice(0, 300) });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || "Cannot reach local ComfyUI server" });
    }
  });

  app.post("/api/local-ai/comfyui/prompt", async (req, res) => {
    try {
      const comfyOrigin = validateLocalAiEndpoint(req.body?.comfyUrl || "http://127.0.0.1:8188");
      if (!comfyOrigin) {
        res.status(400).json({ error: "Invalid ComfyUI loopback URL" });
        return;
      }
      const workflow = req.body?.prompt;
      if (!workflow || typeof workflow !== "object" || Array.isArray(workflow)) {
        res.status(400).json({ error: "Invalid ComfyUI workflow graph" });
        return;
      }

      const upstream = await fetch(`${comfyOrigin}/prompt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: workflow })
      });
      const json = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json(json);
        return;
      }
      res.json(json);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || "ComfyUI offline" });
    }
  });

  app.get("/api/local-ai/comfyui/history/:promptId", async (req, res) => {
    try {
      const comfyOrigin = validateLocalAiEndpoint(String(req.query.comfyUrl || "http://127.0.0.1:8188"));
      if (!comfyOrigin) {
        res.status(400).json({ error: "Invalid ComfyUI loopback URL" });
        return;
      }
      const promptId = String(req.params.promptId || "");
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(promptId)) {
        res.status(400).json({ error: "Invalid promptId" });
        return;
      }

      const upstream = await fetch(`${comfyOrigin}/history/${encodeURIComponent(promptId)}`);
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: "History unavailable" });
        return;
      }
      const json = await upstream.json();
      res.json(json);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || "ComfyUI history error" });
    }
  });

  app.get("/api/local-ai/comfyui/view", async (req, res) => {
    try {
      const comfyOrigin = validateLocalAiEndpoint(String(req.query.comfyUrl || "http://127.0.0.1:8188"));
      if (!comfyOrigin) {
        res.status(400).json({ error: "Invalid ComfyUI loopback URL" });
        return;
      }
      const filename = sanitizeComfyFileParam(req.query.filename, "");
      if (!filename) {
        res.status(400).json({ error: "Missing filename" });
        return;
      }
      const rawSub = String(req.query.subfolder || "").replace(/\.\./g, "");
      const subfolder = /^[a-zA-Z0-9_/-]{0,120}$/.test(rawSub) ? rawSub : "";
      const rawType = String(req.query.type || "output");
      const folderType = rawType === "input" || rawType === "temp" ? rawType : "output";

      const qs = new URLSearchParams({ filename, subfolder, type: folderType });
      const upstream = await fetch(`${comfyOrigin}/view?${qs.toString()}`);
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: "ComfyUI output file not found" });
        return;
      }
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch (err: any) {
      res.status(502).json({ error: err?.message || "ComfyUI media proxy failed" });
    }
  });

  app.post("/api/local-ai/tts", async (req, res) => {
    try {
      const engine = String(req.body?.engine || "f5_tts");
      const defaultUrl = engine === "xtts_v2" ? "http://127.0.0.1:8020" : "http://127.0.0.1:7860";
      const origin = validateLocalAiEndpoint(req.body?.endpointUrl || defaultUrl);
      if (!origin) {
        res.status(400).json({ available: false, error: "Invalid local TTS loopback URL" });
        return;
      }
      const text = String(req.body?.text || "").trim().slice(0, 2000);
      if (!text) {
        res.status(400).json({ available: false, error: "Missing text" });
        return;
      }

      const rawRefAudio = typeof req.body?.refAudioBase64 === "string" ? req.body.refAudioBase64 : "";
      const refAudioBase64 = rawRefAudio.length <= 16_000_000 ? rawRefAudio : undefined;

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const endpointPath = engine === "xtts_v2" ? "/tts_to_audio" : "/api/tts";
        const upstream = await fetch(`${origin}${endpointPath}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            text,
            language: "km",
            emotion: String(req.body?.emotion || "normal"),
            ...(refAudioBase64 ? { ref_audio_base64: refAudioBase64 } : {})
          })
        });
        clearTimeout(timer);

        const ctype = upstream.headers.get("content-type") || "";
        if (!upstream.ok || !ctype.includes("audio")) {
          res.status(503).json({ available: false, error: "Local TTS server returned non-audio response" });
          return;
        }
        res.setHeader("Content-Type", ctype);
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.send(buf);
      } catch {
        clearTimeout(timer);
        res.status(503).json({ available: false, error: "Local TTS server offline" });
      }
    } catch (err: any) {
      res.status(500).json({ available: false, error: err?.message || "Local TTS proxy error" });
    }
  });

  // =========================================================================
  // MULTI-ENGINE AI STATUS & AGENTS ASSISTANT TEAM (Safe Code Architect + App Actions)
  // =========================================================================
  const SRC_ROOT = path.resolve(process.cwd(), "src");

  const resolveSafeSrcFile = (relPath: string): string | null => {
    const cleaned = String(relPath || "")
      .trim()
      .replace(/^\/+/, "");
    if (!cleaned.startsWith("src/")) return null;
    if (!/\.(ts|tsx|css)$/i.test(cleaned)) return null;
    const resolved = path.resolve(process.cwd(), cleaned);
    if (!resolved.startsWith(SRC_ROOT + path.sep)) return null;
    return resolved;
  };

  const listSrcWorkspaceFiles = (): Array<{ path: string; bytes: number; lines: number }> => {
    const out: Array<{ path: string; bytes: number; lines: number }> = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|css)$/i.test(entry.name)) {
          const content = fs.readFileSync(full, "utf8");
          out.push({
            path: path.relative(process.cwd(), full).replace(/\\/g, "/"),
            bytes: Buffer.byteLength(content, "utf8"),
            lines: content.split("\n").length
          });
        }
      }
    };
    if (fs.existsSync(SRC_ROOT)) walk(SRC_ROOT);
    return out.sort((a, b) => a.path.localeCompare(b.path));
  };

  interface AgentCodeBackup {
    backupId: string;
    targetFile: string;
    previousContent: string;
    descriptionKhmer: string;
    timestamp: number;
  }
  const agentBackups: AgentCodeBackup[] = [];

  app.get("/api/ai/status", (_req: Request, res: Response) => {
    const missingVendorKeys: string[] = [];
    if (!process.env.ANTHROPIC_API_KEY) missingVendorKeys.push("ANTHROPIC_API_KEY");
    if (!process.env.MINIMAX_API_KEY) missingVendorKeys.push("MINIMAX_API_KEY");
    if (!process.env.KLING_API_KEY) missingVendorKeys.push("KLING_API_KEY");
    if (!process.env.SEEDANCE_API_KEY) missingVendorKeys.push("SEEDANCE_API_KEY");
    res.json({
      hasGemini: !!process.env.GEMINI_API_KEY,
      hasAnthropic: !!process.env.ANTHROPIC_API_KEY,
      hasMiniMax: !!process.env.MINIMAX_API_KEY,
      hasKling: !!process.env.KLING_API_KEY,
      hasSeedance: !!process.env.SEEDANCE_API_KEY,
      activeGeminiPrimary: "gemini-4-hydrogen",
      activeGeminiFallback: "gemini-3.5-flash-lite",
      activeTranscribeModel: "gemini-3.5-transcribe",
      activeTtsModels: ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"],
      activeLiveModel: "gemini-4-live",
      sdkVersion: "3.9.0",
      missingVendorKeys,
      healthyGeminiModels: getOrderedGeminiModels(false),
      supportedEngines: Array.from(VALID_ENGINE_IDS)
    });
  });

  app.post("/api/ai/verify-all", async (_req: Request, res: Response) => {
    const engineMeta: Array<{ id: string; name: string; taskKind: string }> = [
      { id: "auto", name: "Auto Smart AI", taskKind: "agent_chat" },
      { id: "seedance-2.5", name: "Seedance 2.5 / Jimeng", taskKind: "director_storyboard" },
      { id: "kling-4.0", name: "Kling 4.0 / Keling AI", taskKind: "hybrid_scene_replace" },
      { id: "hailuo-2.3", name: "Hailuo 2.3 (海螺)", taskKind: "image_to_video" },
      { id: "claude-opus-5-5", name: "Claude Opus 5.5", taskKind: "story" },
      { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", taskKind: "translate" },
      { id: "gemini-3.1-pro", name: "Gemini 3.1 Pro", taskKind: "video_plan" },
      { id: "gemini-3.1-flash-image", name: "Gemini 3.1 Flash Image", taskKind: "vision_rig" },
      { id: "kling-v3-standard-image-to-video", name: "Kling v3 Standard I2V", taskKind: "image_to_video" },
      { id: "minimax-h3-max-image-to-video", name: "MiniMax H3 Max I2V", taskKind: "image_to_video" },
      { id: "minimax-m3.1-flash", name: "MiniMax M3.1 Flash", taskKind: "batch_story" }
    ];

    const probeEngine = async (item: { id: string; name: string; taskKind: string }) => {
      const t0 = Date.now();
      try {
        const aiResult = await runSmartAiInference({
          requestedModel: item.id,
          taskKind: item.taskKind,
          systemInstruction:
            "Return strictly JSON {\"replyKhmer\": \"...\"} confirming readiness in 1 short Khmer sentence (max 12 words).",
          contents: `Confirm live execution readiness for ${item.name} in J.K StudioAi.`,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 12000,
          contextLabel: `Verify ${item.id}`
        });
        let sampleReplyKhmer = "";
        try {
          const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
          const parsed = JSON.parse(cleaned);
          sampleReplyKhmer = String(parsed.replyKhmer || aiResult.text).trim();
        } catch {
          sampleReplyKhmer = aiResult.text.slice(0, 120);
        }
        return {
          engineId: item.id,
          name: item.name,
          ok: true,
          latencyMs: Date.now() - t0,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          sampleReplyKhmer
        };
      } catch (err: any) {
        return {
          engineId: item.id,
          name: item.name,
          ok: false,
          latencyMs: Date.now() - t0,
          resolvedEngine: item.id,
          liveBackendModel: "unavailable",
          providerMode: "error",
          sampleReplyKhmer: "",
          error: err?.message || "Probe failed"
        };
      }
    };

    const probeTts = async () => {
      try {
        const synth = await Promise.race([
          synthesizeKhmerSpeech("សួស្តី", "km-KH-SreymomNeural", "+0%", "+0Hz", "sreymom"),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("TTS timeout")), 10000))
        ]);
        return synth.buffer.length > 0;
      } catch {
        return false;
      }
    };

    // Run engine probes in batches of 3 so Free-Tier RPM connections don't contend or timeout
    const runBatchedProbes = async () => {
      const out: Awaited<ReturnType<typeof probeEngine>>[] = [];
      for (let i = 0; i < engineMeta.length; i += 3) {
        const batch = engineMeta.slice(i, i + 3);
        const batchRes = await Promise.all(batch.map((m) => probeEngine(m)));
        out.push(...batchRes);
      }
      return out;
    };

    const [results, ttsReady] = await Promise.all([
      runBatchedProbes(),
      probeTts()
    ]);

    const healthyCount = results.filter((r) => r.ok).length;
    res.json({
      checkedAt: Date.now(),
      allPassed: healthyCount === results.length && ttsReady,
      healthyCount,
      totalCount: results.length,
      ttsReady,
      geminiModels: getOrderedGeminiModels(false),
      results
    });
  });

  app.get("/api/agents/workspace-files", (_req: Request, res: Response) => {
    try {
      const files = listSrcWorkspaceFiles();
      res.json({
        files,
        backups: agentBackups.slice(-10).map((b) => ({
          backupId: b.backupId,
          targetFile: b.targetFile,
          descriptionKhmer: b.descriptionKhmer,
          timestamp: b.timestamp
        }))
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to list workspace files" });
    }
  });

  app.post("/api/agents/read-file", (req: Request, res: Response) => {
    const targetFile = String(req.body?.targetFile || "");
    const resolved = resolveSafeSrcFile(targetFile);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(400).json({ error: "Invalid or missing src/ file path" });
      return;
    }
    const content = fs.readFileSync(resolved, "utf8");
    res.json({
      targetFile,
      lines: content.split("\n").length,
      content: content.slice(0, 60000)
    });
  });

  app.post("/api/agents/chat", async (req: Request, res: Response) => {
    try {
      const {
        message,
        history = [],
        selectedModel = "auto",
        appContext = {},
        readFilePaths = []
      } = req.body || {};

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required for Agents Assistant" });
        return;
      }

      const allFiles = listSrcWorkspaceFiles();
      const chosenFiles = new Set<string>();
      if (Array.isArray(readFilePaths)) {
        for (const p of readFilePaths.slice(0, 3)) {
          if (typeof p === "string" && resolveSafeSrcFile(p)) chosenFiles.add(p);
        }
      }

      // Auto-select relevant source files based on user request keywords
      const msgLower = message.toLowerCase();
      for (const f of allFiles) {
        if (chosenFiles.size >= 3) break;
        const base = path.basename(f.path).toLowerCase();
        const baseNoExt = base.replace(/\.(tsx?|css)$/, "");
        if (
          msgLower.includes(f.path.toLowerCase()) ||
          msgLower.includes(base) ||
          (baseNoExt.length >= 4 && msgLower.includes(baseNoExt))
        ) {
          chosenFiles.add(f.path);
        }
      }

      // If user asks to modify code/UI/app and no file explicitly matched, attach key context files
      const asksForCodeChange =
        /(code|កូដ|កែ|បន្ថែម|ui|button|ប៊ូតុង|component|css|style|header|modal|bug|error|fix|feature)/i.test(
          message
        );
      if (asksForCodeChange && chosenFiles.size === 0) {
        if (msgLower.includes("ajika")) {
          chosenFiles.add("src/components/AjikaStudio.tsx");
        } else if (msgLower.includes("header") || msgLower.includes("tab") || msgLower.includes("nav")) {
          chosenFiles.add("src/components/Header.tsx");
        } else if (msgLower.includes("studio") || msgLower.includes("timeline")) {
          chosenFiles.add("src/components/ChikAlongStudio.tsx");
        } else {
          chosenFiles.add("src/App.tsx");
        }
      }

      let codeContextText = "";
      for (const rel of chosenFiles) {
        const resolved = resolveSafeSrcFile(rel);
        if (resolved && fs.existsSync(resolved)) {
          const fileContent = fs.readFileSync(resolved, "utf8");
          const snippet =
            fileContent.length > 14000
              ? `${fileContent.slice(0, 9000)}\n/* ... middle truncated ... */\n${fileContent.slice(-4500)}`
              : fileContent;
          codeContextText += `\n--- FILE: ${rel} ---\n${snippet}\n`;
        }
      }

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: any) => `${h.role === "user" ? "User" : "Agents"}: ${String(h.text || "").slice(0, 500)}`)
            .join("\n")
        : "";

      const systemInstruction = `You are the J.K StudioAi Multi-Agent Team Coordinator & Full-Stack Coding Architect.
You manage a coordinated team of 6 AI specialists:
1. "orchestrator" (Chief Studio Director — routes across tabs & workflows)
2. "code_architect" (Code Architect Agent — reads real src/ files & writes exact surgical TypeScript patches)
3. "script_agent" (Khmer Screenwriter Agent — creates/edits Khmer stories & dialogues)
4. "cinema_agent" (Director & Cinema Motion Agent — directs Seedance 2.5 30s-3m film, Kling 4.0 4K 21:9, Hailuo 2.3 micro-acting, Hybrid Studio & Storyboards)
5. "vision_agent" (Vision & Hybrid VFX Agent — handles Hybrid Live-Action scene/lighting/costume replacement, Talking Object 3D rigging)
6. "audio_agent" (Sound & Audio Agent — triggers Khmer TTS voiceovers, live mic recording & real audio track mixing)

YOU HAVE TWO REAL CAPABILITIES:
A) Execute REAL LIVE APP ACTIONS via "appActions":
   - { "type": "switch_tab", "summaryKhmer": "...", "payload": { "tab": "workflow_guide" | "gtpc_catalog" | "downloader" | "ajika_studio" | "prompt_video" | "cinema_ai" | "three_stage" | "chik_along" | "storyline" | "live_voice" | "single_voice" | "generator" | "translate" | "batch_import" | "cinema_8k" | "characters" } }
   - { "type": "set_ai_engine", "summaryKhmer": "...", "payload": { "engine": "auto" | "seedance-2.5" | "kling-4.0" | "hailuo-2.3" | "claude-haiku-5-5" | "gemini-3.1-pro" | "gemini-3.1-flash-image" | "kling-v3-standard-image-to-video" | "minimax-h3-max-image-to-video" | "minimax-m3.1-flash" | "claude-opus-5-5" } }
   - { "type": "generate_story", "summaryKhmer": "...", "payload": { "title": "Khmer Title", "synopsis": "Khmer Synopsis", "scenes": [{ "characterId": "narrator" | "sreymom" | "piseth" | "kolap" | "dara" | "ta_sok", "emotion": "Khmer emotion", "text": "Khmer dialogue" }] } }
   - { "type": "add_scene", "summaryKhmer": "...", "payload": { "characterId": "sreymom", "emotion": "រំភើប", "text": "Khmer line" } }
   - { "type": "update_brand", "summaryKhmer": "...", "payload": { "brandName": "...", "copyrightNotice": "..." } }
   - { "type": "set_theme", "summaryKhmer": "...", "payload": { "themeId": "alen_dark" | "midnight_cyan" | "angkor_gold" | "daylight_studio" } }

B) Propose REAL SURGICAL CODE PATCHES via "proposedCodePatches" ONLY when the user explicitly asks to modify/add/fix source code or UI behavior in a file shown in WORKSPACE FILES / CODE CONTEXT:
   - Each patch MUST have exact "targetFile" (must be in src/), exact "searchBlock" (copied character-for-character from the provided file snippet so string replacement matches uniquely), "replaceBlock" (valid TypeScript/React Tailwind code), and "descriptionKhmer".
   - If you do NOT have the exact lines of the target file in CODE CONTEXT, do NOT hallucinate a searchBlock—instead ask or inspect/explain cleanly and include empty "proposedCodePatches": [].

Respond strictly as valid JSON matching this schema:
{
  "replyKhmer": "Helpful, clear response in Khmer (or user's language) summarizing actions taken or code edits proposed",
  "activeAgent": {
    "id": "orchestrator" | "code_architect" | "script_agent" | "cinema_agent" | "vision_agent" | "audio_agent",
    "name": "Agent Display Name",
    "engine": "seedance-2.5" | "kling-4.0" | "hailuo-2.3" | "claude-opus-5-5" | "claude-haiku-5-5" | "gemini-3.1-pro" | "gemini-3.1-flash-image" | "kling-v3-standard-image-to-video" | "minimax-h3-max-image-to-video" | "minimax-m3.1-flash"
  },
  "appActions": [],
  "proposedCodePatches": []
}`;

      const userContents = `LIVE APP CONTEXT:
${JSON.stringify(appContext)}

AVAILABLE WORKSPACE FILES (src/):
${allFiles.map((f) => `${f.path} (${f.lines} lines)`).join(", ")}

${codeContextText ? `INSPECTED SOURCE CODE:${codeContextText}` : ""}
${historyText ? `RECENT CONVERSATION:\n${historyText}\n` : ""}
USER COMMAND:
${message.trim()}`;

      try {
        const aiResult = await runSmartAiInference({
          requestedModel: selectedModel,
          taskKind: asksForCodeChange ? "agent_code" : "agent_chat",
          systemInstruction,
          contents: userContents,
          responseMimeType: "application/json",
          preferLiteFirst: false,
          timeoutMs: 32000,
          contextLabel: "Agents Assistant Chat"
        });

        const cleaned = aiResult.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        const parsed = JSON.parse(cleaned);

        // Verify any proposedCodePatches against actual files on disk before sending to UI
        const verifiedPatches = Array.isArray(parsed.proposedCodePatches)
          ? parsed.proposedCodePatches
              .filter((p: any) => p && typeof p.targetFile === "string" && typeof p.searchBlock === "string" && typeof p.replaceBlock === "string")
              .map((p: any, idx: number) => {
                const resolved = resolveSafeSrcFile(p.targetFile);
                let validMatch = false;
                if (resolved && fs.existsSync(resolved) && p.searchBlock.length > 0) {
                  const diskContent = fs.readFileSync(resolved, "utf8");
                  validMatch = diskContent.includes(p.searchBlock);
                }
                return {
                  id: String(p.id || `patch-${Date.now()}-${idx}`),
                  targetFile: p.targetFile,
                  descriptionKhmer: String(p.descriptionKhmer || "កែសម្រួលកូដក្នុងកម្មវិធី"),
                  searchBlock: p.searchBlock,
                  replaceBlock: p.replaceBlock,
                  ...(validMatch ? {} : { errorMsg: "ស្វែងរកប្លុកកូដដើមមិនឃើញជាក់លាក់ទេ (សូមឲ្យ Agent អាន File នោះជាមុន)" })
                };
              })
          : [];

        res.json({
          replyKhmer: String(parsed.replyKhmer || "ក្រុមការងារ AI បានទទួលបញ្ជារួចរាល់!"),
          activeAgent: parsed.activeAgent || {
            id: "orchestrator",
            name: "Chief Studio Director",
            engine: aiResult.resolvedEngine
          },
          appActions: Array.isArray(parsed.appActions) ? parsed.appActions : [],
          proposedCodePatches: verifiedPatches,
          resolvedEngine: aiResult.resolvedEngine,
          liveBackendModel: aiResult.liveBackendModel,
          providerMode: aiResult.providerMode,
          latencyMs: aiResult.latencyMs
        });
      } catch (aiErr: any) {
        console.warn("Agents Assistant Chat fallback:", aiErr?.message || aiErr);
        const msgRaw = String(message || "");
        const msgLower = msgRaw.toLowerCase();
        const fallbackActions: any[] = [];
        const replyParts: string[] = [];

        if (/theme|រចនាប័ទ្ម|ស្ទីល/i.test(msgRaw)) {
          let themeId = "alen_dark";
          if (/angkor|gold|មាស/i.test(msgLower)) themeId = "angkor_gold";
          else if (/daylight|light|ស|ភ្លឺ|ថ្ងៃ/i.test(msgLower)) themeId = "daylight_studio";
          else if (/midnight|cyber|cyan|ខៀវ/i.test(msgLower)) themeId = "midnight_cyan";
          fallbackActions.push({
            type: "set_theme",
            summaryKhmer: `ប្តូរ Theme Style ទៅ "${themeId}"`,
            payload: { themeId }
          });
          replyParts.push(`បានប្តូរ Theme Style ទៅ "${themeId}" រួចរាល់!`);
        }

        if (/បើក|open|switch|ទៅផ្ទាំង/i.test(msgRaw)) {
          const tabMap: Array<[RegExp, string]> = [
            [/gtpc|catalog|guang tong|បង្កាន់ដៃ|ទ្វារដែក/i, "gtpc_catalog"],
            [/workflow|10-step|guide|លំដាប់ភាពយន្ត/i, "workflow_guide"],
            [/downloader|ទាញយក/i, "downloader"],
            [/ajika/i, "ajika_studio"],
            [/3d|three/i, "three_stage"],
            [/cinema|ភាពយន្ត/i, "cinema_ai"],
            [/timeline|chik|កាត់ត/i, "chik_along"],
            [/storyline|សាច់រឿង/i, "storyline"],
            [/live|សន្ទនា/i, "live_voice"],
            [/voice|សំឡេង/i, "single_voice"]
          ];
          for (const [re, tab] of tabMap) {
            if (re.test(msgRaw)) {
              fallbackActions.push({
                type: "switch_tab",
                summaryKhmer: `បើកផ្ទាំង "${tab}"`,
                payload: { tab }
              });
              replyParts.push(`បានបើកផ្ទាំង "${tab}" រួចរាល់!`);
              break;
            }
          }
        }

        res.json({
          replyKhmer:
            replyParts.length > 0
              ? replyParts.join(" ")
              : "ក្រុមការងារ AI បានទទួលសាររបស់អ្នក (ម៉ូដែល Cloud កំពុងមមាញឹកបណ្តោះអាសន្ន — សូមសាកល្បងបញ្ជាម្ដងទៀតបន្តិចក្រោយ)។",
          activeAgent: {
            id: "orchestrator",
            name: "Chief Studio Director",
            engine: resolveRequestedEngine(selectedModel, "agent_chat")
          },
          appActions: fallbackActions,
          proposedCodePatches: [],
          resolvedEngine: resolveRequestedEngine(selectedModel, "agent_chat"),
          liveBackendModel: "deterministic-agent-fallback",
          providerMode: "deterministic_fallback",
          latencyMs: 0
        });
      }
    } catch (err: any) {
      console.error("Agents Assistant Chat Error:", err);
      res.status(500).json({
        error: "Agents Assistant unavailable",
        message: err?.message || String(err)
      });
    }
  });

  app.post("/api/agents/apply-patch", async (req: Request, res: Response) => {
    const { targetFile, searchBlock, replaceBlock, descriptionKhmer } = req.body || {};
    const resolved = resolveSafeSrcFile(String(targetFile || ""));
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(400).json({ applied: false, error: "Invalid target file inside src/" });
      return;
    }
    if (typeof searchBlock !== "string" || !searchBlock || typeof replaceBlock !== "string") {
      res.status(400).json({ applied: false, error: "searchBlock and replaceBlock are required" });
      return;
    }

    const previousContent = fs.readFileSync(resolved, "utf8");
    const firstIdx = previousContent.indexOf(searchBlock);
    if (firstIdx === -1) {
      res.status(409).json({
        applied: false,
        error: "រកមិនឃើញប្លុកកូដដើមនៅក្នុង File ទេ — កូដអាចត្រូវបានផ្លាស់ប្តូររួចហើយ។"
      });
      return;
    }
    if (previousContent.indexOf(searchBlock, firstIdx + searchBlock.length) !== -1) {
      res.status(409).json({
        applied: false,
        error: "ប្លុកកូដនេះមានច្រើនកន្លែងពេក — សូមប្រើប្លុកកូដដែលជាក់លាក់ជាងនេះ។"
      });
      return;
    }

    const nextContent =
      previousContent.slice(0, firstIdx) +
      replaceBlock +
      previousContent.slice(firstIdx + searchBlock.length);

    try {
      fs.writeFileSync(resolved, nextContent, "utf8");

      // Mandatory TypeScript verification gate — roll back automatically on any error
      await execFileAsync("npx", ["tsc", "--noEmit"], {
        cwd: process.cwd(),
        timeout: 45000
      });

      const backupId = `bkp-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`;
      agentBackups.push({
        backupId,
        targetFile: String(targetFile),
        previousContent,
        descriptionKhmer: String(descriptionKhmer || "Code update"),
        timestamp: Date.now()
      });
      if (agentBackups.length > 25) agentBackups.shift();

      res.json({
        applied: true,
        backupId,
        targetFile,
        verifiedBy: "tsc --noEmit"
      });
    } catch (err: any) {
      // Automatic safety rollback so app never breaks
      try {
        fs.writeFileSync(resolved, previousContent, "utf8");
      } catch {
        // ignore write rollback error
      }
      const diag = String(err?.stdout || err?.stderr || err?.message || "TypeScript check failed").slice(
        0,
        1000
      );
      res.status(422).json({
        applied: false,
        rolledBack: true,
        error: "ការផ្ទៀងផ្ទាត់ TypeScript មិនជោគជ័យ — ប្រព័ន្ធបានត្រឡប់កូដដើមវិញដោយស្វ័យប្រវត្តិ ដើម្បីកុំឲ្យខូចកម្មវិធី!",
        diagnostics: diag
      });
    }
  });

  app.post("/api/agents/rollback", async (req: Request, res: Response) => {
    const backupId = String(req.body?.backupId || "");
    const idx = agentBackups.findIndex((b) => b.backupId === backupId);
    if (idx === -1) {
      res.status(404).json({ error: "Backup record not found" });
      return;
    }
    const backup = agentBackups[idx];
    const resolved = resolveSafeSrcFile(backup.targetFile);
    if (!resolved) {
      res.status(400).json({ error: "Invalid backup target file" });
      return;
    }

    try {
      fs.writeFileSync(resolved, backup.previousContent, "utf8");
      agentBackups.splice(idx, 1);
      res.json({ rolledBack: true, targetFile: backup.targetFile });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Rollback failed" });
    }
  });

  const CORE_LIVE_VOICES = [
    { id: "Zephyr", displayName: "Zephyr (ផ្អែមរលូន)", desc: "សំឡេងរស់រវើក ច្បាស់លាស់", gender: "female" },
    { id: "Kore", displayName: "Kore (នារីទន់ភ្លន់)", desc: "សំឡេងនារីសុភាព កក់ក្តៅ", gender: "female" },
    { id: "Puck", displayName: "Puck (យុវជនរហ័ស)", desc: "សំឡេងស្វាហាប់ មានថាមពល", gender: "male" },
    { id: "Charon", displayName: "Charon (ជ្រៅមាំ)", desc: "សំឡេងភាពយន្ត ធ្ងន់ទំនុកចិត្ត", gender: "male" },
    { id: "Fenrir", displayName: "Fenrir (វីរបុរស)", desc: "សំឡេងអង់អាច ក្លាហាន", gender: "male" }
  ];
  let cachedLiveVoices: { fetchedAt: number; voices: typeof CORE_LIVE_VOICES } | null = null;

  app.get("/api/live/voices", async (_req: Request, res: Response) => {
    if (cachedLiveVoices && Date.now() - cachedLiveVoices.fetchedAt < 10 * 60 * 1000) {
      res.json({ voices: cachedLiveVoices.voices, source: "cache" });
      return;
    }
    const betaAi = getGeminiBetaClient();
    if (!betaAi) {
      res.json({ voices: CORE_LIVE_VOICES, source: "core_default" });
      return;
    }
    try {
      const { voices = [] } = await betaAi.voices.list({
        type: ["prebuilt"],
        page_size: 100
      });
      const coreIds = new Set(CORE_LIVE_VOICES.map((v) => v.id));
      const extras = (voices as any[])
        .filter((v) => v?.id && !coreIds.has(String(v.id)))
        .slice(0, 20)
        .map((v) => ({
          id: String(v.id),
          displayName: String(v.display_name || v.id),
          desc: [v.gender, v.accent || v.language_code].filter(Boolean).join(" · ") || "Gemini Live Preset",
          gender: String(v.gender || "neutral")
        }));
      const merged = [...CORE_LIVE_VOICES, ...extras];
      cachedLiveVoices = { fetchedAt: Date.now(), voices: merged };
      res.json({ voices: merged, source: "gemini_voices_list" });
    } catch {
      res.json({ voices: CORE_LIVE_VOICES, source: "core_fallback" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || "/", "http://127.0.0.1");
      if (reqUrl.pathname === "/ws/live") {
        liveWss.handleUpgrade(request, socket, head, (ws) => {
          liveWss.emit("connection", ws, request, reqUrl);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  liveWss.on("connection", (clientWs: WebSocket, _req: http.IncomingMessage, reqUrl: URL) => {
    const ai = getGeminiBetaClient();
    if (!ai) {
      clientWs.send(JSON.stringify({ error: "GEMINI_API_KEY is not configured on the server." }));
      clientWs.close();
      return;
    }

    const rawMode = reqUrl.searchParams.get("mode") || "assistant";
    const isInterpreter = rawMode === "interpreter";
    const rawTargetLang = (reqUrl.searchParams.get("targetLang") || "km").trim();
    const safeTargetLang = /^[a-z]{2,3}(-[A-Z]{2})?$/.test(rawTargetLang) ? rawTargetLang : "km";
    const rawVoice = (reqUrl.searchParams.get("voice") || "Zephyr").trim();
    const safeVoice = /^[A-Za-z0-9_-]{2,48}$/.test(rawVoice) ? rawVoice : "Zephyr";
    const persona = reqUrl.searchParams.get("persona") || "director";
    const thinkingMode = reqUrl.searchParams.get("thinking") === "deep" ? "deep" : "fast";
    const proactiveVideo = reqUrl.searchParams.get("proactiveVideo") === "1";

    const systemInstructionMap: Record<string, string> = {
      director:
        "You are J.K StudioAi's Real-Time Film & Voice Director. Speak concisely, warmly, and naturally in Khmer when the user speaks Khmer (or English if addressed in English). Help brainstorm movie scenes, character emotions, pacing, and dialogue delivery.",
      khmer_coach:
        "You are a friendly Cambodian Voice-Acting & Pronunciation Coach. Respond concisely in natural spoken Khmer or English, guiding breathing, dramatic pauses, and vocal tone for cinema dubbing.",
      story_partner:
        "You are an interactive Roleplay & Story Partner for Cambodian cinema scripts. Respond in character with vivid, expressive, concise spoken dialogue."
    };

    const systemInstruction = systemInstructionMap[persona] || systemInstructionMap.director;
    let isClosed = false;

    const liveModel = isInterpreter ? "gemini-4-live-translate" : "gemini-4-live";
    const liveConfig: any = isInterpreter
      ? {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: safeTargetLang,
            echoTargetLanguage: false
          },
          ...(safeVoice !== "mirror"
            ? {
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: safeVoice }
                  }
                }
              }
            : {})
        }
      : {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice }
            }
          },
          systemInstruction,
          ...(thinkingMode === "deep"
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
            : {}),
          ...(proactiveVideo
            ? { proactivity: { proactiveAudio: true, proactiveVideo: true } }
            : {})
        };

    const sessionPromise = ai.live
      .connect({
        model: liveModel,
        config: liveConfig,
        callbacks: {
          onopen: () => {
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  status: "connected",
                  mode: isInterpreter ? "interpreter" : "assistant",
                  model: liveModel,
                  voiceName: safeVoice,
                  targetLang: safeTargetLang,
                  thinkingMode,
                  proactiveVideo
                })
              );
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (isClosed || clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            if (content?.interactionStatus) {
              clientWs.send(JSON.stringify({ interactionStatus: content.interactionStatus }));
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
          },
          onerror: (err: any) => {
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  error: err?.message || "Live API stream encountered an error"
                })
              );
            }
          },
          onclose: () => {
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: "closed" }));
              clientWs.close();
            }
          }
        }
      })
      .catch((err: any) => {
        if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              error: err?.message || "Failed to establish Gemini Live API session"
            })
          );
          clientWs.close();
        }
        return null;
      });

    clientWs.on("message", (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      sessionPromise.then((session) => {
        if (!session || isClosed) return;
        try {
          if (typeof msg?.audio === "string" && msg.audio.length > 0) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" }
            });
          } else if (!isInterpreter && typeof msg?.video === "string" && msg.video.length > 0) {
            session.sendRealtimeInput({
              video: { data: msg.video, mimeType: "image/jpeg" }
            });
          } else if (!isInterpreter && typeof msg?.text === "string" && msg.text.trim()) {
            session.sendRealtimeInput({
              text: msg.text.trim().slice(0, 2000)
            });
          }
        } catch (sendErr: any) {
          if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(
              JSON.stringify({ error: sendErr?.message || "Failed to send realtime input" })
            );
          }
        }
      });
    });

    const cleanup = () => {
      if (isClosed) return;
      isClosed = true;
      sessionPromise.then((session) => {
        try {
          session?.close();
        } catch {
          // ignore close errors
        }
      });
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`J.K StudioAi running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
