import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Layers,
  Palette,
  Send,
  Sliders,
  Sparkles,
  Sun,
  Wand2
} from "lucide-react";
import {
  applyFinishToStage,
  buildThreeStage,
  LightingMoodId,
  MaterialFinishId,
  ThreeStageHandle,
  ThreeStageId
} from "../utils/threeStageBuilder";
import { AiEngineId, AiExecutionMeta, ThreeStageAIPlan } from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";

interface ThreeSceneStudioProps {
  onSendVideoToTimeline: (videoUrl: string, durationSec: number, title: string) => void;
  onSendImageToTimeline?: (imageUrl: string, durationSec: number, title: string) => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

type CameraPresetId = "hero" | "closeup" | "aerial" | "low_cinema";

const STAGE_OPTIONS: Array<{ id: ThreeStageId; label: string }> = [
  { id: "angkor_sanctuary", label: "ប្រាសាទអង្គរមាស" },
  { id: "celestial_sky_arch", label: "ទ្វារឋានសួគ៌" },
  { id: "cyber_cinema_rig", label: "ឆាកកាមេរ៉ា Cyber" }
];

const FINISH_OPTIONS: Array<{ id: MaterialFinishId; label: string; swatch: string }> = [
  { id: "royal_gold", label: "មាស 24K", swatch: "#F59E0B" },
  { id: "sacred_jade", label: "ត្បូង Jade", swatch: "#10B981" },
  { id: "cyber_titanium", label: "ទីតាញ៉ូម", swatch: "#38BDF8" }
];

const MOOD_OPTIONS: Array<{
  id: LightingMoodId;
  label: string;
  bgHex: number;
  keyHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  rimHex: number;
}> = [
  {
    id: "golden_dawn",
    label: "ពន្លឺថ្ងៃរះមាស",
    bgHex: 0x091124,
    keyHex: 0xffe0a3,
    hemiSkyHex: 0x67e8f9,
    hemiGroundHex: 0x1e1b2e,
    rimHex: 0xf59e0b
  },
  {
    id: "neon_midnight",
    label: "រាត្រី Neon",
    bgHex: 0x060918,
    keyHex: 0xf0abfc,
    hemiSkyHex: 0x22d3ee,
    hemiGroundHex: 0x0f172a,
    rimHex: 0x38bdf8
  },
  {
    id: "celestial_cyan",
    label: "ពន្លឺសួគ៌ Cyan",
    bgHex: 0x071526,
    keyHex: 0xe0f2fe,
    hemiSkyHex: 0x38bdf8,
    hemiGroundHex: 0x0b1628,
    rimHex: 0xfde047
  }
];

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: "ប្លង់ Hero", pos: [6.4, 4.1, 7.2], target: [0, 1.8, 0] },
  closeup: { label: "ថតជិត", pos: [2.9, 2.3, 3.6], target: [0, 1.9, 0] },
  aerial: { label: "លើមេឃ", pos: [0.2, 8.8, 7.6], target: [0, 1.4, 0] },
  low_cinema: { label: "ប្លង់កុនទាប", pos: [-5.2, 1.2, 5.8], target: [0, 2.1, 0] }
};

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _instObj = new THREE.Object3D();

