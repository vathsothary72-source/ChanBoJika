import React, { useState, useEffect, useCallback } from "react";
import {
  Download,
  Search,
  Link2,
  Film,
  Sparkles,
  Flame,
  BookOpen,
  Trophy,
  RefreshCw,
  Check,
  Trash2,
  Video,
  Globe,
  Clapperboard,
  Play,
  ArrowRight,
  Clipboard,
  X
} from "lucide-react";

export type DownloaderPlatform =
  | "hongguo"
  | "reelshort"
  | "kuaikaw"
  | "mydrama"
  | "wetv"
  | "web";

export interface DownloaderSeriesItem {
  id: string;
  platform: DownloaderPlatform;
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
  thumbnailUrl?: string | null;
  directMediaUrl?: string | null;
}

export interface DownloadedMediaItem {
  id: string;
  seriesTitle: string;
  episodeNumber: number;
  platform: DownloaderPlatform;
  quality: string;
  progress: number;
  status: "downloading" | "completed" | "error";
  videoUrl: string;
  durationSec: number;
  createdAt: number;
}

interface DownloaderWorkspaceProps {
  downloadedItems: DownloadedMediaItem[];
  onAddDownloadedItem: (item: DownloadedMediaItem) => void;
  onUpdateDownloadedItem: (id: string, patch: Partial<DownloadedMediaItem>) => void;
  onRemoveDownloadedItem: (id: string) => void;
  onSendToEditor: (videoUrl: string, durationSec: number, title: string) => void;
}

const PLATFORMS: {
  id: DownloaderPlatform;
  label: string;
  badge: string;
  color: string;
}[] = [
  { id: "hongguo", label: "Hongguo (红果短剧)", badge: "HG", color: "#F97316" },
  { id: "reelshort", label: "ReelShort", badge: "R", color: "#EF4444" },
  { id: "kuaikaw", label: "Kuaikaw", badge: "K", color: "#EC4899" },
  { id: "mydrama", label: "MyDrama", badge: "M", color: "#A855F7" },
  { id: "wetv", label: "WeTV", badge: "W", color: "#06B6D4" },
  { id: "web", label: "20+ Web Sources", badge: "WEB", color: "#3B82F6" }
];

const CONTENT_TYPES = [
  { id: "all", label: "ទាំងអស់ (All)", icon: Film },
  { id: "live_action", label: "រឿងមនុស្សពិត (Live-Action)", icon: Clapperboard },
  { id: "comic", label: "រឿងគំនូរជីវចល (Comic)", icon: BookOpen },
  { id: "ai_drama", label: "រឿង AI (AI Drama)", icon: Sparkles },
  { id: "rankings", label: "តារាងពេញនិយម (Rankings)", icon: Trophy }
] as const;

const GENRES = [
  { id: "All", label: "រឿងទាំងអស់ All Dramas" },
  { id: "Romance", label: "រឿងស្នេហា Romance" },
  { id: "Period", label: "រឿងបុរាណ Period" },
  { id: "Comeback", label: "តស៊ូជោគជ័យ Comeback" },
  { id: "Family", label: "រឿងគ្រួសារ Family" },
  { id: "Fantasy", label: "រឿងវេទមន្ត Fantasy" },
  { id: "Sci-Fi", label: "រឿងអនាគត Sci-Fi" },
  { id: "Action", label: "វាយប្រហារ Action" },
  { id: "Comedy", label: "រឿងកំប្លែង Comedy" },
  { id: "Drama", label: "រឿងជីវិត Drama" }
];


