import React from "react";
import { Cpu, Sparkles } from "lucide-react";
import { AiEngineId, AiTaskKind } from "../types";
import {
  AI_ENGINE_PROFILES,
  getAiEngineProfile,
  resolveAutoAiEngine
} from "../utils/aiRegistry";
import { useOwnerMode } from "../utils/ownerContext";

interface AiEngineSelectorProps {
  value: AiEngineId;
  onChange: (next: AiEngineId) => void;
  taskHint?: AiTaskKind;
  compact?: boolean;
  label?: string;
  forceVisible?: boolean;
}

export const AiEngineSelector: React.FC<AiEngineSelectorProps> = ({
  value,
  onChange,
  taskHint = "story",
  compact = false,
  label,
  forceVisible = false
}) => {
  const { isOwnerUnlocked, showDevToolsInStudio } = useOwnerMode();

  if (!forceVisible && (!isOwnerUnlocked || !showDevToolsInStudio)) {
    return null;
  }

  const effectiveId = value === "auto" ? resolveAutoAiEngine(taskHint) : value;
  const effectiveProfile = getAiEngineProfile(effectiveId);

  return (
    <div className="flex items-center gap-2 min-w-0">
      {!compact && (
        <span className="text-[11px] font-medium text-[var(--studio-muted)] flex items-center gap-1 whitespace-nowrap shrink-0">
          {value === "auto" ? (
            <Sparkles className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
          ) : (
            <Cpu className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
          )}
          <span>{label || "AI Engine"}</span>
        </span>
      )}
      <div className="relative flex items-center min-w-0">
        <select
          aria-label="Select AI Engine"
          value={value}
          onChange={(e) => onChange(e.target.value as AiEngineId)}
          title={
            value === "auto"
              ? `Auto AI -> ${effectiveProfile.name}`
              : effectiveProfile.khmerRole
          }
          className={`rounded-lg studio-input border hover:border-cyan-400/60 focus:border-cyan-400 focus:outline-none font-semibold cursor-pointer truncate ${
            compact ? "px-2.5 py-1.5 text-[11px] max-w-[168px]" : "px-3 py-1.5 text-xs max-w-[240px]"
          }`}
        >
          {AI_ENGINE_PROFILES.map((engine) => (
            <option key={engine.id} value={engine.id}>
              {engine.id === "auto"
                ? `Auto AI (${getAiEngineProfile(resolveAutoAiEngine(taskHint)).shortLabel})`
                : engine.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