export const ThreeSceneStudio: React.FC<ThreeSceneStudioProps> = ({
  onSendVideoToTimeline,
  onSendImageToTimeline,
  selectedAiEngine,
  onChangeAiEngine
}) => {
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };

  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [stageId, setStageId] = useState<ThreeStageId>("angkor_sanctuary");
  const [finishId, setFinishId] = useState<MaterialFinishId>("royal_gold");
  const [moodId, setMoodId] = useState<LightingMoodId>("golden_dawn");
  const [explodeTarget, setExplodeTarget] = useState<number>(0);
  const [motionSpeed, setMotionSpeed] = useState<number>(1);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPresetId>("hero");
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [aiStagePrompt, setAiStagePrompt] = useState<string>("");
  const [isDirectingStage, setIsDirectingStage] = useState<boolean>(false);
  const [aiStageNote, setAiStageNote] = useState<string | null>(null);
  const [aiStageMeta, setAiStageMeta] = useState<AiExecutionMeta | null>(null);
  const [aiStageError, setAiStageError] = useState<string | null>(null);

  // Mutable refs accessed cleanly inside WebGL render loop without tearing down canvas
  const explodeTargetRef = useRef<number>(0);
  const explodeCurrentRef = useRef<number>(0);
  const motionSpeedRef = useRef<number>(1);
  const camTransitionActiveRef = useRef<boolean>(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const stageHandleRef = useRef<ThreeStageHandle | null>(null);
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    rim: THREE.DirectionalLight;
  } | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);
  const maxAnisoRef = useRef<number>(4);

  useEffect(() => {
    explodeTargetRef.current = explodeTarget;
  }, [explodeTarget]);

  useEffect(() => {
    motionSpeedRef.current = motionSpeed;
  }, [motionSpeed]);

  // Keyboard shortcut H to toggle Cinema/Zen mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === "h" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        setIsDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = mount.clientWidth || 1280;
    const initH = mount.clientHeight || 720;
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    maxAnisoRef.current = maxAniso;

    const scene = new THREE.Scene();
    const initialMood = MOOD_OPTIONS[0];
    scene.background = new THREE.Color(initialMood.bgHex);
    scene.fog = new THREE.FogExp2(initialMood.bgHex, 0.026);
    sceneRef.current = scene;

    // Mandatory studio environment reflections (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.hero.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 2.4;
    controls.maxDistance = 18;
    controls.addEventListener("start", () => {
      camTransitionActiveRef.current = false;
    });
    controls.update();
    controlsRef.current = controls;

    // Warm key light + Cool hemisphere fill + Rim light (<= 3 shadow casters)
    const keyLight = new THREE.DirectionalLight(initialMood.keyHex, 2.4);
    keyLight.position.set(7.5, 11, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(
      initialMood.hemiSkyHex,
      initialMood.hemiGroundHex,
      0.85
    );
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(initialMood.rimHex, 1.35);
    rimLight.position.set(-7, 6, -7);
    scene.add(rimLight);

    lightsRef.current = { key: keyLight, hemi: hemiLight, rim: rimLight };

    // Optional studio softbox panel skipped on software WebGL
    let rectLight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      rectLight = new THREE.RectAreaLight(0xffffff, 2.2, 6, 3);
      rectLight.position.set(0, 6.5, 4.5);
      rectLight.lookAt(0, 1.8, 0);
      scene.add(rectLight);
    }

    const stage = buildThreeStage("angkor_sanctuary", "royal_gold", isSoftwareGl, maxAniso);
    scene.add(stage.root);
    stageHandleRef.current = stage;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mount);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const speed = motionSpeedRef.current;
      elapsed += dt * speed;

      // Smooth damped camera preset transitions
      if (camTransitionActiveRef.current) {
        const alpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(_camGoalPos, alpha);
        controls.target.lerp(_camGoalTarget, alpha);
        if (
          camera.position.distanceToSquared(_camGoalPos) < 0.0015 &&
          controls.target.distanceToSquared(_camGoalTarget) < 0.0015
        ) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          camTransitionActiveRef.current = false;
        }
      }
      controls.update();

      // Smooth damped exploded-view parts
      const activeStage = stageHandleRef.current;
      if (activeStage) {
        explodeCurrentRef.current = THREE.MathUtils.damp(
          explodeCurrentRef.current,
          explodeTargetRef.current,
          7.5,
          dt
        );
        const ex = explodeCurrentRef.current;
        for (const p of activeStage.explodableParts) {
          p.object.position.y = p.baseY + p.explodeY * ex;
          p.object.position.z = p.baseZ + p.explodeZ * ex;
        }

        // Accent core & orbital ring motion
        activeStage.accentGroup.rotation.y = elapsed * 0.45;
        activeStage.accentGroup.position.y = Math.sin(elapsed * 1.4) * 0.08;

        // Animate InstancedMesh celestial particles (zero GC allocations)
        const seeds = activeStage.particleSeeds;
        const count = activeStage.particlesMesh.count;
        for (let i = 0; i < count; i++) {
          const baseAngle = seeds[i * 4 + 0];
          const r = seeds[i * 4 + 1];
          const baseH = seeds[i * 4 + 2];
          const s = seeds[i * 4 + 3];
          const a = baseAngle + elapsed * (0.14 + (i % 4) * 0.03);
          const y = baseH + Math.sin(elapsed * 1.2 + i) * 0.22;
          _instObj.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          _instObj.rotation.set(elapsed * 0.5, a, 0);
          _instObj.scale.setScalar(s);
          _instObj.updateMatrix();
          activeStage.particlesMesh.setMatrixAt(i, _instObj.matrix);
        }
        activeStage.particlesMesh.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      if (stageHandleRef.current) {
        scene.remove(stageHandleRef.current.root);
        stageHandleRef.current.dispose();
        stageHandleRef.current = null;
      }
      if (rectLight) scene.remove(rectLight);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
    };
  }, []);

  // Swap 3D Stage model cleanly
  const handleSelectStage = (nextStage: ThreeStageId) => {
    setStageId(nextStage);
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!scene || !renderer || !camera) return;

    if (stageHandleRef.current) {
      scene.remove(stageHandleRef.current.root);
      stageHandleRef.current.dispose();
    }
    const nextHandle = buildThreeStage(
      nextStage,
      finishId,
      isSoftwareGlRef.current,
      maxAnisoRef.current
    );
    scene.add(nextHandle.root);
    stageHandleRef.current = nextHandle;
    explodeCurrentRef.current = explodeTargetRef.current;
    if (!isSoftwareGlRef.current) {
      renderer.compile(scene, camera);
    }
  };

  // Apply PBR Finish live without rebuilding geometry
  const handleSelectFinish = (nextFinish: MaterialFinishId) => {
    setFinishId(nextFinish);
    if (stageHandleRef.current) {
      applyFinishToStage(stageHandleRef.current.finishMaterials, nextFinish);
    }
  };

  // Apply Lighting Mood & Horizon Fog live
  const handleSelectMood = (nextMood: LightingMoodId) => {
    setMoodId(nextMood);
    const mood = MOOD_OPTIONS.find((m) => m.id === nextMood);
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    if (!mood || !scene || !lights) return;

    scene.background = new THREE.Color(mood.bgHex);
    scene.fog = new THREE.FogExp2(mood.bgHex, 0.026);
    lights.key.color.setHex(mood.keyHex);
    lights.hemi.color.setHex(mood.hemiSkyHex);
    lights.hemi.groundColor.setHex(mood.hemiGroundHex);
    lights.rim.color.setHex(mood.rimHex);
  };

  const handleSelectCameraPreset = (presetId: CameraPresetId) => {
    setActiveCamPreset(presetId);
    const preset = CAMERA_PRESETS[presetId];
    _camGoalPos.set(...preset.pos);
    _camGoalTarget.set(...preset.target);
    camTransitionActiveRef.current = true;
  };

  const handleAiDirectStage = async () => {
    const cleaned = aiStagePrompt.trim();
    if (!cleaned || isDirectingStage) return;
    setIsDirectingStage(true);
    setAiStageError(null);
    try {
      const res = await fetch("/api/ai/direct-3d-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: cleaned,
          selectedModel: activeAiEngine
        })
      });
      const data = (await res.json()) as ThreeStageAIPlan & { message?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.message || data.error || "មិនអាចដឹកនាំឆាក 3D បានទេ");
      }
      handleSelectStage(data.stageId);
      handleSelectFinish(data.finishId);
      handleSelectMood(data.moodId);
      handleSelectCameraPreset(data.cameraPreset);
      setExplodeTarget(data.explodeTarget);
      setMotionSpeed(data.motionSpeed);
      setAiStageNote(data.directorNoteKhmer);
      setAiStageMeta(data._aiMeta || null);
    } catch (err: any) {
      setAiStageError(err?.message || "Failed to direct 3D stage");
    } finally {
      setIsDirectingStage(false);
    }
  };

  const capturePngDataUrl = (): string | null => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return null;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  };

  const handleCaptureSnapshot = () => {
    const dataUrl = capturePngDataUrl();
    if (!dataUrl) return;
    setSnapshotUrl(dataUrl);
    if (onSendImageToTimeline) {
      onSendImageToTimeline(dataUrl, 6, `3D Stage (${stageId})`);
    }
  };

  const handleDownloadPng = () => {
    const dataUrl = capturePngDataUrl();
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `jk_3d_stage_${stageId}_${Date.now()}.png`;
    a.click();
  };

  const handleRecordWebM = () => {
    const renderer = rendererRef.current;
    if (!renderer || isRecording) return;
    const stream = renderer.domElement.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      setIsRecording(false);
      onSendVideoToTimeline(url, 5, `3D ឈុតឆាក (${stageId})`);
    };
    setIsRecording(true);
    recorder.start(250);
    window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 5000);
  };

  return (
    <div className="studio-media-stage relative w-full h-[calc(100vh-110px)] min-h-[580px] rounded-2xl overflow-hidden border border-cyan-400/30 bg-[#040711]">
      {/* Isolated empty WebGL mount container */}
      <div ref={canvasMountRef} className="absolute inset-0" />

      {/* Minimal Top-Left Title Badge (no backdrop-filter over WebGL) */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none flex items-center gap-2.5 bg-[#060B18]/90 px-3.5 py-2 rounded-xl border border-cyan-400/35">
        <Sparkles className="w-4 h-4 text-amber-300" />
        <div>
          <div className="text-xs font-angkor text-luminous-cyan">ស្ទូឌីយោឆាក 3D (Three.js PBR)</div>
          <div className="text-[11px] text-slate-300 font-khmer">
            អូសដើម្បីបង្វិល • Scroll ដើម្បី Zoom • ចុច H ដើម្បីលាក់ផ្ទាំង
          </div>
        </div>
      </div>

      {/* Top-Right Compact Export Actions */}
      <div className="absolute top-4 right-4 z-10 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCaptureSnapshot}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#081126]/95 hover:bg-[#0E1C3D] text-cyan-100 border border-cyan-400/40 text-xs font-bold cursor-pointer"
        >
          <Send className="w-3.5 h-3.5 text-amber-300" />
          ថតរូប 3D ចូល Timeline
        </button>

        <button
          type="button"
          onClick={handleRecordWebM}
          disabled={isRecording}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Film className="w-3.5 h-3.5" />
          {isRecording ? "កំពុងថត 5 វិនាទី..." : "ថតវីដេអូ 3D ចូល Pro"}
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          title="ទាញយក PNG"
          className="p-2 rounded-xl bg-[#081126]/95 hover:bg-[#0E1C3D] text-amber-300 border border-cyan-400/40 cursor-pointer"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {snapshotUrl && (
        <div className="absolute top-16 right-4 z-10 bg-[#060B18]/95 border border-amber-400/40 rounded-xl p-1.5 w-28">
          <img src={snapshotUrl} alt="3D Snapshot" className="w-full h-16 object-cover rounded-lg" />
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-10 w-[94vw] max-w-[940px] transition-transform duration-300 ${
          isDockCollapsed ? "translate-y-[calc(100%-36px)] bottom-2" : "bottom-5 translate-y-0"
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setIsDockCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 px-4 py-1 rounded-t-xl bg-[#081126]/95 border border-b-0 border-cyan-400/40 text-[11px] font-bold text-cyan-200 cursor-pointer"
          >
            {isDockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
                បង្ហាញផ្ទាំងបញ្ជា (H)
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
                លាក់ផ្ទាំងបញ្ជា (H)
              </>
            )}
          </button>
        </div>

        <div className="bg-[#060C1C]/95 border border-cyan-400/35 rounded-2xl p-3 shadow-2xl space-y-2.5">
          {/* Row 1: Stage + Camera Presets + Speed */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-amber-300 font-bold flex items-center gap-1 mr-1">
                <Layers className="w-3.5 h-3.5" />
                ឈុត 3D:
              </span>
              {STAGE_OPTIONS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectStage(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    stageId === st.id
                      ? "bg-cyan-500/25 border-cyan-300 text-white"
                      : "bg-[#0B152C] border-cyan-400/20 text-slate-300 hover:text-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-cyan-200 font-bold flex items-center gap-1 mr-1">
                <Camera className="w-3.5 h-3.5" />
                កាមេរ៉ា:
              </span>
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => handleSelectCameraPreset(pid)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    activeCamPreset === pid
                      ? "bg-amber-400 text-slate-950 border-amber-300 font-bold"
                      : "bg-[#0B152C] border-cyan-400/20 text-slate-300 hover:text-white"
                  }`}
                >
                  {CAMERA_PRESETS[pid].label}
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Material Finishes, Lighting Moods, Exploded Slider, Motion Speed */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-cyan-400/15">
            <div className="flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              {FINISH_OPTIONS.map((fin) => (
                <button
                  key={fin.id}
                  type="button"
                  onClick={() => handleSelectFinish(fin.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                    finishId === fin.id
                      ? "bg-[#112244] border-amber-300 text-white font-bold"
                      : "bg-[#0B152C] border-cyan-400/20 text-slate-300"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: fin.swatch }}
                  />
                  {fin.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-cyan-300" />
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMood(m.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] border cursor-pointer ${
                    moodId === m.id
                      ? "bg-cyan-500/25 border-cyan-300 text-white font-bold"
                      : "bg-[#0B152C] border-cyan-400/20 text-slate-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-200">
              <label className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-300" />
                <span>បំបែកសមាសធាតុ:</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explodeTarget}
                  onChange={(e) => setExplodeTarget(Number(e.target.value))}
                  className="w-20 accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex items-center gap-1.5">
                <span>ល្បឿន:</span>
                <input
                  type="range"
                  min={0}
                  max={2.5}
                  step={0.1}
                  value={motionSpeed}
                  onChange={(e) => setMotionSpeed(Number(e.target.value))}
                  className="w-16 accent-cyan-400 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Row 3: Live AI 3D Stage Director */}
          <div className="pt-2 border-t border-cyan-400/15 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <AiEngineSelector
                value={activeAiEngine}
                onChange={handleEngineChange}
                taskHint="scene_direct"
                compact
              />
              <input
                type="text"
                value={aiStagePrompt}
                onChange={(e) => setAiStagePrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleAiDirectStage();
                }}
                placeholder="បញ្ជា AI រៀបចំឆាក 3D ភ្លើង និងកាមេរ៉ា (ឧ. ឆាក Cyber រាត្រី Neon ពន្លឺ Cyan)..."
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#040814] border border-cyan-400/30 focus:border-amber-300 text-xs text-white placeholder:text-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAiDirectStage()}
                disabled={isDirectingStage || !aiStagePrompt.trim()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-cyan-400 hover:brightness-110 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Wand2 className={`w-3.5 h-3.5 ${isDirectingStage ? "animate-spin" : ""}`} />
                <span>{isDirectingStage ? "កំពុងរៀបចំ..." : "ដឹកនាំឆាក 3D ដោយ AI"}</span>
              </button>
            </div>

            {(aiStageNote || aiStageError) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
                {aiStageError ? (
                  <span className="text-rose-300">{aiStageError}</span>
                ) : (
                  <span className="text-amber-200">{aiStageNote}</span>
                )}
                {aiStageMeta && !aiStageError && (
                  <span className="font-mono text-[10px] text-cyan-300">
                    {aiStageMeta.resolvedEngine} · {aiStageMeta.liveBackendModel}
                    {aiStageMeta.latencyMs ? ` · ${aiStageMeta.latencyMs}ms` : ""}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
