import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Send,
  X,
  Code2,
  Check,
  RotateCcw,
  RefreshCw,
  FileCode,
  Sparkles,
  Play,
  AlertTriangle,
  Users,
  Trash2,
  Activity,
  CheckCircle2,
  XCircle
} from "lucide-react";
import {
  AgentAppAction,
  AgentChatMessage,
  AgentCodePatch,
  AiEngineId,
  AiLiveDiagnosticResult,
  BrandConfig,
  StoryProject,
  StudioTab
} from "../types";
import { AI_AGENT_TEAM, getAiEngineProfile } from "../utils/aiRegistry";
import { AiEngineSelector } from "./AiEngineSelector";

interface WorkspaceFileInfo {
  path: string;
  bytes: number;
  lines: number;
}

interface AgentsAssistantChatProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  selectedAiEngine: AiEngineId;
  onChangeAiEngine: (engine: AiEngineId) => void;
  currentTab: StudioTab;
  project: StoryProject;
  brandConfig: BrandConfig;
  timelineClipCount: number;
  onExecuteAppAction: (action: AgentAppAction) => Promise<string>;
}

const QUICK_COMMANDS: Array<{ label: string; prompt: string }> = [
  {
    label: "និពន្ធសាច់រឿងថ្មី ៥ ឈុត",
    prompt: "សូមឲ្យ Script Agent បង្កើតសាច់រឿងថ្មី ៥ ឈុត អំពីវីរនារីការពារប្រាសាទបុរាណ រួចបញ្ចូលក្នុងកម្មវិធីភ្លាម"
  },
  {
    label: "បើកផ្ទាំងកាត់ត Pro",
    prompt: "សូមបើកផ្ទាំង កាត់ត Pro (chik_along) ដើម្បីកាត់តវីដេអូ និងបញ្ចូលសំឡេងផ្ទាល់ខ្លួន"
  },
  {
    label: "ប្តូរទៅ Kling v3 & ភាពយន្ត AI",
    prompt: "ប្តូរ AI Engine ទៅ Kling v3 Standard I2V រួចបើកផ្ទាំង ភាពយន្ត AI"
  },
  {
    label: "ពិនិត្យកូដ src/components/Header.tsx",
    prompt: "សូមឲ្យ Code Architect Agent អាន src/components/Header.tsx ហើយពន្យល់ពីរចនាសម្ព័ន្ធ និងចំណុចល្អៗរបស់វា"
  }
];