export const DownloaderWorkspace: React.FC<DownloaderWorkspaceProps> = ({
  downloadedItems,
  onAddDownloadedItem,
  onUpdateDownloadedItem,
  onRemoveDownloadedItem,
  onSendToEditor
}) => {
  const [platform, setPlatform] = useState<DownloaderPlatform>("hongguo");
  const [contentType, setContentType] = useState<string>("all");
  const [selectedGenre, setSelectedGenre] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [linkInput, setLinkInput] = useState<string>("");
  const [catalog, setCatalog] = useState<DownloaderSeriesItem[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);
  const [isResolvingLink, setIsResolvingLink] = useState<boolean>(false);
  const [selectedSeries, setSelectedSeries] = useState<DownloaderSeriesItem | null>(null);
  const [selectedEpisodes, setSelectedEpisodes] = useState<number[]>([1, 2]);
  const [episodePage, setEpisodePage] = useState<number>(0);
  const [quality, setQuality] = useState<string>("1080p Full HD");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewingItem, setPreviewingItem] = useState<DownloadedMediaItem | null>(null);

  const loadCatalog = useCallback(async () => {
    setIsLoadingCatalog(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams({
        platform: platform === "web" ? "all" : platform,
        contentType,
        genre: selectedGenre,
        q: searchQuery.trim()
      });
      const resp = await fetch(`/api/downloader/catalog?${params.toString()}`);
      if (!resp.ok) throw new Error("Failed to load catalog");
      const data = await resp.json();
      const items: DownloaderSeriesItem[] = data.items || [];
      setCatalog(items);
      if (items.length > 0) {
        setSelectedSeries((prev) =>
          prev && items.some((x) => x.id === prev.id) ? prev : items[0]
        );
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "មិនអាចផ្ទុកបញ្ជីរឿងបានទេ");
    } finally {
      setIsLoadingCatalog(false);
    }
  }, [platform, contentType, selectedGenre, searchQuery]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const handleResolveUrlOrId = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = linkInput.trim();
    if (!raw) {
      await loadCatalog();
      return;
    }
    setIsResolvingLink(true);
    setErrorMessage(null);
    try {
      const resp = await fetch("/api/downloader/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrId: raw, platform })
      });
      const data = await resp.json();
      if (!resp.ok || !data?.series) {
        throw new Error(data?.error || "មិនអាចវិភាគ Link ឬ Series ID បានទេ");
      }
      const resolved: DownloaderSeriesItem = {
        ...data.series,
        thumbnailUrl: data.thumbnailUrl || null,
        directMediaUrl: data.directMediaUrl || null
      };
      setSelectedSeries(resolved);
      setSelectedEpisodes([1]);
      setEpisodePage(0);
      setCatalog((prev) => [resolved, ...prev.filter((x) => x.id !== resolved.id)]);
      setStatusMessage(`បានរកឃើញ "${resolved.khmerTitle}" (${resolved.totalEpisodes} ភាគ)`);
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setErrorMessage(err?.message || "មានបញ្ហាក្នុងការស្វែងរក Link");
    } finally {
      setIsResolvingLink(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLinkInput(text.trim());
    } catch {
      setErrorMessage("សូមចុច Ctrl+V ដើម្បីបិទភ្ជាប់ Link ក្នុងប្រអប់ស្វែងរក");
    }
  };

  const toggleEpisode = (ep: number) => {
    setSelectedEpisodes((prev) =>
      prev.includes(ep) ? prev.filter((n) => n !== ep) : [...prev, ep].sort((a, b) => a - b)
    );
  };

  const handleStartDownload = async (autoSendToEditor: boolean = false) => {
    if (!selectedSeries) return;
    const eps = selectedEpisodes.length > 0 ? selectedEpisodes : [1];
    setErrorMessage(null);

    for (const ep of eps.slice(0, 5)) {
      const queueId = `dl-${selectedSeries.id}-ep${ep}-${Date.now()}`;
      onAddDownloadedItem({
        id: queueId,
        seriesTitle: selectedSeries.title,
        episodeNumber: ep,
        platform: selectedSeries.platform,
        quality,
        progress: 10,
        status: "downloading",
        videoUrl: "",
        durationSec: 4,
        createdAt: Date.now()
      });

      try {
        let finalUrl = "";
        let finalDuration = 4;

        if (selectedSeries.directMediaUrl) {
          onUpdateDownloadedItem(queueId, { progress: 45 });
          const proxyHref = `/api/downloader/proxy-media?url=${encodeURIComponent(
            selectedSeries.directMediaUrl
          )}&filename=${encodeURIComponent(`${selectedSeries.id}_EP${ep}.mp4`)}`;
          const mediaResp = await fetch(proxyHref);
          if (mediaResp.ok) {
            const blob = await mediaResp.blob();
            finalUrl = URL.createObjectURL(blob);
          }
        }

        if (!finalUrl) {
          throw new Error(
            "រឿងភាគនេះមិនទាន់មាន Direct Media URL ទេ — សូមបិទភ្ជាប់ Link MP4/M3U8 ផ្ទាល់!"
          );
        }

        onUpdateDownloadedItem(queueId, {
          progress: 100,
          status: "completed",
          videoUrl: finalUrl,
          durationSec: finalDuration
        });

        if (autoSendToEditor && ep === eps[0]) {
          onSendToEditor(finalUrl, finalDuration, `${selectedSeries.title} - EP ${ep}`);
        }
      } catch (err: any) {
        onUpdateDownloadedItem(queueId, { status: "error", progress: 0 });
        setErrorMessage(
          err?.message ||
            "រឿងភាគនេះមិនទាន់មាន Direct Media URL ទេ — សូមបិទភ្ជាប់ Link MP4/M3U8 ផ្ទាល់!"
        );
      }
    }

    setStatusMessage(
      autoSendToEditor
        ? `បានដំណើរការទាញយក និងបញ្ជូន "${selectedSeries.title}" ចូលកាត់ត Pro Editor!`
        : `បានដំណើរការទាញយក ${Math.min(5, eps.length)} ភាគរួចរាល់!`
    );
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const triggerBrowserSave = (item: DownloadedMediaItem) => {
    if (!item.videoUrl) return;
    const a = document.createElement("a");
    a.href = item.videoUrl;
    a.download = `JK_StudioAi_${item.seriesTitle.replace(/\s+/g, "_")}_EP${item.episodeNumber}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const totalEps = selectedSeries?.totalEpisodes || 25;
  const epsPerPage = 25;
  const maxEpPages = Math.max(1, Math.ceil(totalEps / epsPerPage));
  const pageStart = episodePage * epsPerPage + 1;
  const pageEnd = Math.min(totalEps, pageStart + epsPerPage - 1);
  const episodeNumbers = Array.from(
    { length: Math.max(0, pageEnd - pageStart + 1) },
    (_, i) => pageStart + i
  );

  const activePlatformMeta = PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0];

  return (
    <div className="space-y-4">
      {/* Top Multi-Platform Bar */}
      <div className="bg-[#070D1D] border border-cyan-400/25 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 via-pink-500 to-cyan-500 flex items-center justify-center text-white font-bold shadow-[0_0_16px_rgba(249,115,22,0.35)]">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <span>J.K StudioAi — Pro Drama &amp; Video Downloader</span>
                <span className="text-[10px] font-mono text-cyan-300 border border-cyan-400/40 bg-cyan-500/10 px-2 py-0.5 rounded">
                  MULTI-SOURCE 4K
                </span>
              </h2>
              <p className="text-[11px] text-slate-300">
                ទាញយករឿងភាគចិន-អន្តរជាតិ និងវីដេអូ Link ផ្ទាល់ រួចបញ្ជូនចូល Timeline កាត់តភ្លាមៗ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/35 text-xs font-semibold text-cyan-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCatalog ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Platform Switcher Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {PLATFORMS.map((pf) => {
            const isActive = platform === pf.id;
            return (
              <button
                key={pf.id}
                type="button"
                onClick={() => {
                  setPlatform(pf.id);
                  setSelectedGenre("All");
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                  isActive
                    ? "bg-[#121D38] text-white border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.22)]"
                    : "bg-[#050A17] text-slate-300 border-slate-800 hover:border-cyan-400/40 hover:text-white"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-extrabold text-white shrink-0"
                  style={{ backgroundColor: pf.color }}
                >
                  {pf.badge === "WEB" ? <Globe className="w-3 h-3" /> : pf.badge}
                </span>
                <span>{pf.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status / Error Banner */}
      {(statusMessage || errorMessage) && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            errorMessage
              ? "bg-rose-950/60 border-rose-400/40 text-rose-200"
              : "bg-cyan-950/60 border-cyan-400/40 text-cyan-100"
          }`}
        >
          <span>{errorMessage || statusMessage}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="text-xs px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Split Workspace: Left Episode & Queue Sidebar + Right Catalog & Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT SIDEBAR: Selected Series Details + Episode Selector + Download Queue */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
          <div className="bg-[#070D1D] border border-cyan-400/25 rounded-2xl p-4 space-y-3.5">
            {selectedSeries ? (
              <>
                <div className="flex gap-3">
                  {/* Self-contained Artwork Poster or verified og:image with clean fallback */}
                  <div
                    className="w-24 h-32 rounded-xl overflow-hidden border border-cyan-400/40 shrink-0 relative flex flex-col justify-between p-2"
                    style={{
                      background: `linear-gradient(155deg, ${selectedSeries.accentColor}55, #050914 68%, ${selectedSeries.secondaryColor}44)`
                    }}
                  >
                    {selectedSeries.thumbnailUrl ? (
                      <img
                        src={selectedSeries.thumbnailUrl}
                        alt={selectedSeries.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : null}
                    <div className="relative z-10 flex items-center justify-between">
                      <span className="px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono font-bold text-amber-300">
                        {selectedSeries.quality}
                      </span>
                    </div>
                    <div className="relative z-10 text-[10px] font-bold text-white leading-[1.6] drop-shadow">
                      {selectedSeries.title.slice(0, 18)}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3 className="text-sm font-bold text-white leading-[1.7] line-clamp-2">
                      {selectedSeries.title}
                    </h3>
                    <p className="text-[11px] text-cyan-200 line-clamp-2">
                      {selectedSeries.khmerTitle}
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-300 tabular-nums">
                      <span>{selectedSeries.totalEpisodes} ភាគ</span>
                      <span>·</span>
                      <span className="text-amber-300">★ {selectedSeries.rating}</span>
                    </div>
                  </div>
                </div>

                {/* Series URL / ID Quick Resolve */}
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 flex items-center gap-1.5 bg-[#040814] border border-cyan-400/30 rounded-xl px-2.5 py-1.5">
                    <Link2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <input
                      type="text"
                      value={linkInput || selectedSeries.sourceUrl}
                      onChange={(e) => setLinkInput(e.target.value)}
                      placeholder="បិទភ្ជាប់ Link ឬ Series ID..."
                      className="w-full bg-transparent text-[11px] text-slate-200 outline-none font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleResolveUrlOrId()}
                    disabled={isResolvingLink}
                    className="px-2.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isResolvingLink ? "..." : "ទាញ"}
                  </button>
                </div>

                {/* Episode Selector Grid */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-200 font-semibold">
                      ចំនួនភាគ: {selectedSeries.totalEpisodes} ភាគ (បានរើស {selectedEpisodes.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedEpisodes(
                          selectedEpisodes.length >= episodeNumbers.length ? [] : episodeNumbers
                        )
                      }
                      className="text-cyan-300 hover:text-amber-300 font-semibold cursor-pointer"
                    >
                      {selectedEpisodes.length >= episodeNumbers.length ? "ដកវិញ" : "រើសទំព័រនេះ"}
                    </button>
                  </div>

                  {maxEpPages > 1 && (
                    <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                      {Array.from({ length: Math.min(6, maxEpPages) }).map((_, idx) => {
                        const s = idx * epsPerPage + 1;
                        const e = Math.min(totalEps, s + epsPerPage - 1);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setEpisodePage(idx)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer shrink-0 ${
                              episodePage === idx
                                ? "bg-orange-500 text-white font-bold"
                                : "bg-[#050A17] text-slate-300 border border-slate-700"
                            }`}
                          >
                            {s}-{e}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-5 gap-1.5">
                    {episodeNumbers.map((ep) => {
                      const active = selectedEpisodes.includes(ep);
                      return (
                        <button
                          key={ep}
                          type="button"
                          onClick={() => toggleEpisode(ep)}
                          className={`py-1.5 rounded-lg text-xs font-mono font-bold tabular-nums transition-all cursor-pointer border ${
                            active
                              ? "bg-orange-500 border-orange-300 text-white shadow-[0_0_10px_rgba(249,115,22,0.4)]"
                              : "bg-[#050A17] border-slate-800 text-slate-300 hover:border-cyan-400/50"
                          }`}
                        >
                          {ep}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quality Selector & Action Buttons */}
                <div className="space-y-2 pt-2 border-t border-cyan-400/15">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">កម្រិតគុណភាព:</span>
                    <select
                      value={quality}
                      onChange={(e) => setQuality(e.target.value)}
                      className="bg-[#050A17] border border-cyan-400/35 rounded-lg px-2 py-1 text-xs font-mono text-amber-300 outline-none"
                    >
                      <option value="4K Ultra HD">4K Ultra HD</option>
                      <option value="1080p Full HD">1080p Full HD</option>
                      <option value="720p HD">720p HD</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleStartDownload(false)}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <Download className="w-4 h-4" />
                    <span>ចាប់ផ្តើមទាញយក (Download Now)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleStartDownload(true)}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500/20 to-purple-500/20 hover:from-cyan-500/30 hover:to-purple-500/30 border border-cyan-400/50 text-cyan-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5 text-amber-300" />
                    <span>ទាញ &amp; បញ្ជូនចូល Pro Editor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400 text-center py-6">
                ជ្រើសរើសរឿងពីបញ្ជីខាងស្តាំដើម្បីមើលភាគ និងទាញយក
              </div>
            )}
          </div>

          {/* Download Queue */}
          <div className="bg-[#070D1D] border border-cyan-400/25 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Download className="w-3.5 h-3.5 text-cyan-300" />
                <span>ដំណើរការទាញយក (Download Queue)</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                {downloadedItems.length}
              </span>
            </div>

            {downloadedItems.length === 0 ? (
              <div className="py-6 text-center space-y-1.5 text-slate-400">
                <Download className="w-6 h-6 mx-auto opacity-45" />
                <div className="text-[11px]">
                  មិនទាន់មានដំណើរការទាញយកនៅឡើយទេ — ចុច Download លើភាគណាមួយ!
                </div>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {downloadedItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-[#050A17] border border-cyan-400/20 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {item.seriesTitle} · EP {item.episodeNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveDownloadedItem(item.id)}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono text-slate-300 tabular-nums">
                        {item.quality} · {item.progress}%
                      </span>
                      {item.status === "completed" && item.videoUrl && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewingItem(item)}
                            className="px-2 py-0.5 rounded bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/40 font-semibold cursor-pointer"
                          >
                            មើល
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerBrowserSave(item)}
                            className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/35 font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSendToEditor(
                                item.videoUrl,
                                item.durationSec,
                                `${item.seriesTitle} EP ${item.episodeNumber}`
                              )
                            }
                            className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/35 font-semibold cursor-pointer"
                          >
                            កាត់ត
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT MAIN CATALOG & VIDEO GRID */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="bg-[#070D1D] border border-cyan-400/25 rounded-2xl p-4 space-y-3.5">
            {/* Active Platform Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-orange-400">
                  {activePlatformMeta.label} · {catalog.length} SERIES
                </div>
                <h2 className="text-xl font-bold text-white">{activePlatformMeta.label}</h2>
              </div>
              <div className="text-xs text-slate-300">
                ចុចលើផ្ទាំងរឿង ឬបិទភ្ជាប់ Link ខាងក្រោមដើម្បីទាញយក Full HD / 4K
              </div>
            </div>

            {/* Content Type Selector */}
            <div className="flex flex-wrap items-center gap-2">
              {CONTENT_TYPES.map((ct) => {
                const Icon = ct.icon;
                const active = contentType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => setContentType(ct.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? "bg-orange-500 border-orange-300 text-white shadow-[0_0_12px_rgba(249,115,22,0.35)]"
                        : "bg-[#050A17] border-slate-800 text-slate-300 hover:border-cyan-400/40"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{ct.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Paste Series ID / URL Link + Search Bar */}
            <form onSubmit={(e) => void handleResolveUrlOrId(e)} className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center gap-2 bg-[#040814] border border-cyan-400/30 rounded-xl px-3 py-2">
                <Search className="w-4 h-4 text-cyan-300 shrink-0" />
                <input
                  type="text"
                  value={linkInput || searchQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^https?:\/\//i.test(v)) {
                      setLinkInput(v);
                      setSearchQuery("");
                    } else {
                      setLinkInput(v);
                      setSearchQuery(v);
                    }
                  }}
                  placeholder="បញ្ចូល Series ID, ឈ្មោះរឿង ឬបិទភ្ជាប់ Link (hongguo, reelshort, wetv, mp4)..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  title="Paste Link"
                  className="p-1 rounded-lg hover:bg-cyan-500/15 text-slate-300 hover:text-cyan-200 cursor-pointer shrink-0"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="submit"
                disabled={isResolvingLink}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>ស្វែងរក (Search / Resolve)</span>
              </button>
            </form>

            {/* Genre Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {GENRES.map((g) => {
                const active = selectedGenre === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGenre(g.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border ${
                      active
                        ? "bg-orange-500 border-orange-300 text-white"
                        : "bg-[#050A17] border-slate-800 text-slate-300 hover:border-cyan-400/40"
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Video / Drama Poster Grid */}
          <div className="bg-[#070D1D] border border-cyan-400/25 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-400" />
                <span>រឿងទាំងអស់ ({catalog.length})</span>
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Full HD / 4K Ready
              </span>
            </div>

            {catalog.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                <div>រកមិនឃើញរឿងដែលត្រូវនឹងការស្វែងរកទេ</div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setLinkInput("");
                    setSelectedGenre("All");
                    setContentType("all");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0B152C] border border-cyan-400/40 text-cyan-200 cursor-pointer"
                >
                  បង្ហាញរឿងទាំងអស់វិញ
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {catalog.map((item) => {
                  const isSelected = selectedSeries?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedSeries(item);
                        setEpisodePage(0);
                        setSelectedEpisodes([1]);
                      }}
                      className={`group rounded-2xl overflow-hidden bg-[#050A17] border transition-all cursor-pointer flex flex-col ${
                        isSelected
                          ? "border-orange-400 ring-2 ring-orange-400/40 shadow-[0_0_20px_rgba(249,115,22,0.25)]"
                          : "border-slate-800 hover:border-cyan-400/50"
                      }`}
                    >
                      {/* Crisp Non-Broken Custom SVG / Gradient Poster Artwork */}
                      <div
                        className="relative aspect-[3/4] p-3 flex flex-col justify-between overflow-hidden"
                        style={{
                          background: `radial-gradient(circle at 30% 25%, ${item.accentColor}66, transparent 58%), radial-gradient(circle at 80% 80%, ${item.secondaryColor}55, #050914 75%)`
                        }}
                      >
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <svg
                            viewBox="0 0 240 320"
                            className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
                            aria-hidden="true"
                          >
                            <circle cx="120" cy="130" r="68" fill="none" stroke={item.accentColor} strokeWidth="2" />
                            <circle cx="120" cy="130" r="95" fill="none" stroke={item.secondaryColor} strokeWidth="1" strokeDasharray="6 6" />
                            <path d="M20 260 Q120 210 220 260" fill="none" stroke="#22D3EE" strokeWidth="1.5" />
                          </svg>
                        )}

                        {/* Top Tags: HD & Episode Count */}
                        <div className="relative z-10 flex items-center justify-between gap-1">
                          <span className="px-2 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-bold text-white">
                            {item.quality}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-cyan-950/85 border border-cyan-400/40 text-[10px] font-mono font-bold text-cyan-200 tabular-nums">
                            {item.totalEpisodes} ភាគ
                          </span>
                        </div>

                        {/* Center Play emblem */}
                        <div className="relative z-10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="w-10 h-10 rounded-full bg-black/70 border border-cyan-300 flex items-center justify-center text-white">
                            <Play className="w-4 h-4 fill-white ml-0.5" />
                          </div>
                        </div>

                        {/* Bottom Poster Title */}
                        <div className="relative z-10 space-y-0.5 bg-gradient-to-t from-black/90 via-black/55 to-transparent -mx-3 -mb-3 p-3 pt-6">
                          <div className="text-xs font-bold text-white line-clamp-1">{item.title}</div>
                          <div className="text-[10px] text-amber-200 line-clamp-1">
                            {item.khmerTitle}
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-800/80">
                        <span className="truncate">{item.genres.slice(0, 2).join(" · ")}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Inline Downloaded Video Preview Modal */}
      {previewingItem && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#070D1D] border border-cyan-400/40 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-[0_0_40px_rgba(34,211,238,0.25)]">
            <div className="flex items-center justify-between border-b border-cyan-400/20 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">
                  {previewingItem.seriesTitle} · EP {previewingItem.episodeNumber}
                </h3>
                <p className="text-[11px] font-mono text-cyan-300 tabular-nums">
                  {previewingItem.platform.toUpperCase()} · {previewingItem.quality}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingItem(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="studio-media-stage rounded-xl overflow-hidden bg-black border border-cyan-400/25 flex items-center justify-center">
              <video
                src={previewingItem.videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[60vh] object-contain"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => triggerBrowserSave(previewingItem)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>រក្សាទុក (.WebM)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSendToEditor(
                    previewingItem.videoUrl,
                    previewingItem.durationSec,
                    `${previewingItem.seriesTitle} EP ${previewingItem.episodeNumber}`
                  );
                  setPreviewingItem(null);
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>បញ្ជូនចូល Pro Editor</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
