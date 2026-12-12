import {
  CinemaEmotionMode,
  LipSyncEngineId,
  LocalAiEndpointsConfig,
  LocalAiVideoModel,
  LocalTtsEngineId
} from "../types";
import { STUDIO_PRESETS, synthesizeSceneAudio } from "./audio";

export const DEFAULT_LOCAL_AI_ENDPOINTS: LocalAiEndpointsConfig = {
  comfyUrl: "http://127.0.0.1:8188",
  f5TtsUrl: "http://127.0.0.1:7860",
  xttsUrl: "http://127.0.0.1:8020"
};

export type LocalConnectionMode = "browser_direct" | "server_proxy" | "offline";

export interface LocalAiStatusResult {
  comfyOnline: boolean;
  comfyMode?: LocalConnectionMode;
  comfyDeviceName?: string;
  comfyVramFreeGb?: number;
  comfyVramTotalGb?: number;
  comfyError?: string;
  f5TtsOnline: boolean;
  xttsOnline: boolean;
}

function normalizeLoopbackOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== "127.0.0.1" && host !== "localhost") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

async function tryBrowserDirectComfyPing(comfyOrigin: string): Promise<{
  online: boolean;
  deviceName?: string;
  vramFreeGb?: number;
  vramTotalGb?: number;
}> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 1400);
  try {
    const res = await fetch(`${comfyOrigin}/system_stats`, {
      method: "GET",
      signal: ctrl.signal
    });
    if (!res.ok) return { online: false };
    const data = (await res.json().catch(() => ({}))) as {
      devices?: Array<{ name?: string; vram_free?: number; vram_total?: number }>;
    };
    const gpu = data.devices?.[0];
    return {
      online: true,
      deviceName: gpu?.name || "PC Local GPU",
      vramFreeGb: gpu?.vram_free ? Number((gpu.vram_free / 1024 ** 3).toFixed(1)) : undefined,
      vramTotalGb: gpu?.vram_total ? Number((gpu.vram_total / 1024 ** 3).toFixed(1)) : undefined
    };
  } catch {
    return { online: false };
  } finally {
    clearTimeout(t);
  }
}

async function tryBrowserDirectHttpProbe(origin: string, paths: string[]): Promise<boolean> {
  for (const p of paths) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1000);
    try {
      const res = await fetch(`${origin}${p}`, { method: "GET", signal: ctrl.signal });
      if (res.ok) {
        clearTimeout(t);
        return true;
      }
    } catch {
      // ignore CORS/offline
    } finally {
      clearTimeout(t);
    }
  }
  return false;
}

