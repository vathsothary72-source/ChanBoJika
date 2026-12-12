import {
  MediaAsset,
  StoryProject,
  TimelineClip,
  TrackId,
  TrackMetaState
} from "../types";
import { getCharacter } from "../data/characters";
import { REAL_STICKERS } from "../data/studioAssets";

export const DEFAULT_TRACK_STATES: Record<TrackId, TrackMetaState> = {
  video: { hidden: false, muted: false, locked: false },
  visualizer: { hidden: false, muted: false, locked: false },
  audio: { hidden: false, muted: false, locked: false },
  music: { hidden: false, muted: false, locked: false },
  text: { hidden: false, muted: false, locked: false },
  sticker: { hidden: false, muted: false, locked: false },
  effect: { hidden: false, muted: false, locked: false }
};

export const INITIAL_MEDIA_ASSETS: MediaAsset[] = [
  ...REAL_STICKERS.map((s) => ({
    id: s.id,
    name: s.khmerName,
    type: "image" as const,
    url: s.imageUrl,
    thumbnail: s.imageUrl
  }))
];

export function buildInitialTimelineFromProject(project: StoryProject): TimelineClip[] {
  const clips: TimelineClip[] = [];
  let cursor = 0;

  project.scenes.slice(0, 12).forEach((sc, idx) => {
    const char = getCharacter(sc.characterId);
    const hasRealVideo = Boolean(sc.videoUrl);
    const hasRealAudio = Boolean(sc.audioUrl);
    if (!hasRealVideo && !hasRealAudio && !sc.text.trim()) return;

    const dur = Math.max(
      2.5,
      sc.duration || Math.min(6, Math.max(3.2, sc.text.length * 0.08))
    );

    if (hasRealVideo) {
      clips.push({
        id: `clip-video-${sc.id}`,
        trackId: "video",
        name: `Video_${idx + 1}_${char.name}.webm`,
        startTime: cursor,
        duration: dur,
        color: "#0891B2",
        mediaType: "video",
        mediaUrl: sc.videoUrl,
        sceneId: sc.id,
        characterId: sc.characterId,
        opacity: 1,
        scale: 1,
        speed: 1,
        transition: "dissolve"
      });
    }

    if (hasRealAudio) {
      clips.push({
        id: `clip-audio-${sc.id}`,
        trackId: "audio",
        name: `${char.khmerName} Voice`,
        startTime: cursor,
        duration: dur,
        color: "#059669",
        mediaType: "audio",
        mediaUrl: sc.audioUrl,
        sceneId: sc.id,
        characterId: sc.characterId,
        volume: 1,
        speed: 1
      });
    }

    if ((hasRealVideo || hasRealAudio) && sc.text.trim()) {
      clips.push({
        id: `clip-text-${sc.id}`,
        trackId: "text",
        name: `ឈុត ${idx + 1}: ${char.khmerName}`,
        startTime: cursor,
        duration: dur,
        color: "#7C3AED",
        mediaType: "text",
        sceneId: sc.id,
        characterId: sc.characterId,
        text: sc.text
      });
    }

    if (hasRealVideo || hasRealAudio) {
      cursor += dur;
    }
  });

  return clips;
}
