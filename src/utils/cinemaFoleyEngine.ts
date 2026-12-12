import { CinemaEmotionMode, RealAudioTrackLayer } from "../types";
import { encodeAudioBufferToWavBlob } from "./ambientAudioEngine";

function createEmotionFilter(ctx: BaseAudioContext, emotion: CinemaEmotionMode): AudioNode {
  const filter = ctx.createBiquadFilter();
  if (emotion === "crying") {
    filter.type = "highpass";
    filter.frequency.value = 110;
  } else if (emotion === "heroic") {
    filter.type = "lowshelf";
    filter.frequency.value = 180;
    filter.gain.value = 3.2;
  } else if (emotion === "whisper") {
    filter.type = "bandpass";
    filter.frequency.value = 1750;
    filter.Q.value = 0.85;
  } else {
    filter.type = "peaking";
    filter.frequency.value = 2400;
    filter.gain.value = 1.6;
  }
  return filter;
}

export async function mixRealAudioTracksToWav(params: {
  voiceBlob: Blob | null;
  tracks: RealAudioTrackLayer[];
  emotion: CinemaEmotionMode;
  voiceGain: number;
  minDurationSec?: number;
}): Promise<{ audioUrl: string; audioBlob: Blob; duration: number }> {
  const { voiceBlob, tracks, emotion, voiceGain, minDurationSec = 4 } = params;
  const activeTracks = tracks.filter((t) => t.enabled);

  if (!voiceBlob && activeTracks.length === 0) {
    throw new Error("សូមបង្កើតសំឡេងនិយាយ ឬ Upload/ថតសំឡេងពិតយ៉ាងតិច ១ Track ជាមុនសិន!");
  }

  const TempCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new TempCtx();

  let voiceBuffer: AudioBuffer | null = null;
  const decodedTracks: Array<{ layer: RealAudioTrackLayer; buffer: AudioBuffer }> = [];

  try {
    if (voiceBlob) {
      const ab = await voiceBlob.arrayBuffer();
      voiceBuffer = await decodeCtx.decodeAudioData(ab.slice(0));
    }

    for (const layer of activeTracks) {
      try {
        const ab = await layer.blob.arrayBuffer();
        const buf = await decodeCtx.decodeAudioData(ab.slice(0));
        decodedTracks.push({ layer, buffer: buf });
      } catch (err) {
        console.warn(`Skipping undecodable audio track "${layer.name}":`, err);
      }
    }
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  if (!voiceBuffer && decodedTracks.length === 0) {
    throw new Error("មិនអាចអានទិន្នន័យសំឡេងបានទេ សូមសាកល្បងឯកសារ WAV ឬ MP3 ផ្សេងទៀត។");
  }

  const maxTrackSpan = decodedTracks.reduce((max, item) => {
    const span = item.layer.offsetSec + (item.layer.loop ? minDurationSec : item.buffer.duration);
    return Math.max(max, span);
  }, 0);

  const totalSec = Math.max(minDurationSec, voiceBuffer?.duration || 0, maxTrackSpan);
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(2, Math.ceil(totalSec * sampleRate), sampleRate);

  const masterComp = offline.createDynamicsCompressor();
  masterComp.threshold.value = -13;
  masterComp.ratio.value = 3.2;
  masterComp.connect(offline.destination);

  // Schedule Voice track cleanly
  if (voiceBuffer) {
    const vSrc = offline.createBufferSource();
    vSrc.buffer = voiceBuffer;
    const eq = createEmotionFilter(offline, emotion);
    const vGain = offline.createGain();
    vGain.gain.value = Math.max(0, Math.min(1.6, voiceGain));
    vSrc.connect(eq);
    eq.connect(vGain);
    vGain.connect(masterComp);
    vSrc.start(0);
  }

  // Schedule Real Uploaded / Recorded Tracks with automatic speech ducking
  for (const { layer, buffer } of decodedTracks) {
    const src = offline.createBufferSource();
    src.buffer = buffer;
    src.loop = layer.loop;

    const g = offline.createGain();
    const baseVol = Math.max(0, Math.min(1.5, layer.volume));
    const startAt = Math.max(0, layer.offsetSec);
    const duckedVol = voiceBuffer ? baseVol * 0.42 : baseVol;

    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(duckedVol, startAt + 0.18);
    if (voiceBuffer && voiceBuffer.duration < totalSec - 0.3) {
      g.gain.setValueAtTime(duckedVol, voiceBuffer.duration);
      g.gain.linearRampToValueAtTime(baseVol, voiceBuffer.duration + 0.35);
    }

    const endFadeAt = Math.max(startAt + 0.2, totalSec - 0.25);
    g.gain.setValueAtTime(voiceBuffer ? duckedVol : baseVol, endFadeAt);
    g.gain.linearRampToValueAtTime(0.0001, totalSec);

    src.connect(g);
    g.connect(masterComp);
    src.start(startAt);
    if (layer.loop) {
      src.stop(totalSec);
    }
  }

  const rendered = await offline.startRendering();
  const audioBlob = encodeAudioBufferToWavBlob(rendered);
  const audioUrl = URL.createObjectURL(audioBlob);
  return { audioUrl, audioBlob, duration: rendered.duration };
}