export function buildWan21ComfyWorkflow(params: {
  mode: "wan21_i2v" | "wan21_t2v";
  prompt: string;
  negativePrompt?: string;
  uploadedImageFilename?: string;
  width?: number;
  height?: number;
  frames?: number;
  steps?: number;
  seed?: number;
}): Record<string, unknown> {
  const {
    mode,
    prompt,
    negativePrompt = "blurry, deformed face, robotic motion, distorted limbs, watermark, text artifact, low quality",
    uploadedImageFilename = "character_input.png",
    width = 832,
    height = 480,
    frames = 81,
    steps = 24,
    seed = Math.floor(Math.random() * 999999999)
  } = params;

  const baseGraph: Record<string, unknown> = {
    "1": {
      class_type: "CLIPLoader",
      inputs: {
        clip_name: "umt5_xxl_fp8_e4m3fn_scaled.safetensors",
        type: "wan"
      }
    },
    "2": {
      class_type: "VAELoader",
      inputs: {
        vae_name: "wan_2.1_vae.safetensors"
      }
    },
    "3": {
      class_type: "UNETLoader",
      inputs: {
        unet_name:
          mode === "wan21_i2v"
            ? "wan2.1_i2v_480p_14B_fp8_e4m3fn.safetensors"
            : "wan2.1_t2v_14B_fp8_e4m3fn.safetensors",
        weight_dtype: "fp8_e4m3fn"
      }
    },
    "4": {
      class_type: "CLIPTextEncode",
      inputs: {
        text: `${prompt}, photorealistic live-action cinema, smooth human anatomy, 24fps film grain, anamorphic lens`,
        clip: ["1", 0]
      }
    },
    "5": {
      class_type: "CLIPTextEncode",
      inputs: {
        text: negativePrompt,
        clip: ["1", 0]
      }
    },
    "6": {
      class_type: "ModelSamplingSD3",
      inputs: {
        shift: 8.0,
        model: ["3", 0]
      }
    }
  };

  if (mode === "wan21_i2v") {
    baseGraph["7"] = {
      class_type: "LoadImage",
      inputs: {
        image: uploadedImageFilename
      }
    };
    baseGraph["8"] = {
      class_type: "WanImageToVideo",
      inputs: {
        positive: ["4", 0],
        negative: ["5", 0],
        vae: ["2", 0],
        start_image: ["7", 0],
        width,
        height,
        length: frames,
        batch_size: 1
      }
    };
    baseGraph["9"] = {
      class_type: "KSampler",
      inputs: {
        seed,
        steps,
        cfg: 6.0,
        sampler_name: "uni_pc",
        scheduler: "simple",
        denoise: 1.0,
        model: ["6", 0],
        positive: ["8", 0],
        negative: ["8", 1],
        latent_image: ["8", 2]
      }
    };
  } else {
    baseGraph["8"] = {
      class_type: "EmptyHunyuanLatentVideo",
      inputs: {
        width,
        height,
        length: frames,
        batch_size: 1
      }
    };
    baseGraph["9"] = {
      class_type: "KSampler",
      inputs: {
        seed,
        steps,
        cfg: 6.0,
        sampler_name: "uni_pc",
        scheduler: "simple",
        denoise: 1.0,
        model: ["6", 0],
        positive: ["4", 0],
        negative: ["5", 0],
        latent_image: ["8", 0]
      }
    };
  }

  baseGraph["10"] = {
    class_type: "VAEDecode",
    inputs: {
      samples: ["9", 0],
      vae: ["2", 0]
    }
  };

  baseGraph["11"] = {
    class_type: "VHS_VideoCombine",
    inputs: {
      frame_rate: 16,
      loop_count: 0,
      filename_prefix: "JKStudio_Wan21_Cinema",
      format: "video/h264-mp4",
      save_output: true,
      images: ["10", 0]
    }
  };

  return baseGraph;
}

export function buildHunyuanComfyWorkflow(params: {
  prompt: string;
  width?: number;
  height?: number;
  frames?: number;
  steps?: number;
  seed?: number;
}): Record<string, unknown> {
  const {
    prompt,
    width = 848,
    height = 480,
    frames = 73,
    steps = 24,
    seed = Math.floor(Math.random() * 999999999)
  } = params;

  return {
    "1": {
      class_type: "DualCLIPLoader",
      inputs: {
        clip_name1: "clip_l.safetensors",
        clip_name2: "llava_llama3_fp8_scaled.safetensors",
        type: "hunyuan_video"
      }
    },
    "2": {
      class_type: "UNETLoader",
      inputs: {
        unet_name: "hunyuan_video_t2v_720p_bf16.safetensors",
        weight_dtype: "fp8_e4m3fn"
      }
    },
    "3": {
      class_type: "VAELoader",
      inputs: {
        vae_name: "hunyuan_video_vae_bf16.safetensors"
      }
    },
    "4": {
      class_type: "CLIPTextEncode",
      inputs: {
        text: `${prompt}, cinematic live-action movie, realistic lighting, coherent body physics, 24fps`,
        clip: ["1", 0]
      }
    },
    "5": {
      class_type: "EmptyHunyuanLatentVideo",
      inputs: {
        width,
        height,
        length: frames,
        batch_size: 1
      }
    },
    "6": {
      class_type: "KSampler",
      inputs: {
        seed,
        steps,
        cfg: 6.0,
        sampler_name: "euler",
        scheduler: "simple",
        denoise: 1.0,
        model: ["2", 0],
        positive: ["4", 0],
        negative: ["4", 0],
        latent_image: ["5", 0]
      }
    },
    "7": {
      class_type: "VAEDecode",
      inputs: {
        samples: ["6", 0],
        vae: ["3", 0]
      }
    },
    "8": {
      class_type: "VHS_VideoCombine",
      inputs: {
        frame_rate: 24,
        loop_count: 0,
        filename_prefix: "JKStudio_Hunyuan_Cinema",
        format: "video/h264-mp4",
        save_output: true,
        images: ["7", 0]
      }
    }
  };
}