export const AgentsAssistantChat: React.FC<AgentsAssistantChatProps> = ({
  isOpen,
  onToggleOpen,
  selectedAiEngine,
  onChangeAiEngine,
  currentTab,
  project,
  brandConfig,
  timelineClipCount,
  onExecuteAppAction
}) => {
  const [messages, setMessages] = useState<AgentChatMessage[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      timestamp: Date.now(),
      activeAgent: {
        id: "orchestrator",
        name: "Chief Studio Director",
        engine: "auto"
      },
      text: "សួស្តី! ក្រុមការងារ AI Agents ទាំង ៦ ជំនាញ (Seedance 2.5, Kling 4.0 4K 21:9, Hailuo 2.3, Claude Opus 5.5, Haiku 5.5, Gemini 3.1 Pro, Flash Image, Kling v3, MiniMax H3 Max & M3.1 Flash) រួចរាល់ទទួលបញ្ជា! អ្នកអាចបញ្ជាឲ្យផលិតរឿង បង្កើត Hybrid Film / Director Storyboard បើកមុខងារ ឬពិនិត្យនិងកែប្រែកូដពិតក្នុង src/ ដោយមានការផ្ទៀងផ្ទាត់ TypeScript ស្វ័យប្រវត្តិ។"
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showFilesDrawer, setShowFilesDrawer] = useState(false);
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceFileInfo[]>([]);
  const [attachedFile, setAttachedFile] = useState<string>("");
  const [patchingId, setPatchingId] = useState<string | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [isVerifyingAll, setIsVerifyingAll] = useState(false);
  const [verifyReport, setVerifyReport] = useState<{
    checkedAt: number;
    allPassed: boolean;
    healthyCount: number;
    totalCount: number;
    ttsReady: boolean;
    results: AiLiveDiagnosticResult[];
  } | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [aiStatusInfo, setAiStatusInfo] = useState<{
    hasGemini: boolean;
    hasAnthropic: boolean;
    hasMiniMax: boolean;
    hasKling: boolean;
    hasSeedance: boolean;
    activeGeminiPrimary?: string;
    activeGeminiFallback?: string;
    activeTranscribeModel?: string;
    activeLiveModel?: string;
    sdkVersion?: string;
  } | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (workspaceFiles.length === 0) {
      fetch("/api/agents/workspace-files")
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data?.files)) {
            setWorkspaceFiles(data.files);
          }
        })
        .catch(() => {});
    }
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.hasGemini === "boolean") {
          setAiStatusInfo(data);
        }
      })
      .catch(() => {});
  }, [isOpen, workspaceFiles.length]);

  const updatePatchState = (
    messageId: string,
    patchId: string,
    updates: Partial<AgentCodePatch>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== messageId || !m.proposedCodePatches
          ? m
          : {
              ...m,
              proposedCodePatches: m.proposedCodePatches.map((p) =>
                p.id === patchId ? { ...p, ...updates } : p
              )
            }
      )
    );
  };

  const handleApplyPatch = async (messageId: string, patch: AgentCodePatch) => {
    setPatchingId(patch.id);
    try {
      const res = await fetch("/api/agents/apply-patch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetFile: patch.targetFile,
          searchBlock: patch.searchBlock,
          replaceBlock: patch.replaceBlock,
          descriptionKhmer: patch.descriptionKhmer
        })
      });
      const data = await res.json();
      if (!res.ok || !data.applied) {
        updatePatchState(messageId, patch.id, {
          applied: false,
          rolledBack: !!data.rolledBack,
          errorMsg:
            data.error ||
            "មិនអាចអនុវត្តការកែប្រែកូដបានទេ (បានការពារមិនឲ្យខូចកម្មវិធី)"
        });
        return;
      }

      updatePatchState(messageId, patch.id, {
        applied: true,
        rolledBack: false,
        backupId: data.backupId,
        errorMsg: undefined
      });
    } catch (err: unknown) {
      updatePatchState(messageId, patch.id, {
        errorMsg: err instanceof Error ? err.message : "Network error applying patch"
      });
    } finally {
      setPatchingId(null);
    }
  };

  const handleRollbackPatch = async (messageId: string, patch: AgentCodePatch) => {
    if (!patch.backupId) return;
    setPatchingId(patch.id);
    try {
      const res = await fetch("/api/agents/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backupId: patch.backupId })
      });
      const data = await res.json();
      if (res.ok && data.rolledBack) {
        updatePatchState(messageId, patch.id, {
          applied: false,
          rolledBack: true,
          backupId: undefined
        });
      }
    } finally {
      setPatchingId(null);
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const textToSend = (overridePrompt ?? inputText).trim();
    if (!textToSend || isSending) return;

    const userMsg: AgentChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: textToSend,
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overridePrompt) setInputText("");
    setIsSending(true);

    try {
      const res = await fetch("/api/agents/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          selectedModel: selectedAiEngine,
          readFilePaths: attachedFile ? [attachedFile] : [],
          appContext: {
            currentTab,
            projectTitle: project.title,
            sceneCount: project.scenes.length,
            timelineClipCount,
            brandName: brandConfig.brandName,
            selectedAiEngine
          }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Agents team failed to respond");
      }

      const executedLogs: string[] = [];
      if (Array.isArray(data.appActions)) {
        for (const action of data.appActions as AgentAppAction[]) {
          try {
            const log = await onExecuteAppAction(action);
            if (log) executedLogs.push(log);
          } catch (actErr: unknown) {
            executedLogs.push(
              `Action warning: ${actErr instanceof Error ? actErr.message : "Failed"}`
            );
          }
        }
      }

      const assistantMsg: AgentChatMessage = {
        id: `agent-${Date.now()}`,
        role: "assistant",
        text: data.replyKhmer || "បានបំពេញបញ្ជារួចរាល់!",
        timestamp: Date.now(),
        activeAgent: data.activeAgent,
        resolvedEngine: data.resolvedEngine,
        liveBackendModel: data.liveBackendModel,
        providerMode: data.providerMode,
        latencyMs: data.latencyMs,
        appActions: data.appActions,
        proposedCodePatches: data.proposedCodePatches,
        executedActions: executedLogs
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: `សូមអភ័យទោស! មានបញ្ហាក្នុងការទាក់ទងក្រុម AI Agents៖ ${
            err instanceof Error ? err.message : "Unknown error"
          }`,
          timestamp: Date.now()
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleRunVerifyAll = async () => {
    setShowDiagnostics(true);
    setIsVerifyingAll(true);
    setVerifyError(null);
    try {
      const res = await fetch("/api/ai/verify-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Diagnostic check failed");
      }
      setVerifyReport(data);
    } catch (err: unknown) {
      setVerifyError(err instanceof Error ? err.message : "Failed to verify all AIs");
    } finally {
      setIsVerifyingAll(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => onToggleOpen(true)}
        title="បើក Agents Assistant Chat Box"
        className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:brightness-110 text-slate-950 font-bold text-xs shadow-[0_8px_28px_rgba(34,211,238,0.45)] flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
      >
        <Bot className="w-4 h-4 shrink-0" />
        <span className="whitespace-nowrap">Agents Assistant</span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Agents Assistant Chat Box"
      className="studio-workspace-root fixed bottom-4 right-4 z-50 w-[460px] max-w-[calc(100vw-24px)] h-[660px] max-h-[calc(100vh-24px)] rounded-2xl bg-[#060B18] border border-cyan-400/40 shadow-[0_18px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-slate-100"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#040814] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 flex items-center justify-center text-slate-950 shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              Agents Assistant Team
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              បញ្ជាក្រុម AI ទាំងអស់ · កូដពិត &amp; កម្មវិធីទាំងមូល
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleRunVerifyAll()}
            disabled={isVerifyingAll}
            title="តេស្ត AI ទាំង ១១ ម៉ាស៊ីន & TTS ផ្ទាល់"
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
              showDiagnostics
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                : "bg-[#0B152C] border-cyan-400/40 text-cyan-200 hover:text-white"
            }`}
          >
            <Activity className={`w-3.5 h-3.5 ${isVerifyingAll ? "animate-spin" : ""}`} />
            <span>{isVerifyingAll ? "កំពុងតេស្ត..." : "តេស្ត AI ទាំង ១១"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFilesDrawer((s) => !s)}
            title="ភ្ជាប់ File កូដពី src/"
            className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
              showFilesDrawer || attachedFile
                ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                : "bg-[#0B152C] border-slate-800 text-slate-300 hover:text-white"
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setMessages((prev) => prev.slice(0, 1))
            }
            title="សម្អាតប្រវត្តិសន្ទនា"
            className="p-1.5 rounded-lg bg-[#0B152C] border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleOpen(false)}
            aria-label="Close Agents Assistant"
            className="p-1.5 rounded-lg bg-[#0B152C] border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Auto / Select AI Engine Bar */}
      <div className="px-4 py-2 bg-[#081022] border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <AiEngineSelector
          value={selectedAiEngine}
          onChange={onChangeAiEngine}
          taskHint="agent_code"
          compact
          forceVisible
        />
        <span className="text-[10px] text-slate-400 font-mono truncate tabular-nums">
          Tab: {currentTab} · {AI_AGENT_TEAM.length} Agents
        </span>
      </div>

      {/* Specialist Team Strip */}
      <div className="px-3 py-2 bg-[#050A17] border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0 ml-1" />
        {AI_AGENT_TEAM.map((member) => (
          <button
            key={member.id}
            type="button"
            onClick={() =>
              setInputText((prev) =>
                prev.trim()
                  ? prev
                  : `[${member.name}] `
              )
            }
            title={`${member.khmerTitle} (${getAiEngineProfile(member.defaultEngine).name}): ${member.specialty}`}
            className="px-2 py-1 rounded-md bg-[#0B152C] hover:bg-[#13244A] border border-slate-800 text-[10px] font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {member.khmerTitle}
          </button>
        ))}
      </div>

      {/* Optional File Context Selector */}
      {showFilesDrawer && (
        <div className="px-4 py-2.5 bg-[#091227] border-b border-cyan-400/25 space-y-1.5 shrink-0">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-cyan-200 font-semibold">
              ជ្រើសរើស File កូដពិត (src/) ឲ្យ Agent អាន និងកែប្រែ៖
            </span>
            {attachedFile && (
              <button
                type="button"
                onClick={() => setAttachedFile("")}
                className="text-[10px] text-amber-300 hover:underline cursor-pointer"
              >
                ដកចេញ
              </button>
            )}
          </div>
          <select
            value={attachedFile}
            onChange={(e) => setAttachedFile(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-400"
          >
            <option value="">ស្វ័យប្រវត្តិ (Auto-detect target file)</option>
            {workspaceFiles.map((f) => (
              <option key={f.path} value={f.path}>
                {f.path} ({f.lines} lines)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Live All-8 AI Verification Monitor */}
      {showDiagnostics && (
        <div className="px-4 py-3 bg-[#071024] border-b border-emerald-400/30 space-y-2 max-h-60 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-emerald-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              លទ្ធផលតេស្ត AI ពិតទាំង {verifyReport?.totalCount ?? 11} &amp; TTS
            </span>
            <div className="flex items-center gap-2">
              {verifyReport && (
                <span className="font-mono text-[10px] text-cyan-200 tabular-nums">
                  {verifyReport.healthyCount}/{verifyReport.totalCount} AI OK ·{" "}
                  {verifyReport.ttsReady ? "TTS Ready" : "TTS Issue"}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowDiagnostics(false)}
                className="text-slate-400 hover:text-white text-[10px] cursor-pointer"
              >
                លាក់
              </button>
            </div>
          </div>

          {aiStatusInfo && (
            <div className="p-2 rounded-lg bg-[#050C1B] border border-cyan-400/25 text-[10px] space-y-1 text-slate-300">
              <div className="font-semibold text-cyan-200">
                Primary: {aiStatusInfo.activeGeminiPrimary || "gemini-4-hydrogen"} · Lite: {aiStatusInfo.activeGeminiFallback || "gemini-3.5-flash-lite"} · STT: {aiStatusInfo.activeTranscribeModel || "gemini-3.5-transcribe"} · Live: {aiStatusInfo.activeLiveModel || "gemini-4-live"}
              </div>
              <div>
                Keys: Gemini {aiStatusInfo.hasGemini ? "✓" : "✗"} · Claude {aiStatusInfo.hasAnthropic ? "✓" : "→ Gemini"} · MiniMax {aiStatusInfo.hasMiniMax ? "✓" : "→ Gemini"} · Kling {aiStatusInfo.hasKling ? "✓" : "→ Gemini"} · Seedance {aiStatusInfo.hasSeedance ? "✓" : "→ Gemini"}
              </div>
            </div>
          )}

          {isVerifyingAll && (
            <div className="py-3 text-center text-[11px] text-cyan-200 flex items-center justify-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-300" />
              <span>កំពុងដំណើរការតេស្ត AI ទាំង ១១ ជាបន្តបន្ទាប់...</span>
            </div>
          )}

          {verifyError && (
            <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-200">
              {verifyError}
            </div>
          )}

          {verifyReport && !isVerifyingAll && (
            <div className="grid grid-cols-1 gap-1.5">
              {verifyReport.results.map((item) => (
                <div
                  key={item.engineId}
                  className={`p-2 rounded-lg border text-[11px] space-y-0.5 ${
                    item.ok
                      ? "bg-[#050C1B] border-emerald-500/30"
                      : "bg-rose-950/40 border-rose-500/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-white truncate">
                      {item.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="truncate">{item.name}</span>
                    </div>
                    <span className="font-mono text-[10px] text-amber-300 shrink-0 tabular-nums">
                      {item.liveBackendModel} · {item.latencyMs}ms
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate pl-5">
                    {item.ok ? item.sampleReplyKhmer : item.error}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1.5 ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            {msg.role === "assistant" && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 px-1">
                <span className="font-semibold text-cyan-300">
                  {msg.activeAgent?.name || "Agents Team"}
                </span>
                {(msg.resolvedEngine || msg.activeAgent?.engine) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-300">
                      {msg.resolvedEngine || msg.activeAgent?.engine}
                    </span>
                  </>
                )}
                {msg.liveBackendModel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-emerald-300">
                      {msg.liveBackendModel}
                      {msg.latencyMs ? ` (${msg.latencyMs}ms)` : ""}
                    </span>
                  </>
                )}
              </div>
            )}

            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-indigo-600/35 border border-indigo-400/40 text-white"
                  : "bg-[#0B152C] border border-slate-800 text-slate-100"
              }`}
            >
              {msg.text}
            </div>

            {/* Executed Live App Actions */}
            {msg.executedActions && msg.executedActions.length > 0 && (
              <div className="max-w-[92%] w-full space-y-1">
                {msg.executedActions.map((act, idx) => (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/35 text-[11px] text-emerald-200 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{act}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Proposed Real Code Patches */}
            {msg.proposedCodePatches && msg.proposedCodePatches.length > 0 && (
              <div className="max-w-[95%] w-full space-y-2">
                {msg.proposedCodePatches.map((patch) => {
                  const isBusy = patchingId === patch.id;
                  return (
                    <div
                      key={patch.id}
                      className="rounded-xl bg-[#050A17] border border-cyan-400/35 p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-cyan-300 flex items-center gap-1.5 truncate">
                          <Code2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{patch.targetFile}</span>
                        </span>
                        {patch.applied && (
                          <span className="text-[10px] font-semibold text-emerald-300 shrink-0">
                            Applied &amp; Verified
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-300">{patch.descriptionKhmer}</p>

                      <div className="rounded-lg bg-black/50 border border-slate-800 p-2 font-mono text-[10px] overflow-x-auto max-h-36 space-y-1">
                        <div className="text-rose-300/90 whitespace-pre">
                          - {patch.searchBlock.slice(0, 320)}
                          {patch.searchBlock.length > 320 ? "..." : ""}
                        </div>
                        <div className="text-emerald-300/95 whitespace-pre">
                          + {patch.replaceBlock.slice(0, 360)}
                          {patch.replaceBlock.length > 360 ? "..." : ""}
                        </div>
                      </div>

                      {patch.errorMsg && (
                        <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-[11px] text-rose-200 flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                          <span>{patch.errorMsg}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {patch.applied && patch.backupId ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRollbackPatch(msg.id, patch)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[11px] font-semibold text-amber-200 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>ត្រឡប់កូដដើមវិញ (Rollback)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || !!patch.applied}
                            onClick={() => void handleApplyPatch(msg.id, patch)}
                            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <>
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                <span>កំពុងអនុវត្ត &amp; ផ្ទៀងផ្ទាត់ TS...</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                <span>Apply Code &amp; Verify TS</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {messages.length <= 2 && (
          <div className="space-y-1.5 pt-2">
            <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>បញ្ជារហ័ស (Quick Agent Commands):</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {QUICK_COMMANDS.map((cmd, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSending}
                  onClick={() => void handleSend(cmd.prompt)}
                  className="text-left px-3 py-2 rounded-lg bg-[#091227] hover:bg-[#122245] border border-slate-800 hover:border-cyan-400/40 text-[11px] text-cyan-100 transition-colors cursor-pointer"
                >
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Input Area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 bg-[#040814] border-t border-slate-800 space-y-2 shrink-0"
      >
        {attachedFile && (
          <div className="text-[10px] text-cyan-300 font-mono truncate px-1">
            Attached File: {attachedFile}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="បញ្ជាក្រុម AI Agents (ឧ. បង្កើតសាច់រឿង, បន្ថែមភ្លេង, កែ UI ឬកូដ src/)..."
            className="flex-1 px-3 py-2 rounded-xl bg-[#070E20] border border-slate-700 focus:border-cyan-400 focus:outline-none text-xs text-white placeholder:text-slate-500 resize-none"
          />
          <button
            type="submit"
            disabled={isSending || !inputText.trim()}
            aria-label="Send command to Agents"
            className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            {isSending ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
