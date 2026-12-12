/**
 * Real Audio Bed & Silent MediaRecorder Keep-Alive Engine
 * Zero procedural oscillators or synthetic noise generators.
 * Supports real uploaded MP3/WAV/OGG music files with smooth sidechain ducking around dialogue.
 */

export function attachSilentAudioKeepAlive(
  audioCtx: AudioContext,
  targetNode: AudioNode,
  startEpoch?: number
): { stop: () => void } {
  const sampleRate = Math.max(8000, audioCtx.sampleRate || 44100);
  const silentBuf = audioCtx.createBuffer(1, sampleRate, sampleRate);
  const src = audioCtx.createBufferSource();
  src.buffer = silentBuf;
  src.loop = true;

  const zeroGain = audioCtx.createGain();
  zeroGain.gain.value = 0;

  src.connect(zeroGain);
  zeroGain.connect(targetNode);
  src.start(startEpoch ?? audioCtx.currentTime);

  return {
    stop: () => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
      try {
        zeroGain.disconnect();
      } catch {
        // ignore
      }
    }
  };
}

export async function attachUploadedAudioBed(params: {
  audioCtx: AudioContext;
  targetNode: AudioNode;
  file: File;
  startEpoch: number;
  totalDurationSec: number;
  baseGain?: number;
  duckedGain?: number;
  speechWindows?: Array<{ startSec: number; endSec: number }>;
}): Promise<{ masterGain: GainNode; stop: () => void }> {
  const {
    audioCtx,
    targetNode,
    file,
    startEpoch,
    totalDurationSec,
    baseGain = 0.42,
    duckedGain = 0.14,
    speechWindows = []
  } = params;

  const ab = await file.arrayBuffer();
  const decoded = await audioCtx.decodeAudioData(ab.slice(0));

  const masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(0.0001, startEpoch);
  masterGain.gain.linearRampToValueAtTime(baseGain, startEpoch + 0.25);

  speechWindows.forEach((win) => {
    const tStart = Math.max(startEpoch, startEpoch + win.startSec - 0.1);
    const tEnd = Math.max(tStart + 0.05, startEpoch + win.endSec + 0.08);
    masterGain.gain.setTargetAtTime(duckedGain, tStart, 0.12);
    masterGain.gain.setTargetAtTime(baseGain, tEnd, 0.22);
  });

  const fadeOutStart = Math.max(startEpoch + 0.3, startEpoch + totalDurationSec - 0.5);
  masterGain.gain.setTargetAtTime(0.0001, fadeOutStart, 0.28);
  masterGain.connect(targetNode);

  const src = audioCtx.createBufferSource();
  src.buffer = decoded;
  src.loop = true;
  src.connect(masterGain);
  src.start(startEpoch);

  return {
    masterGain,
    stop: () => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
      try {
        masterGain.disconnect();
      } catch {
        // ignore
      }
    }
  };
}