export function buildLipSyncComfyWorkflow(params: {
  engine: LipSyncEngineId;
  uploadedImageFilename: string;
  uploadedAudioFilename: string;
  expressionIntensity?: number;
}): Record<string, unknown> {
  const {
    engine,
    uploadedImageFilename,
    uploadedAudioFilename,
    expressionIntensity = 1.0
  } = params;

  if (engine === "wav2lip") {
    return {
      "1": {
        class_type: "LoadImage",
        inputs: { image: uploadedImageFilename }
      },
      "2": {
        class_type: "VHS_LoadAudio",
        inputs: { audio_file: uploadedAudioFilename }
      },
      "3": {
        class_type: "Wav2Lip",
        inputs: {
          images: ["1", 0],
          audio: ["2", 0],
          mode: "sequential",
          face_detect_batch: 8
        }
      },
      "4": {
        class_type: "VHS_VideoCombine",
        inputs: {
          frame_rate: 25,
          loop_count: 0,
          filename_prefix: "JKStudio_Khmer_Wav2Lip",
          format: "video/h264-mp4",
          save_output: true,
          images: ["3", 0],
          audio: ["2", 0]
        }
      }
    };
  }

  if (engine === "sadtalker") {
    return {
      "1": {
        class_type: "LoadImage",
        inputs: { image: uploadedImageFilename }
      },
      "2": {
        class_type: "VHS_LoadAudio",
        inputs: { audio_file: uploadedAudioFilename }
      },
      "3": {
        class_type: "SadTalker",
        inputs: {
          source_image: ["1", 0],
          driven_audio: ["2", 0],
          preprocess: "crop",
          still_mode: false,
          expression_scale: expressionIntensity,
          use_enhancer: true
        }
      },
      "4": {
        class_type: "VHS_VideoCombine",
        inputs: {
          frame_rate: 25,
          loop_count: 0,
          filename_prefix: "JKStudio_Khmer_SadTalker",
          format: "video/h264-mp4",
          save_output: true,
          images: ["3", 0],
          audio: ["2", 0]
        }
      }
    };
  }

  return {
    "1": {
      class_type: "LoadImage",
      inputs: { image: uploadedImageFilename }
    },
    "2": {
      class_type: "VHS_LoadAudio",
      inputs: { audio_file: uploadedAudioFilename }
    },
    "3": {
      class_type: "DownloadAndLoadLivePortraitModels",
      inputs: {
        precision: "fp16"
      }
    },
    "4": {
      class_type: "LivePortraitProcess",
      inputs: {
        pipeline: ["3", 0],
        source_image: ["1", 0],
        driving_audio: ["2", 0],
        lip_zero: true,
        lip_zero_threshold: 0.03,
        stitching: true,
        driving_multiplier: expressionIntensity
      }
    },
    "5": {
      class_type: "VHS_VideoCombine",
      inputs: {
        frame_rate: 25,
        loop_count: 0,
        filename_prefix: "JKStudio_Khmer_LivePortrait",
        format: "video/h264-mp4",
        save_output: true,
        images: ["4", 0],
        audio: ["2", 0]
      }
    }
  };
}

export function buildVideoWorkflowForModel(params: {
  model: LocalAiVideoModel;
  prompt: string;
  uploadedImageFilename?: string;
  width?: number;
  height?: number;
  frames?: number;
  steps?: number;
}): Record<string, unknown> {
  if (params.model === "hunyuan_video") {
    return buildHunyuanComfyWorkflow({
      prompt: params.prompt,
      width: params.width,
      height: params.height,
      frames: params.frames,
      steps: params.steps
    });
  }
  return buildWan21ComfyWorkflow({
    mode: params.model,
    prompt: params.prompt,
    uploadedImageFilename: params.uploadedImageFilename,
    width: params.width,
    height: params.height,
    frames: params.frames,
    steps: params.steps
  });
}

