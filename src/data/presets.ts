import { StoryProject } from "../types";

export function createEmptyStoryProject(): StoryProject {
  const now = Date.now();
  return {
    id: `project-${now}`,
    title: "",
    synopsis: "",
    eraRealm: "auto",
    scenes: [],
    createdAt: now,
    updatedAt: now
  };
}