export function downloadComfyWorkflowJson(
  workflow: Record<string, unknown>,
  filename: string
) {
  const blob = new Blob([JSON.stringify(workflow, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".json") ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadLocalAiLauncherBat() {
  const batContent = [
    "@echo off",
    "setlocal",
    'cd /d "%~dp0"',
    "title J.K StudioAi - Local ComfyUI Cinema Bridge",
    "echo =============================================================",
    "echo   J.K StudioAi Local AI Bridge (ComfyUI + CORS Enabled)",
    "echo   Wan 2.1 / HunyuanVideo / LivePortrait / Wav2Lip / SadTalker",
    "echo =============================================================",
    "echo.",
    "",
    'set "CORS_ARGS=--listen 127.0.0.1 --port 8188 --enable-cors-header *"',
    "",
    'REM 1. Portable build placed right in the ComfyUI_windows_portable folder (next to run_nvidia_gpu.bat)',
    'if exist "%~dp0python_embeded\\python.exe" if exist "%~dp0ComfyUI\\main.py" (',
    '  echo [OK] Found Portable ComfyUI in current folder.',
    '  "%~dp0python_embeded\\python.exe" -s "%~dp0ComfyUI\\main.py" --windows-standalone-build %CORS_ARGS%',
    "  goto :end",
    ")",
    "",
    'REM 2. Direct ComfyUI folder',
    'if exist "%~dp0main.py" (',
    '  echo [OK] Found ComfyUI main.py in current folder.',
    '  python "%~dp0main.py" %CORS_ARGS%',
    "  goto :end",
    ")",
    'if exist "%~dp0ComfyUI\\main.py" (',
    '  echo [OK] Found ComfyUI\\main.py.',
    '  python "%~dp0ComfyUI\\main.py" %CORS_ARGS%',
    "  goto :end",
    ")",
    "",
    'REM 3. Auto-scan standard Windows install paths (Downloads, Desktop, C:\\, D:\\)',
    'for %%D in ("%~dp0ComfyUI_windows_portable" "%USERPROFILE%\\Downloads\\ComfyUI_windows_portable" "%USERPROFILE%\\Desktop\\ComfyUI_windows_portable" "C:\\ComfyUI_windows_portable" "D:\\ComfyUI_windows_portable") do (',
    '  if exist "%%~D\\python_embeded\\python.exe" if exist "%%~D\\ComfyUI\\main.py" (',
    '    echo [OK] Auto-detected Portable ComfyUI at: %%~D',
    '    "%%~D\\python_embeded\\python.exe" -s "%%~D\\ComfyUI\\main.py" --windows-standalone-build %CORS_ARGS%',
    "    goto :end",
    "  )",
    ")",
    "",
    'for %%D in ("C:\\ComfyUI" "D:\\ComfyUI" "%USERPROFILE%\\ComfyUI" "%USERPROFILE%\\Downloads\\ComfyUI") do (',
    '  if exist "%%~D\\main.py" (',
    '    echo [OK] Auto-detected ComfyUI at: %%~D',
    '    python "%%~D\\main.py" %CORS_ARGS%',
    "    goto :end",
    "  )",
    ")",
    "",
    "echo [!] ComfyUI folder not found automatically.",
    "echo     Please move this .bat file into your ComfyUI folder (next to run_nvidia_gpu.bat or main.py)",
    "echo     and double-click it again.",
    "echo.",
    ":end",
    "pause"
  ].join("\r\n");

  const blob = new Blob([batContent], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "start_jk_comfyui_cors.bat";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function pingLocalAiServers(
  endpoints: LocalAiEndpointsConfig
): Promise<LocalAiStatusResult> {
  const comfyOrigin = normalizeLoopbackOrigin(endpoints.comfyUrl);
  const f5Origin = normalizeLoopbackOrigin(endpoints.f5TtsUrl);
  const xttsOrigin = normalizeLoopbackOrigin(endpoints.xttsUrl);

  // 1. Try direct browser-to-PC loopback first (works even from Cloud Run HTTPS URLs when CORS enabled)
  const [directComfy, directF5, directXtts] = await Promise.all([
    comfyOrigin
      ? tryBrowserDirectComfyPing(comfyOrigin)
      : Promise.resolve<{
          online: boolean;
          deviceName?: string;
          vramFreeGb?: number;
          vramTotalGb?: number;
        }>({ online: false }),
    f5Origin ? tryBrowserDirectHttpProbe(f5Origin, ["/info", "/config", "/"]) : Promise.resolve(false),
    xttsOrigin ? tryBrowserDirectHttpProbe(xttsOrigin, ["/speakers_list", "/docs", "/"]) : Promise.resolve(false)
  ]);

  if (directComfy.online) {
    return {
      comfyOnline: true,
      comfyMode: "browser_direct",
      comfyDeviceName: directComfy.deviceName,
      comfyVramFreeGb: directComfy.vramFreeGb,
      comfyVramTotalGb: directComfy.vramTotalGb,
      f5TtsOnline: directF5,
      xttsOnline: directXtts
    };
  }

  // 2. Fallback to backend /api/local-ai/ping proxy (works when app runs locally on same machine)
  try {
    const res = await fetch("/api/local-ai/ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(endpoints)
    });
    if (res.ok) {
      const serverRes = (await res.json()) as LocalAiStatusResult;
      return {
        ...serverRes,
        comfyMode: serverRes.comfyOnline ? "server_proxy" : "offline",
        f5TtsOnline: directF5 || serverRes.f5TtsOnline,
        xttsOnline: directXtts || serverRes.xttsOnline
      };
    }
  } catch {
    // ignore
  }

  return {
    comfyOnline: false,
    comfyMode: "offline",
    comfyError: "ComfyUI offline",
    f5TtsOnline: directF5,
    xttsOnline: directXtts
  };
}

function dataUrlToBlob(dataUrl: string): Blob {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  const mime = match ? match[1] : "application/octet-stream";
  const b64 = match ? match[2] : dataUrl;
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export async function uploadFileToComfyUi(
  comfyUrl: string,
  base64DataUrl: string,
  filename: string,
  mode: LocalConnectionMode = "server_proxy"
): Promise<string> {
  if (mode === "browser_direct") {
    const origin = normalizeLoopbackOrigin(comfyUrl);
    if (!origin) throw new Error("Invalid ComfyUI loopback URL");
    const form = new FormData();
    form.append("image", dataUrlToBlob(base64DataUrl), filename);
    form.append("overwrite", "true");
    const res = await fetch(`${origin}/upload/image`, {
      method: "POST",
      body: form
    });
    const json = (await res.json().catch(() => ({}))) as { name?: string };
    if (!res.ok || !json.name) throw new Error("Direct ComfyUI upload failed");
    return json.name;
  }

  const res = await fetch("/api/local-ai/comfyui/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      comfyUrl,
      base64Data: base64DataUrl,
      filename
    })
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: string };
  if (!res.ok || !json.name) {
    throw new Error(json.error || "ComfyUI upload failed");
  }
  return json.name;
}

export async function submitComfyWorkflow(
  comfyUrl: string,
  workflow: Record<string, unknown>,
  mode: LocalConnectionMode = "server_proxy"
): Promise<string> {
  if (mode === "browser_direct") {
    const origin = normalizeLoopbackOrigin(comfyUrl);
    if (!origin) throw new Error("Invalid ComfyUI loopback URL");
    const res = await fetch(`${origin}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: workflow })
    });
    const json = (await res.json().catch(() => ({}))) as { prompt_id?: string };
    if (!res.ok || !json.prompt_id) throw new Error("Direct ComfyUI prompt submission failed");
    return json.prompt_id;
  }

  const res = await fetch("/api/local-ai/comfyui/prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comfyUrl, prompt: workflow })
  });
  const json = (await res.json().catch(() => ({}))) as { prompt_id?: string; error?: string };
  if (!res.ok || !json.prompt_id) {
    throw new Error(json.error || "Failed to queue ComfyUI workflow");
  }
  return json.prompt_id;
}

export interface ComfyOutputAsset {
  filename: string;
  subfolder: string;
  type: string;
  viewUrl: string;
}

export function buildComfyViewUrl(
  comfyUrl: string,
  filename: string,
  subfolder: string = "",
  type: string = "output"
): string {
  const q = new URLSearchParams({
    comfyUrl,
    filename,
    subfolder,
    type
  });
  return `/api/local-ai/comfyui/view?${q.toString()}`;
}

export async function pollComfyHistory(
  comfyUrl: string,
  promptId: string,
  onProgress?: (pct: number, msg: string) => void,
  mode: LocalConnectionMode = "server_proxy"
): Promise<ComfyOutputAsset> {
  const maxPolls = 180;
  const origin = normalizeLoopbackOrigin(comfyUrl);

  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const pct = Math.min(94, 15 + Math.round((i / maxPolls) * 80));
    onProgress?.(pct, `ComfyUI កំពុង Render (${(i * 1.5).toFixed(0)}s)...`);

    const targetUrl =
      mode === "browser_direct" && origin
        ? `${origin}/history/${encodeURIComponent(promptId)}`
        : `/api/local-ai/comfyui/history/${encodeURIComponent(promptId)}?${new URLSearchParams({ comfyUrl }).toString()}`;

    const res = await fetch(targetUrl);
    if (!res.ok) continue;

    const history = (await res.json().catch(() => ({}))) as Record<
      string,
      {
        outputs?: Record<
          string,
          {
            gifs?: Array<{ filename: string; subfolder?: string; type?: string }>;
            videos?: Array<{ filename: string; subfolder?: string; type?: string }>;
            images?: Array<{ filename: string; subfolder?: string; type?: string }>;
          }
        >;
      }
    >;

    const entry = history[promptId];
    if (!entry || !entry.outputs) continue;

    for (const nodeOut of Object.values(entry.outputs)) {
      const candidate =
        nodeOut.videos?.[0] || nodeOut.gifs?.[0] || nodeOut.images?.[0];
      if (candidate?.filename) {
        const subfolder = candidate.subfolder || "";
        const type = candidate.type || "output";
        if (mode === "browser_direct" && origin) {
          const directQs = new URLSearchParams({
            filename: candidate.filename,
            subfolder,
            type
          });
          const mediaRes = await fetch(`${origin}/view?${directQs.toString()}`);
          const blob = await mediaRes.blob();
          return {
            filename: candidate.filename,
            subfolder,
            type,
            viewUrl: URL.createObjectURL(blob)
          };
        }
        return {
          filename: candidate.filename,
          subfolder,
          type,
          viewUrl: buildComfyViewUrl(comfyUrl, candidate.filename, subfolder, type)
        };
      }
    }
  }
  throw new Error("ComfyUI render timed out waiting for output file");
}

export async function synthesizeWithLocalTts(params: {
  endpoints: LocalAiEndpointsConfig;
  engine: LocalTtsEngineId;
  text: string;
  emotion: CinemaEmotionMode;
  characterId: string;
  refAudioBase64?: string;
}): Promise<{
  audioUrl: string;
  audioBlob: Blob;
  usedFallback: boolean;
  engineLabel: string;
}> {
  const { endpoints, engine, text, emotion, characterId, refAudioBase64 } = params;

  if (engine !== "khmer_neural_fallback") {
    const endpointUrl = engine === "f5_tts" ? endpoints.f5TtsUrl : endpoints.xttsUrl;
    const origin = normalizeLoopbackOrigin(endpointUrl);

    // 1. Try direct browser-to-PC local TTS endpoint first (if running locally with CORS)
    if (origin) {
      try {
        const path = engine === "xtts_v2" ? "/tts_to_audio" : "/api/tts";
        const directRes = await fetch(`${origin}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            language: "km",
            emotion,
            ref_audio_base64: refAudioBase64
          })
        });
        const ct = directRes.headers.get("content-type") || "";
        if (directRes.ok && ct.includes("audio")) {
          const blob = await directRes.blob();
          return {
            audioUrl: URL.createObjectURL(blob),
            audioBlob: blob,
            usedFallback: false,
            engineLabel: engine === "f5_tts" ? "Local F5-TTS (Direct PC)" : "Local XTTS-v2 (Direct PC)"
          };
        }
      } catch {
        // try server proxy
      }
    }

    // 2. Try server proxy /api/local-ai/tts
    try {
      const res = await fetch("/api/local-ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engine,
          endpointUrl,
          text,
          emotion,
          refAudioBase64
        })
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("audio")) {
        const blob = await res.blob();
        return {
          audioUrl: URL.createObjectURL(blob),
          audioBlob: blob,
          usedFallback: false,
          engineLabel: engine === "f5_tts" ? "Local F5-TTS" : "Local XTTS-v2"
        };
      }
    } catch {
      // Fall through gracefully to built-in Khmer Neural TTS
    }
  }

  // 3. Built-in Khmer Neural Studio Voice Fallback tuned by emotional state
  const emotionProsody: Record<CinemaEmotionMode, { rate: string; pitch: string }> = {
    normal: { rate: "-2%", pitch: "+0Hz" },
    excited: { rate: "+10%", pitch: "+6Hz" },
    crying: { rate: "-12%", pitch: "+4Hz" },
    heroic: { rate: "-5%", pitch: "-6Hz" },
    whisper: { rate: "-10%", pitch: "-3Hz" }
  };
  const prosody = emotionProsody[emotion] || emotionProsody.normal;
  const preset =
    emotion === "heroic"
      ? STUDIO_PRESETS.broadcast
      : emotion === "crying"
        ? STUDIO_PRESETS.natural
        : STUDIO_PRESETS.cinematic;

  const fallback = await synthesizeSceneAudio(
    {
      id: `cinema-tts-${Date.now()}`,
      characterId,
      emotion,
      text,
      rate: prosody.rate,
      pitch: prosody.pitch
    },
    preset
  );

  return {
    audioUrl: fallback.audioUrl,
    audioBlob: fallback.audioBlob,
    usedFallback: engine !== "khmer_neural_fallback",
    engineLabel: "Khmer Neural Studio Voice"
  };
}
