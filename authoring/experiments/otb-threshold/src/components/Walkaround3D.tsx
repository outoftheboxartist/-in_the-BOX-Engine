import { straightOnDrag, straightOnDolly } from "../utils/straightOnCamera";
import { WalkaroundStudio, type WalkaroundStudioTab } from "./WalkaroundStudio";
import { StudioPaths, appControl } from "./StudioPaths";
import { StudioLayers, type PreviewMix } from "./StudioLayers";
import ViewpointDraw, { type ViewpointDrawing } from "./ViewpointDraw";
import { DEFAULT_TIMING, MARK_ROUTE, HOME_MARK, sameStudioView, studioHome, sampleStudioRoute, type StudioMark, type StudioState } from "../utils/walkaroundStudioState";
import { projectStudioInk } from "../utils/studioProjectionPass";
import {RAY_PEEKS} from "../utils/rayEclipse";
import {BONE_PEEKS} from "../utils/boneOptics";
import {PHASE_STOPS,PHASE_DISTANCE} from "../utils/phaseGlyphs";
import {GALLERY_ART_CENTER_HEIGHT_MM,paintGalleryTags,wallStandOffMm} from "../utils/galleryStage";
import { GridPoseRail } from "./GridPoseRail";
import { LiveZoneControls } from "./LiveZoneControls";
import { insideZone } from "../utils/zonePicking";
import { STORY_CENTER_T } from "../utils/predatorStory";
import { FRAME_TRIAL_DEPTH, galleryWallOffsetMm, lidHingeOffset } from "../utils/laptopFrame";
import { REGISTERED_WING_GAP, REGISTERED_WING_DISTANCE } from "../utils/registeredWing";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Camera,
  Sliders,
  RotateCcw,
  Play,
  Pause,
  Rewind,
  Columns2,
  ChevronDown,
  ChevronUp,
  Eye,
  Move3d,
  Ruler,
  Lightbulb,
  Move,
} from "lucide-react";
import {
  DEFAULT_GRID_POSE_3D,
  FrameSource,
  GridPose3D,
  PrintSpec,
  SavedGridPose,
  SVGZoneInfo,
  ViewerPath,
  ZoneSettings,
} from "../types";
import {
  computeGridCornerGapsMm,
  extractAllZoneGeometriesMm,
  getOrderedActiveZones,
  computeSheetLayout,
  renderBottomArtCanvas,
  renderTopMaskCanvas,
  sampleViewerPathAtT,
} from "../utils/interlaceEngine";

import { bakeWaveformReveal, WAVEFORM_KEYS } from "../utils/waveformReveal";

import { bakeOuterShoals, shoalT, SHOAL_GAP } from "../utils/outerShoals";

import { LAB_DIST, LAB_HINTS, LAB_VARIANTS } from "../utils/directionLab";

import { maskArtwork, paintTopPlate } from "../utils/paintedMask";

interface Walkaround3DProps {
  labBottom?: number;
  onLabBottom?: (i: number) => void;
  outerShoals?: boolean;
  waveformDemo?: boolean;
  startInViewerPath?: boolean;
  onCalibrateLaptopGap?: (gapMm: number) => void;
  studio: StudioState;
  onStudioChange:(s:StudioState)=>void;
  requestStudioDraw:number;
  studioSaveLabel?:string;
  onToggleLayerVisibility:(id:string)=>void;

  selectedZoneId: string | null;
  onSelectZone: (id: string) => void;
  onUpdateZone: (settings: ZoneSettings) => void;
  onOpenNavigation: () => void;
  onOpenLayerBoundary: () => void;
  onOpenSquareLayer?: (id:string)=>void;
  onImportZoneGif: (id: string) => void;
  svgContent: string | null;
  zones: SVGZoneInfo[];
  zoneSettings: Record<string, ZoneSettings>;
  frameSources: Record<string, FrameSource>;
  printSpec: PrintSpec;
  commonAnchor: { x: number; y: number };
  viewerPaths: ViewerPath[];
  activePathId: string;
  onSelectActivePathId: (id: string) => void;
  gridPose3D: GridPose3D;
  onUpdateGridPose3D: (pose: GridPose3D) => void;
  savedGridPoses: SavedGridPose[];
  onUpdateSavedGridPoses: (poses: SavedGridPose[]) => void;
  soloZoneId: string | null;
  hiddenZoneIds: Record<string, boolean>;
  showStatus: (text: string, type?: "success" | "error" | "info") => void;
}

// Baked wall wash and contact shadow keep the small gallery readable on mobile GPUs.
function galleryTexture(draw: (ctx: CanvasRenderingContext2D) => void, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MM_TO_WORLD = 0.1; // 10 mm = 1.0 Three.js world unit

// Reusable math objects outside render loop (zero per-frame GC)
const _tmpCorner = new THREE.Vector3();
const _tmpEuler = new THREE.Euler(0, 0, 0, "XYZ");

type CornerLabelPos = {
  id: "TL" | "TR" | "BL" | "BR";
  x: number;
  y: number;
  gapMm: number;
  visible: boolean;
};

export function Walkaround3D({
  startInViewerPath = false,
  onCalibrateLaptopGap,studio,onStudioChange,requestStudioDraw,onToggleLayerVisibility,studioSaveLabel,
  selectedZoneId,onSelectZone,onUpdateZone,onOpenNavigation,onOpenLayerBoundary,onImportZoneGif,onOpenSquareLayer,
  waveformDemo = false,
  outerShoals = false,
  labBottom,
  onLabBottom,
  svgContent,
  zones,
  zoneSettings,
  frameSources,
  printSpec,
  commonAnchor,
  viewerPaths,
  activePathId,
  onSelectActivePathId,
  gridPose3D,
  onUpdateGridPose3D,
  savedGridPoses,
  onUpdateSavedGridPoses,
  soloZoneId,
  hiddenZoneIds,
  showStatus,
}: Walkaround3DProps) {
  const squareFrame=Boolean(onOpenSquareLayer);
  const [studioTab,setStudioTab]=useState<WalkaroundStudioTab>(null);
  const [legacyTools,setLegacyTools]=useState(false);
  const [previewMix,setPreviewMix]=useState<PreviewMix>({});
  const [inkMix,setInkMix]=useState<PreviewMix>({});
  const [currentMark,setCurrentMark]=useState<string|null>(null);
  const thresholdPiece=Boolean(svgContent?.includes('data-inthebox-threshold="true"'));
  const [numberedRoute,setNumberedRoute]=useState(false);
  useEffect(()=>{if(thresholdPiece)setNumberedRoute(true);},[thresholdPiece]);
  const [drawing,setDrawing]=useState<{mark:StudioMark;editId?:string;background?:string}|null>(null);
  const handledDrawRequest=useRef(0);
  const [projectionReports,setProjectionReports]=useState<Awaited<ReturnType<typeof projectStudioInk>>>([]);
  const [projectionIssue,setProjectionIssue]=useState<string|null>(null);
  const projectionStudio=useMemo(()=>({...studio,timing:{}}),[studio.ink,studio.marks]);
  const updateMix=(next:PreviewMix)=>{
    setPreviewMix(next);
    const inkOnly=Object.fromEntries(Object.entries(next).filter(([id])=>id!=="mask"&&id!=="rear"));
    setInkMix(old=>JSON.stringify(old)===JSON.stringify(inkOnly)?old:inkOnly);
  };

  const isLab = labBottom !== undefined;
  const isLaptopFrame = !!onCalibrateLaptopGap;
  const [gapInput, setGapInput] = useState(String(printSpec.plateGapMm || FRAME_TRIAL_DEPTH.gap));
  useEffect(()=>setGapInput(String(printSpec.plateGapMm || FRAME_TRIAL_DEPTH.gap)),[printSpec.plateGapMm]);
  const minimumClosedGap=1;
  const [screenArt, setScreenArt] = useState<string | null>(null);
  const rearPixels=useRef<HTMLCanvasElement|null>(null);
  const [rearReady,setRearReady]=useState(false);
  const [showScreenArt, setShowScreenArt] = useState(false);
  const [rulerPixels, setRulerPixels] = useState(189);
  const [lidAngle, setLidAngle] = useState(0);
  const topArtwork = useMemo(()=>maskArtwork(svgContent),[svgContent]);
  const [showTopArt, setShowTopArt] = useState(true);
  const [readUndertow, setReadUndertow] = useState(false);
  const hasArtMask = Boolean(topArtwork);
  const phaseField=svgContent?.match(/data-inthebox-phase-field="([^"]+)"/)?.[1]??null;
  const isPhaseField=Boolean(phaseField);
  const matchedInk=Boolean(svgContent?.includes("data-inthebox-rear-ink=")||svgContent?.includes('data-inthebox-color-match="true"'));
  const peekStops=phaseField==="bone-current"?BONE_PEEKS:phaseField==="bone-eclipse"?RAY_PEEKS:PHASE_STOPS;
  const [eyeZoom,setEyeZoom]=useState(false);
  const [phaseHunt,setPhaseHunt]=useState(false);
  const [phasePeek,setPhasePeek]=useState(0);
  const registeredWing = Boolean(svgContent?.includes('data-inthebox-registered-wing="true"'));
  const [fullWingPaint, setFullWingPaint] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);

  // Separate Control Modes: VIEW (camera only) vs ADJUST GRID (top plate only)
  const [controlMode, setControlMode] = useState<"view" | "adjust">("view");
  const [cameraPan, setCameraPan] = useState(false);
  const [adjustDragAxis, setAdjustDragAxis] = useState<"shift" | "gap" | "tilt" | "twist">("shift");
  const [showCornerLabels, setShowCornerLabels] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState(() => window.matchMedia("(max-width: 680px)").matches);
  const [calibrationOpen,setCalibrationOpen]=useState(false);
  const [wallOffset,setWallOffset]=useState(0);
  const [storyOpen,setStoryOpen]=useState(false);
  const [zoneOpen,setZoneOpen]=useState(false);
  const [viewMenu,setViewMenu]=useState<"display"|"camera"|null>(null);
  const [pathsOpen,setPathsOpen]=useState(false);
  const lastTap=useRef<{zone:string;x:number;y:number;time:number}|null>(null);
  const tapStart=useRef<{id:number;x:number;y:number}|null>(null);
  const [gridDisplay, setGridDisplay] = useState<"physical" | "guide" | "off">("physical");
  const [backlight, setBacklight] = useState(startInViewerPath||isPhaseField);
  const plainGallery=Boolean(svgContent?.includes('data-inthebox-plain-gallery="true"'));
  const [studioLightsOn, setStudioLightsOn] = useState(!waveformDemo && !outerShoals && !isLab);
  useEffect(()=>{
    if(plainGallery)setStudioLightsOn(true);
  },[plainGallery]);
  const [webglUnavailable,setWebglUnavailable]=useState(false);
  const [fallbackReady,setFallbackReady]=useState(0);
  const fallbackCanvas=useRef<HTMLCanvasElement>(null);
  const fallbackPlates=useRef<{rear:HTMLCanvasElement;mask:HTMLCanvasElement}|null>(null);
  useEffect(()=>{if(isPhaseField){setBacklight(true);setStudioLightsOn(false);setDockCollapsed(true);setPhasePeek(0);setPhaseHunt(false);setShowTopArt(true);setEyeZoom(false);}},[phaseField,matchedInk]);
  const [revealInk, setRevealInk] = useState(true);
  const [studyPose, setStudyPose] = useState<number | null>(null);
  const usableSources = useMemo(() => Object.values(frameSources).filter((source) => source.frames.length > 0), [frameSources]);
  const [studySourceId, setStudySourceId] = useState("");
  const studySource = usableSources.find((source) => source.id === studySourceId) || usableSources[0];
  const studyWings = ["source-cobalt", "source-orchid", "source-amber", "source-jade"];
  const hasHardEdgeStudy = studyWings.every((id, i) => frameSources[id]?.frames.length === 6 && zones.some((z) => zoneSettings[z.id]?.sourceId === id && zoneSettings[z.id]?.notes?.startsWith("Frame 3: folded")));

  // Route replay state in 3D
  const [routeT, setRouteT] = useState<number>(0);
  const [replayDir, setReplayDir] = useState<0 | 1 | -1>(0);
  const manualOrbitRef = useRef(false);
  const [isBuildingTextures, setIsBuildingTextures] = useState<boolean>(false);

  // A/B Comparison state
  const [abCompareEnabled, setAbCompareEnabled] = useState<boolean>(false);
  const [compareSide,setCompareSide]=useState<"A"|"B">("A");
  const [poseAId, setPoseAId] = useState<string>(savedGridPoses[0]?.id || "pose-8mm");
  const [poseBId, setPoseBId] = useState<string>(savedGridPoses[1]?.id || "pose-16mm");

  // Projected 2D screen positions for side-view corner gap labels
  const [cornerLabels, setCornerLabels] = useState<CornerLabelPos[]>([]);

  const layout = useMemo(() => computeSheetLayout(svgContent, printSpec), [svgContent, printSpec]);
  const sheetW = layout.totalWidthMm;
  const sheetH = layout.totalHeightMm;
  const pickGeometry=useMemo(()=>extractAllZoneGeometriesMm(svgContent,layout),[svgContent,layout]);
  const pickZones=useMemo(()=>getOrderedActiveZones(zones,zoneSettings,{hiddenZoneIds,soloZoneId}),[zones,zoneSettings,hiddenZoneIds,soloZoneId]);
  const liveId=(pickZones.some(z=>z.id===selectedZoneId)?selectedZoneId:pickZones[0]?.id)??null;
  const chosen=liveId?zoneSettings[liveId]:null;

  const activePath =
    viewerPaths.find((p) => p.id === activePathId) || viewerPaths[0] || null;
  const isPredatorPath = activePath?.id === "predator-right";
  const isUndertowPath = activePath?.id === "undertow-count";
  const initialPathT = squareFrame||isUndertowPath||isPhaseField ? 0 : isPredatorPath ? STORY_CENTER_T : .5;
  useEffect(()=>{ if (isLaptopFrame) setGapInput(String(printSpec.plateGapMm)); },[printSpec.plateGapMm,isLaptopFrame]);

  const waveformPath = waveformDemo ? viewerPaths.find(p => p.preset === "custom") : undefined;
  const referenceFlat = waveformDemo ? savedGridPoses.find(p => p.id === "pose-8mm")?.pose : undefined;
  const referenceTilt = waveformDemo ? savedGridPoses.find(p => p.id === "pose-16mm")?.pose : undefined;

  const poseA = useMemo(
    () => savedGridPoses.find((p) => p.id === poseAId)?.pose || DEFAULT_GRID_POSE_3D,
    [savedGridPoses, poseAId]
  );
  const poseB = useMemo(
    () =>
      savedGridPoses.find((p) => p.id === poseBId)?.pose || {
        ...DEFAULT_GRID_POSE_3D,
        gapMm: 16,
      },
    [savedGridPoses, poseBId]
  );

  // Live corner gaps for current gridPose3D
  const cornerInfo = useMemo(
    () => computeGridCornerGapsMm(gridPose3D, sheetW, sheetH),
    [gridPose3D, sheetW, sheetH]
  );

  // Mutable refs for Three.js imperative engine so React state changes never recreate WebGL context
  const stateRef = useRef({
    controlMode,
    cameraPan,
    eyeFocus:eyeZoom&&phaseField==="bone-eclipse",
    hasArtMask,
    gridDisplay,
    previewMix,
    calibratedPrint: !!printSpec.calibrationDistanceMm,
    calibratedGap: printSpec.plateGapMm,
    wallOffset,
    adjustDragAxis,
    gridPose3D,
    abCompareEnabled,
    compareSide,
    poseA,
    poseB,
    showCornerLabels,
    lidAngle,
    sheetW,
    sheetH,
  });
  stateRef.current = {
    controlMode,
    cameraPan,
    eyeFocus:eyeZoom&&phaseField==="bone-eclipse",
    hasArtMask,
    gridDisplay,
    previewMix,
    calibratedPrint: !!printSpec.calibrationDistanceMm,
    calibratedGap: printSpec.plateGapMm,
    wallOffset,
    adjustDragAxis,
    gridPose3D,
    abCompareEnabled,
    compareSide,
    poseA,
    poseB,
    showCornerLabels,
    lidAngle,
    sheetW,
    sheetH,
  };

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    bottomArtMesh: THREE.Mesh;
    bottomGroup: THREE.Group;
    topMaskMesh: THREE.Mesh;
    topGroup: THREE.Group;
    requestRender: () => void;
    applyGridPoseToGroup: (pose: GridPose3D) => void;
    setCameraLookAt: (pos: THREE.Vector3, target: THREE.Vector3, exactFov?:number) => void;
    faceOn: (x?:number,y?:number) => void;
    flushCameraGesture: () => void;
    updatePlateSizes: (wMm: number, hMm: number) => void;
    setBacklight: (enabled: boolean) => void;
    setStudioLights: (enabled: boolean) => void;
    setTextures: (bottomCanvas: HTMLCanvasElement, maskCanvas: HTMLCanvasElement) => void;
    setStoryTexture: (surface: HTMLCanvasElement | null) => void;
    setZoneOutline: (points: {x:number;y:number}[]) => void;
  } | null>(null);

  const onUpdateGridPoseRef = useRef(onUpdateGridPose3D);
  onUpdateGridPoseRef.current = onUpdateGridPose3D;

  // Initialize Three.js WebGL scene ONCE inside isolated ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL (SwiftShader / llvmpipe / WARP) strictly for rendering cost
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) return true;
        const ext = probe.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const coarseInput = window.matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0;
    const lightweight = coarseInput || isSoftwareGl;
    let renderer:THREE.WebGLRenderer;
    try{
      renderer = new THREE.WebGLRenderer({
        antialias: !lightweight,
        powerPreference: lightweight ? "default" : "high-performance",
        preserveDrawingBuffer: false,
      });
      setWebglUnavailable(false);
    }catch{
      setWebglUnavailable(true);
      return;
    }
    const contextLost=(e:Event)=>{e.preventDefault();setWebglUnavailable(true);};
    const contextRestored=()=>{setWebglUnavailable(false);requestRender();};
    renderer.domElement.addEventListener("webglcontextlost",contextLost);
    renderer.domElement.addEventListener("webglcontextrestored",contextRestored);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : coarseInput ? 1.25 : 2));
    renderer.shadowMap.enabled = !lightweight;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.style.overscrollBehavior = "contain";
    renderer.domElement.setAttribute("aria-label", "3D artwork: drag to orbit, pinch to zoom");
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f17);
    scene.fog = new THREE.Fog(0x0b0f17, 140, 360);

    // Studio environment reflection (RoomEnvironment)
    if (!lightweight) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      scene.environment = pmrem.fromScene(room, 0.04).texture;
      room.dispose();
      pmrem.dispose();
    }

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 600);
    camera.position.set(34, 22, 57);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !lightweight;
    controls.dampingFactor = 0.08;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 8;
    controls.maxDistance = 220;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.target.set(0, 0, 0);

    // Gallery architecture is independent of the optical planes at Z=0 and Z=gap.
    const studioEnvironment = scene.environment;
    const studioBackground = new THREE.Color(0x282726);
    const darkBackground = new THREE.Color(0x020304);
    scene.background = studioBackground;
    const studio = new THREE.Group();
    scene.add(studio);

    const hemiLight = new THREE.HemisphereLight(0xfff5e7, 0x786f69, 0.66);
    const keyLight = new THREE.SpotLight(0xffedda, 610, 0, Math.PI / 3, 0.84, 2);
    keyLight.position.set(13, 31, 22);
    keyLight.target.position.set(-3, -2, -1.2);
    const secondSpot = new THREE.SpotLight(0xe0eaff, 480, 0, .49, .86, 2);
    secondSpot.position.set(-24,43,19);secondSpot.target.position.set(-3,3,-2);
    const fillLight = new THREE.DirectionalLight(0xf8f6ed, 0.46);
    fillLight.position.set(-25, 18, 35);
    studio.add(hemiLight,keyLight,keyLight.target,secondSpot,secondSpot.target,fillLight);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(430, 350),
      new THREE.MeshStandardMaterial({ color: 0x595652, roughness: 0.92, metalness: 0 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.z = 172;
    studio.add(floorMesh);

    // Soft asymmetric pools from overhead track lighting. Texture grain reads as plaster, not a grid.
    const wallTex = galleryTexture((ctx) => {
      const w = ctx.canvas.width, h = ctx.canvas.height;
      const image = ctx.createImageData(w, h);
      let seed = 79213;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const u = x / w, v = y / h;
        const pool = (cx: number, cy: number, sx: number, sy: number) =>
          Math.exp(-(((u - cx) / sx) ** 2 + ((v - cy) / sy) ** 2) * 1.42);
        const light = 48 * pool(.469,.47,.063,.155) + 34 * pool(.53,.47,.045,.128) + 12 * pool(.58,.69,.10,.23);
        const softAmbient = 8*Math.min(1,v*4);
        const horizon = 17 * Math.min(1, (1 - v) * 7);
        const grain = (seed / 4294967296 - .5) * 6 + Math.sin(x * .09 + Math.cos(y * .17)) * .52;
        const i = (y * w + x) * 4;
        image.data[i] = 111 + horizon + light + grain + softAmbient;
        image.data[i + 1] = 106 + horizon + light * .94 + grain + softAmbient;
        image.data[i + 2] = 99 + horizon + light * .84 + grain + softAmbient;
        image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    }, 768, 576);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(390, 300),
      new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false }));
    wall.position.z = -1.2;
    studio.add(wall);
    const smokeBlue=galleryTexture(c=>paintGalleryTags(c,"smile"),256,256);
    const colorMarks=galleryTexture(c=>paintGalleryTags(c,"marks"),256,256);
    const tagMat=(map:THREE.Texture)=>new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,opacity:.79});
    const smile=new THREE.Mesh(new THREE.PlaneGeometry(6.4,6.4),tagMat(smokeBlue));
    smile.rotation.z=.10;
    const marks=new THREE.Mesh(new THREE.PlaneGeometry(9.8,9.8),tagMat(colorMarks));
    marks.rotation.z=-.14;
    studio.add(smile,marks);
    smile.visible=marks.visible=!plainGallery;
    // Small directional heads above the main view; their light falls on the work.
    const spotHousing=new THREE.MeshStandardMaterial({color:0x333433,roughness:.7});
    const spotFace=new THREE.MeshBasicMaterial({color:0xffe8c8});
    for(const [x,y,z] of [[-24,43,19],[13,37,22]]){
      const fixture=new THREE.Group();
      const housing=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.85,3.6,16),spotHousing);
      const lens=new THREE.Mesh(new THREE.CircleGeometry(1.26,16),spotFace);
      lens.rotation.x=-Math.PI/2;lens.position.y=1.82;
      fixture.add(housing,lens);
      fixture.position.set(x,y,z);
      const down=new THREE.Vector3(0,0,-2).sub(fixture.position).normalize();
      fixture.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),down);
      studio.add(fixture);
    }


    const skirting = new THREE.Mesh(new THREE.BoxGeometry(390, 1.4, .31),
      new THREE.MeshStandardMaterial({ color: 0x827a70, roughness: .78 }));
    skirting.position.z = -1.09;
    studio.add(skirting);

    const contactTex = galleryTexture((ctx) => {
      ctx.shadowColor = "rgba(18,12,10,0.84)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = "rgba(18,12,10,0.62)";
      ctx.fillRect(17, 16, 222, 94);
    }, 256, 128);
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: .79, depthWrite: false, toneMapped: false }));
    contact.position.set(.15, -.55, -1.19);
    studio.add(contact);

    const plaqueTex = galleryTexture((ctx) => {
      ctx.fillStyle = "#dfdacf";
      ctx.fillRect(0, 0, 384, 168);
      ctx.fillStyle = "#27241f";
      ctx.font = "700 25px sans-serif";
      ctx.fillText("[inthe]BOX", 24, 46);
      ctx.font = "17px sans-serif";
      ctx.fillText("PARALLAX LIGHTBOX", 24, 89);
      ctx.fillStyle = "#5d5549";
      ctx.font = "14px sans-serif";
      ctx.fillText("VIEW FROM MORE THAN ONE ANGLE", 24, 125);
    }, 384, 168);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.84),
      new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false }));
    plaque.position.z = -1.12;
    studio.add(plaque);

    // --- COMPOSITE BOTTOM PLATE ASSEMBLY (FIXED AT Z = 0) ---
    const bottomGroup = new THREE.Group();
    scene.add(bottomGroup);

    const initW = stateRef.current.sheetW * MM_TO_WORLD;
    const initH = stateRef.current.sheetH * MM_TO_WORLD;

    // 1. Bottom interlaced artwork plane strictly at Z = 0
    const bottomArtMat = new THREE.MeshStandardMaterial({
      color: matchedInk ? 0x000000 : 0xffffff,
      toneMapped: !matchedInk,
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.FrontSide,
    });
    const bottomArtMesh = new THREE.Mesh(new THREE.PlaneGeometry(initW, initH), bottomArtMat);
    bottomArtMesh.position.z = 0;
    bottomArtMesh.receiveShadow = true;
    bottomGroup.add(bottomArtMesh);

    // 2. Rigid archival backing board behind Z = 0 (Z in [-0.45, -0.02])
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.65,
      metalness: 0.15,
    });
    const backingMesh = new THREE.Mesh(new THREE.BoxGeometry(initW + 0.6, initH + 0.6, 0.44), backingMat);
    backingMesh.position.z = -0.24;
    bottomGroup.add(backingMesh);

    // 3. Brushed anodized aluminum outer chassis trim (distinct material roughness/metalness)
    const chassisMat = new THREE.MeshStandardMaterial({
      color: isLaptopFrame ? 0x161518 : 0x334155,
      roughness: isLaptopFrame ? 0.8 : 0.25,
      metalness: isLaptopFrame ? 0.02 : 0.85,
    });
    const frameBarsGroup = new THREE.Group();
    bottomGroup.add(frameBarsGroup);
    const hingeMat = isLaptopFrame ? new THREE.MeshStandardMaterial({
      color: 0x292b2e, roughness: .43, metalness: .58,
    }) : null;
    const hingeOffset = new THREE.Vector3();

    // --- COMPOSITE TOP SLIT MASK ASSEMBLY (MOVABLE VIA ADJUST GRID) ---
    const topGroup = new THREE.Group();
    scene.add(topGroup);

    // 1. Top slit mask plane with true transparent slits (alphaTest cuts out slits cleanly!)
    const topMaskMat = isLaptopFrame||isPhaseField ? new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false,
    }) : new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: registeredWing ? 0.72 : 0.42,
      metalness: registeredWing ? 0 : 0.08,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    const topMaskMesh = new THREE.Mesh(new THREE.PlaneGeometry(initW, initH), topMaskMat);
    topMaskMesh.castShadow = false; // avoid soft shadow blurring fine optical slits
    topGroup.add(topMaskMesh);
    const zoneOutline=new THREE.LineLoop(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x57ffed,transparent:true,opacity:.95,depthTest:false}));
    zoneOutline.position.z=.018;zoneOutline.renderOrder=6;zoneOutline.visible=false;topGroup.add(zoneOutline);

    // 2. Slim acrylic/aluminum rim framing the top slit sheet
    const topRimMat = new THREE.MeshStandardMaterial({
      color: isLaptopFrame ? 0x17161a : 0x4e4b46,
      roughness: isLaptopFrame ? 0.8 : 0.43,
      metalness: isLaptopFrame ? 0.03 : 0.53,
    });
    const topRimGroup = new THREE.Group();
    topGroup.add(topRimGroup);

    // 3. Subtle 4-corner brass registration pins on top grid edge (visible in side view!)
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.2,
      metalness: 0.85,
    });
    const cornerPins: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12), pinMat);
      pin.rotation.x = Math.PI / 2;
      topGroup.add(pin);
      cornerPins.push(pin);
    }

    const rebuildFrameBorders = (wMm: number, hMm: number) => {
      const w = wMm * MM_TO_WORLD;
      const h = hMm * MM_TO_WORLD;

      bottomArtMesh.geometry.dispose();
      bottomArtMesh.geometry = new THREE.PlaneGeometry(w, h);
      backingMesh.geometry.dispose();
      backingMesh.geometry = new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.44);

      topMaskMesh.geometry.dispose();
      topMaskMesh.geometry = new THREE.PlaneGeometry(w, h);

      // Rebuild bottom aluminum trim bars
      while (frameBarsGroup.children.length > 0) {
        const ch = frameBarsGroup.children.pop() as THREE.Mesh;
        ch.geometry.dispose();
      }
      const barThick = isLaptopFrame ? FRAME_TRIAL_DEPTH.border * MM_TO_WORLD : 0.35;
      const barDepth = isLaptopFrame ? (FRAME_TRIAL_DEPTH.shell - FRAME_TRIAL_DEPTH.lid) * MM_TO_WORLD : 0.56;
      const rearBorderZ = isLaptopFrame ? -barDepth / 2 : -0.2;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + barThick * 2, barThick, barDepth), chassisMat);
      topBar.position.set(0, h / 2 + barThick / 2, rearBorderZ);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(w + barThick * 2, barThick, barDepth), chassisMat);
      botBar.position.set(0, -h / 2 - barThick / 2, rearBorderZ);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(barThick, h, barDepth), chassisMat);
      leftBar.position.set(-w / 2 - barThick / 2, 0, rearBorderZ);
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(barThick, h, barDepth), chassisMat);
      rightBar.position.set(w / 2 + barThick / 2, 0, rearBorderZ);
      frameBarsGroup.add(topBar, botBar, leftBar, rightBar);
      if (isLaptopFrame && hingeMat) {
        const radius = FRAME_TRIAL_DEPTH.hingeRadius * MM_TO_WORLD;
        const topEdge = h / 2 + barThick;
        const barrelLength = 2.1;
        for (const side of [-1, 1]) {
          const x = side * (w + 2 * barThick) * .27;
          const rearLeaf = new THREE.Mesh(new THREE.BoxGeometry(barrelLength, .065, .55), hingeMat);
          rearLeaf.position.set(x, topEdge + .025, -.30);
          frameBarsGroup.add(rearLeaf);
          // Two short black barrels sit along the nearly flush seam, as in the reference.
          for (let i = -1; i <= 1; i++) {
            const barrel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, .67, 14), hingeMat);
            barrel.rotation.z = Math.PI / 2;
            barrel.position.set(x + i * .70, topEdge + radius * .65,
              FRAME_TRIAL_DEPTH.seam * MM_TO_WORLD / 2);
            frameBarsGroup.add(barrel);
          }
        }
      }

      const floorY = -GALLERY_ART_CENTER_HEIGHT_MM * MM_TO_WORLD;
      floorMesh.position.y = floorY;
      wall.position.y = floorY + 150;
      skirting.position.y = floorY + .70;
      smile.position.set(w/2+(isLaptopFrame?5.5:4.8), h*.31,wall.position.z+.014);
      marks.position.set(-w/2-(isLaptopFrame?7.1:6),h*.12,wall.position.z+.014);
      contact.scale.set((w + .8) * 256 / 222, (h + .85) * 128 / 94, 1);
      plaque.position.set(w / 2 + 4.2, -h / 2 + 1.2, -1.12);

      // Rebuild top grid sleek edge rim
      while (topRimGroup.children.length > 0) {
        const ch = topRimGroup.children.pop() as THREE.Mesh;
        ch.geometry.dispose();
      }
      const rimT = isLaptopFrame ? FRAME_TRIAL_DEPTH.border * MM_TO_WORLD : 0.14;
      const rimD = isLaptopFrame ? FRAME_TRIAL_DEPTH.lid * MM_TO_WORLD : 0.12;
      const tTop = new THREE.Mesh(new THREE.BoxGeometry(w + rimT * 2, rimT, rimD), topRimMat);
      tTop.position.set(0, h / 2 + rimT / 2, 0);
      const tBot = new THREE.Mesh(new THREE.BoxGeometry(w + rimT * 2, rimT, rimD), topRimMat);
      tBot.position.set(0, -h / 2 - rimT / 2, 0);
      const tLeft = new THREE.Mesh(new THREE.BoxGeometry(rimT, h, rimD), topRimMat);
      tLeft.position.set(-w / 2 - rimT / 2, 0, 0);
      const tRight = new THREE.Mesh(new THREE.BoxGeometry(rimT, h, rimD), topRimMat);
      tRight.position.set(w / 2 + rimT / 2, 0, 0);
      topRimGroup.add(tTop, tBot, tLeft, tRight);
      if (isLaptopFrame && hingeMat) {
        topRimGroup.position.z = rimD / 2;
        for (const side of [-1, 1]) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.1, .065, .50), hingeMat);
          leaf.position.set(side * (w + 2 * rimT) * .27, h / 2 + rimT + .025, .25 - rimD / 2);
          topRimGroup.add(leaf);
        }
      }

      // Corner registration pin markers
      const hw = w / 2;
      const hh = h / 2;
      cornerPins[0].position.set(-hw, hh, 0);
      cornerPins[1].position.set(hw, hh, 0);
      cornerPins[2].position.set(-hw, -hh, 0);
      cornerPins[3].position.set(hw, -hh, 0);
      if (isLaptopFrame) cornerPins.forEach(pin=>{pin.visible=false;});
    };

    rebuildFrameBorders(stateRef.current.sheetW, stateRef.current.sheetH);

    const applyGridPoseToGroup = (pose: GridPose3D) => {
      const { clampedPose } = computeGridCornerGapsMm(
        pose,
        stateRef.current.sheetW,
        stateRef.current.sheetH
      );
      // Tiny epsilon only for WebGL depth buffer separation at exact 0mm gap so there's zero Z-fighting
      // while optical parallax remains mathematically zero!
      const zWorld = Math.max(0.004, clampedPose.gapMm * MM_TO_WORLD);
      if(isLaptopFrame) {
        const z=(galleryWallOffsetMm(stateRef.current.calibratedGap)-wallStandOffMm(stateRef.current.wallOffset))*MM_TO_WORLD;
        wall.position.z=z;contact.position.z=z+.01;skirting.position.z=z+.11;plaque.position.z=z+.08;
        smile.position.z=z+.014;marks.position.z=z+.014;floorMesh.position.z=z+175;
      }
      if (isLaptopFrame) {
        // The screen stays at z=0. The wooden housing meets the lid at the face,
        // regardless of where the display is behind the frame.
        frameBarsGroup.position.z = zWorld - FRAME_TRIAL_DEPTH.seam * MM_TO_WORLD;
      }
      topGroup.position.set(
        clampedPose.shiftXMm * MM_TO_WORLD,
        clampedPose.shiftYMm * MM_TO_WORLD,
        zWorld
      );
      _tmpEuler.set(
        THREE.MathUtils.degToRad(clampedPose.tiltXDeg),
        THREE.MathUtils.degToRad(clampedPose.tiltYDeg),
        THREE.MathUtils.degToRad(clampedPose.twistZDeg),
        "XYZ"
      );
      topGroup.quaternion.setFromEuler(_tmpEuler);
      if (isLaptopFrame && stateRef.current.lidAngle > 0 && !stateRef.current.abCompareEnabled) {
        // Keep the upper edge fixed while the bottom swings out toward the viewer.
        const angle = THREE.MathUtils.degToRad(stateRef.current.lidAngle);
        const pivotY = (stateRef.current.sheetH / 2 + FRAME_TRIAL_DEPTH.border + FRAME_TRIAL_DEPTH.hingeRadius * .65) * MM_TO_WORLD;
        const pivotZ = -FRAME_TRIAL_DEPTH.seam * MM_TO_WORLD / 2;
        const offset = lidHingeOffset(angle, pivotY, pivotZ);
        topGroup.position.add(hingeOffset.set(0, offset.y, offset.z).applyQuaternion(topGroup.quaternion));
        topGroup.rotateX(-angle);
      }
      topMaskMat.polygonOffset = clampedPose.gapMm < 0.2;
      topMaskMat.polygonOffsetFactor = -1;
      topMaskMat.polygonOffsetUnits = -1;
    };

    applyGridPoseToGroup(stateRef.current.gridPose3D);

    // On-demand render scheduler (skill compliant with software-WebGL afterDraw pacing)
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          cb();
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const projectCornerLabels = () => {
      if (!stateRef.current.showCornerLabels || stateRef.current.abCompareEnabled) return;
      const { clampedPose, corners } = computeGridCornerGapsMm(
        stateRef.current.gridPose3D,
        stateRef.current.sheetW,
        stateRef.current.sheetH
      );
      topGroup.updateMatrixWorld(true);
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      const hw = (stateRef.current.sheetW * MM_TO_WORLD) / 2;
      const hh = (stateRef.current.sheetH * MM_TO_WORLD) / 2;

      const specs: Array<{ id: "TL" | "TR" | "BL" | "BR"; lx: number; ly: number; gapMm: number }> = [
        { id: "TL", lx: -hw, ly: hh, gapMm: corners.tl },
        { id: "TR", lx: hw, ly: hh, gapMm: corners.tr },
        { id: "BL", lx: -hw, ly: -hh, gapMm: corners.bl },
        { id: "BR", lx: hw, ly: -hh, gapMm: corners.br },
      ];

      const projected: CornerLabelPos[] = specs.map((sp) => {
        _tmpCorner.set(sp.lx, sp.ly, 0).applyMatrix4(topGroup.matrixWorld).project(camera);
        return {
          id: sp.id,
          x: ((_tmpCorner.x + 1) / 2) * w,
          y: ((-_tmpCorner.y + 1) / 2) * h,
          gapMm: sp.gapMm,
          visible: _tmpCorner.z >= -1 && _tmpCorner.z <= 1,
        };
      });
      setCornerLabels(projected);
      void clampedPose;
    };

    const renderFrame = () => {
      const cw = Math.max(1, container.clientWidth);
      const ch = Math.max(1, container.clientHeight);
      if (renderer.domElement.width !== Math.round(cw * renderer.getPixelRatio()) ||
          renderer.domElement.height !== Math.round(ch * renderer.getPixelRatio())) {
        renderer.setSize(cw, ch, false);
      }

      flushCameraGesture();
      controls.update();
      const gridMode = stateRef.current.gridDisplay;
      topGroup.visible = gridMode !== "off";
      topRimGroup.visible = gridMode === "physical";
      const frontMix=stateRef.current.previewMix.mask??1,rearMix=stateRef.current.previewMix.rear??1;
      topMaskMat.opacity = (gridMode === "guide" ? 0.20 : 1)*frontMix;
      topMaskMat.alphaTest = (gridMode === "guide" ? 0.07 : 0.35)*frontMix;
      topMaskMat.depthWrite = gridMode === "physical" && frontMix>=.99;
      topMaskMesh.visible=frontMix>0;
      bottomArtMesh.visible=rearMix>0;
      bottomArtMat.opacity=rearMix;
      if(bottomArtMat.transparent!==(rearMix<1)){bottomArtMat.transparent=rearMix<1;bottomArtMat.needsUpdate=true;}
      bottomArtMat.depthWrite=rearMix>=.99;

      if(stateRef.current.abCompareEnabled&&window.matchMedia("(max-width:720px)").matches){
        applyGridPoseToGroup(stateRef.current.compareSide==="A"?stateRef.current.poseA:stateRef.current.poseB);
        camera.aspect=cw/ch;camera.zoom=Math.max(.45,Math.min(1,camera.aspect/.82));camera.updateProjectionMatrix();
        renderer.setScissorTest(false);renderer.setViewport(0,0,cw,ch);renderer.render(scene,camera);
        applyGridPoseToGroup(stateRef.current.gridPose3D);
      } else if (stateRef.current.abCompareEnabled) {
        // Synchronized Side-by-Side A/B Scissor Rendering with IDENTICAL camera & artwork!
        const halfW = Math.floor(cw / 2);
        camera.aspect = Math.max(0.1, halfW / ch);
        camera.zoom = Math.max(0.45, Math.min(1, camera.aspect / 0.82))*(stateRef.current.eyeFocus?3.7:1);
        camera.updateProjectionMatrix();

        renderer.setScissorTest(true);

        // Left half: Pose A
        applyGridPoseToGroup(stateRef.current.poseA);
        renderer.setViewport(0, 0, halfW, ch);
        renderer.setScissor(0, 0, halfW, ch);
        renderer.render(scene, camera);

        // Right half: Pose B
        applyGridPoseToGroup(stateRef.current.poseB);
        renderer.setViewport(halfW, 0, cw - halfW, ch);
        renderer.setScissor(halfW, 0, cw - halfW, ch);
        renderer.render(scene, camera);

        renderer.setScissorTest(false);
        // Restore active gridPose3D transform after split draw
        applyGridPoseToGroup(stateRef.current.gridPose3D);
      } else {
        camera.aspect = Math.max(0.1, cw / ch);
        camera.zoom = Math.max(0.45, Math.min(1, camera.aspect / 0.82))*(stateRef.current.eyeFocus?3.7:1);
        camera.updateProjectionMatrix();
        applyGridPoseToGroup(stateRef.current.gridPose3D);
        renderer.setViewport(0, 0, cw, ch);
        renderer.render(scene, camera);
        projectCornerLabels();
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        renderFrame();
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const pauseRouteForOrbit = () => {
      manualOrbitRef.current = true;
      setReplayDir(0);
    };
    controls.addEventListener("start", pauseRouteForOrbit);
    controls.addEventListener("change", requestRender);

    // Touch orbit stays intact; Pan captures drag/pinch on the same canvas for mouse and touch.
    const surface = renderer.domElement;
    const fingers = new Map<number, { x: number; y: number }>();
    const orbitVector = new THREE.Vector3();
    const orbitSpherical = new THREE.Spherical();
    let pendingX = 0, pendingY = 0, pendingTwist = 0, pendingZoom = 1;
    let pendingPan = false;
    const frontCorner = new THREE.Vector3();
    const frontDepth = () => {
      const s=stateRef.current;
      applyGridPoseToGroup(s.gridPose3D);
      topGroup.updateWorldMatrix(true,false);
      const border = isLaptopFrame ? FRAME_TRIAL_DEPTH.border : 2;
      const hw = (s.sheetW/2 + border)*MM_TO_WORLD, hh = (s.sheetH/2 + border)*MM_TO_WORLD;
      const values = [-1,1].flatMap(u=>[-1,1].map(v=>frontCorner.set(hw*u,hh*v,.3).applyMatrix4(topGroup.matrixWorld).z));
      return {reference:topGroup.position.z, clearance:Math.max(0,...values)+2.2};
    };
    const faceOn = (x=controls.target.x,y=controls.target.y) => {
      const {clearance}=frontDepth();
      // Drop any OrbitControls momentum before locking the camera perpendicular to the rear.
      const damping=controls.enableDamping;
      controls.enableDamping=false; controls.update(); controls.enableDamping=damping;
      const z=Math.max(clearance, camera.position.z > 0 ? camera.position.z : camera.position.distanceTo(controls.target));
      controls.minDistance=2.2;
      controls.target.set(x,y,0); camera.position.set(x,y,z);
      camera.lookAt(controls.target); camera.updateMatrixWorld(); requestRender();
    };
    const geometry = () => {
      const [a, b] = fingers.values();
      if (!a) return null;
      if (!b) return { x: a.x, y: a.y, distance: 0, angle: 0 };
      const dx = b.x - a.x, dy = b.y - a.y;
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
    };
    const onViewPointer = (e: PointerEvent) => {
      const tracked=fingers.has(e.pointerId);
      const pan=stateRef.current.cameraPan;
      if(!tracked&&(stateRef.current.controlMode!=="view"||(!pan&&e.pointerType!=="touch")))return;
      if(!tracked&&e.type!=="pointerdown")return;
      if(e.type==="pointerdown"&&e.pointerType!=="touch"&&e.button!==0&&e.button!==1&&e.button!==2)return;
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "pointerdown") {
        if (fingers.size >= 2) return;
        if(!fingers.size){flushCameraGesture();pendingPan=pan;}
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        pauseRouteForOrbit();
        try { surface.setPointerCapture(e.pointerId); } catch { /* WebView may already own implicit capture. */ }
      } else if (e.type === "pointermove") {
        if (!fingers.has(e.pointerId)) return;
        const previous = geometry();
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const next = geometry();
        if (!previous || !next) return;
        pendingX += next.x - previous.x;
        pendingY += next.y - previous.y;
        if (previous.distance >= 12 && next.distance >= 12) {
          pendingZoom *= previous.distance / next.distance;
          const delta = next.angle - previous.angle;
          pendingTwist += Math.atan2(Math.sin(delta), Math.cos(delta));
        }
        requestRender();
      } else {
        fingers.delete(e.pointerId);
        if (e.type === "pointercancel" && fingers.size === 0) {
          pendingX = pendingY = pendingTwist = 0;
          pendingZoom = 1;
        }
      }
    };
    const flushCameraGesture = () => {
      if (!pendingX && !pendingY && !pendingTwist && pendingZoom === 1) return;
      if(pendingPan){
        const s=stateRef.current;
        const {reference,clearance}=frontDepth();
        const shift=straightOnDrag(pendingX,pendingY,surface.clientHeight,camera.position.z,reference,camera.fov,camera.zoom);
        const x=THREE.MathUtils.clamp(controls.target.x+shift.x,-s.sheetW*MM_TO_WORLD,s.sheetW*MM_TO_WORLD);
        const y=THREE.MathUtils.clamp(controls.target.y+shift.y,-s.sheetH*MM_TO_WORLD,s.sheetH*MM_TO_WORLD);
        const z=straightOnDolly(camera.position.z,reference,pendingZoom,clearance,controls.maxDistance);
        controls.minDistance=2.2;
        camera.position.set(x,y,z);controls.target.set(x,y,0);
        camera.lookAt(controls.target);camera.updateMatrixWorld();
        pendingX=pendingY=pendingTwist=0;pendingZoom=1;
        return;
      }
      orbitSpherical.setFromVector3(orbitVector.copy(camera.position).sub(controls.target));
      const scale = Math.PI * 1.35 / Math.max(280, Math.min(surface.clientWidth, surface.clientHeight));
      orbitSpherical.theta -= pendingX * scale + pendingTwist * 0.62;
      orbitSpherical.phi = THREE.MathUtils.clamp(orbitSpherical.phi - pendingY * scale, 0.05, Math.PI - 0.05);
      orbitSpherical.radius = THREE.MathUtils.clamp(orbitSpherical.radius * pendingZoom, controls.minDistance, controls.maxDistance);
      camera.position.copy(orbitVector.setFromSpherical(orbitSpherical).add(controls.target));
      camera.lookAt(controls.target);
      pendingX = pendingY = pendingTwist = 0;
      pendingZoom = 1;
    };
    const onCameraWheel=(e:WheelEvent)=>{
      if(stateRef.current.controlMode!=="view"||!stateRef.current.cameraPan)return;
      e.preventDefault();e.stopImmediatePropagation();
      pauseRouteForOrbit();
      pendingPan=true;
      const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1);
      pendingZoom*=Math.exp(THREE.MathUtils.clamp(pixels,-240,240)*.0024);
      requestRender();
    };
    surface.addEventListener("wheel",onCameraWheel,{capture:true,passive:false});
    const touchEvents = ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"] as const;
    touchEvents.forEach((type) => surface.addEventListener(type, onViewPointer, { capture: true, passive: false }));

    // Direct 3D pointer drag in ADJUST GRID mode (moves ONLY the top grid, never camera!)
    let gridDragActive = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartPose: GridPose3D = { ...DEFAULT_GRID_POSE_3D };

    const handlePointerDown = (e: PointerEvent) => {
      if (stateRef.current.controlMode !== "adjust") return;
      gridDragActive = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartPose = { ...stateRef.current.gridPose3D };
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!gridDragActive || stateRef.current.controlMode !== "adjust") return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const axis = stateRef.current.adjustDragAxis;

      const candidate: GridPose3D = { ...dragStartPose };
      if (axis === "shift") {
        candidate.shiftXMm = Number(
          Math.max(-60, Math.min(60, dragStartPose.shiftXMm + dx * 0.2)).toFixed(2)
        );
        candidate.shiftYMm = Number(
          Math.max(-60, Math.min(60, dragStartPose.shiftYMm - dy * 0.2)).toFixed(2)
        );
      } else if (axis === "gap") {
        candidate.gapMm = Number(
          Math.max(0, Math.min(45, dragStartPose.gapMm - dy * 0.12)).toFixed(2)
        );
      } else if (axis === "tilt") {
        candidate.tiltYDeg = Number(
          Math.max(-22, Math.min(22, dragStartPose.tiltYDeg + dx * 0.12)).toFixed(2)
        );
        candidate.tiltXDeg = Number(
          Math.max(-22, Math.min(22, dragStartPose.tiltXDeg + dy * 0.12)).toFixed(2)
        );
      } else if (axis === "twist") {
        candidate.twistZDeg = Number(
          Math.max(-45, Math.min(45, dragStartPose.twistZDeg - dx * 0.18)).toFixed(2)
        );
      }

      // Enforce collision prevention so top grid never passes through bottom plate!
      const { clampedPose } = computeGridCornerGapsMm(
        candidate,
        stateRef.current.sheetW,
        stateRef.current.sheetH
      );
      stateRef.current.gridPose3D = clampedPose;
      onUpdateGridPoseRef.current(clampedPose);
      requestRender();
    };

    const handlePointerUp = () => {
      gridDragActive = false;
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("pointercancel", handlePointerUp);

    const resizeObserver = new ResizeObserver(() => requestRender());
    resizeObserver.observe(container);

    let physicalMask: THREE.CanvasTexture | null = null;
    let storyTexture: THREE.CanvasTexture | null = null;
    const setStoryTexture = (surface: HTMLCanvasElement | null) => {
      if(storyTexture)storyTexture.dispose();
      storyTexture=surface ? new THREE.CanvasTexture(surface) : null;
      if (storyTexture) storyTexture.colorSpace=THREE.SRGBColorSpace;
      topMaskMat.map=storyTexture ?? physicalMask;
      topMaskMat.needsUpdate=true;
      requestRender();
    };
    const setTextures = (bottomCanvas: HTMLCanvasElement, maskCanvas: HTMLCanvasElement) => {
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const oldBottom = bottomArtMat.map;
      const bottomTex = new THREE.CanvasTexture(bottomCanvas);
      bottomTex.colorSpace = THREE.SRGBColorSpace;
      bottomTex.anisotropy = maxAniso;
      if (stateRef.current.calibratedPrint) {
        // Mipmaps otherwise average adjacent source poses before the physical mask sees them.
        bottomTex.minFilter = THREE.LinearFilter;
        bottomTex.generateMipmaps = false;
      }
      bottomTex.needsUpdate = true;
      if (bottomArtMat.emissive.getHex() !== 0) bottomArtMat.emissiveMap = bottomTex;
      bottomArtMat.map = bottomTex;
      bottomArtMat.needsUpdate = true;
      if (oldBottom) oldBottom.dispose();

      const oldMask = physicalMask;
      const maskTex = new THREE.CanvasTexture(maskCanvas);
      maskTex.colorSpace = THREE.SRGBColorSpace;
      maskTex.anisotropy = maxAniso;
      maskTex.minFilter = THREE.LinearFilter;
      maskTex.magFilter = THREE.LinearFilter;
      maskTex.generateMipmaps = false; // keeps razor-sharp transparent slit edges!
      maskTex.needsUpdate = true;
      physicalMask = maskTex;
      if(!storyTexture)topMaskMat.map = maskTex;
      topMaskMat.needsUpdate = true;
      if (oldMask) oldMask.dispose();

      requestRender();
    };

    const setCameraLookAt = (pos: THREE.Vector3, target: THREE.Vector3, exactFov?:number) => {
      // Adapt framing on narrow phones without moving the virtual eye farther away.
      const aspect = Math.max(0.3, container.clientWidth / Math.max(1, container.clientHeight));
      const halfW = (stateRef.current.sheetW + (isLaptopFrame ? FRAME_TRIAL_DEPTH.border * 2 : 0)) * MM_TO_WORLD * 0.58;
      const displayDistance = Math.max(8, pos.distanceTo(target));
      const paintedHeight = isLaptopFrame ? (stateRef.current.sheetH + FRAME_TRIAL_DEPTH.border * 2) * MM_TO_WORLD * .84 : stateRef.current.hasArtMask ? stateRef.current.sheetH * MM_TO_WORLD * (aspect < .75 ? .72 : .90) : 0;
      camera.fov = exactFov ?? Math.max(34, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(halfW / aspect, paintedHeight) / displayDistance)));
      camera.updateProjectionMatrix();
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.minDistance = exactFov===undefined?8:Math.min(8,pos.distanceTo(target));
      if (exactFov===undefined && !thresholdPiece && stateRef.current.hasArtMask && target.lengthSq() === 0) controls.target.y = -2.5;
      controls.update();
      requestRender();
    };

    engineRef.current = {
      renderer,
      scene,
      camera,
      controls,
      bottomArtMesh,
      bottomGroup,
      topMaskMesh,
      topGroup,
      requestRender,
      applyGridPoseToGroup,
      setCameraLookAt,
      faceOn,
      flushCameraGesture,
      updatePlateSizes: rebuildFrameBorders,
      setTextures,
      setStoryTexture,
      setZoneOutline: (points)=>{
        zoneOutline.geometry.dispose();
        zoneOutline.geometry=new THREE.BufferGeometry().setFromPoints(points.map(q=>new THREE.Vector3(
          (q.x-stateRef.current.sheetW/2)*MM_TO_WORLD,(stateRef.current.sheetH/2-q.y)*MM_TO_WORLD,0)));
        zoneOutline.visible=points.length>2;
        requestRender();
      },
      setStudioLights: (enabled) => {
        studio.visible = enabled;
        // Light uniforms are disabled too, including the environment's indirect reflection.
        hemiLight.intensity = enabled ? .66 : 0;
        keyLight.intensity = enabled ? 610 : 0;
        secondSpot.intensity=enabled?480:0;
        fillLight.intensity = enabled ? .46 : 0;
        scene.environment = enabled ? studioEnvironment : null;
        scene.background = enabled ? studioBackground : darkBackground;
        requestRender();
      },
      setBacklight: (enabled) => {
        bottomArtMat.emissiveMap = enabled ? bottomArtMat.map : null;
        bottomArtMat.emissive.setHex(enabled ? 0xffffff : 0x000000);
        bottomArtMat.emissiveIntensity = enabled && !matchedInk ? 1.65 : 1;
        bottomArtMat.needsUpdate = true;
        requestRender();
      },
    };

    if (!lightweight) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", pauseRouteForOrbit);
      controls.removeEventListener("change", requestRender);
      touchEvents.forEach((type) => surface.removeEventListener(type, onViewPointer, true));
      surface.removeEventListener("wheel",onCameraWheel,true);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointercancel", handlePointerUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
          else if (mat) mat.dispose();
        }
      });
      if (bottomArtMat.map) bottomArtMat.map.dispose();
      zoneOutline.geometry.dispose();zoneOutline.material.dispose();
      physicalMask?.dispose();
      storyTexture?.dispose();
      studioEnvironment?.dispose();
      wallTex.dispose();smokeBlue.dispose();colorMarks.dispose();
      contactTex.dispose();
      plaqueTex.dispose();
      renderer.domElement.removeEventListener("webglcontextlost",contextLost);
      renderer.domElement.removeEventListener("webglcontextrestored",contextRestored);
      renderer.dispose();
      engineRef.current = null;
    };
  }, [isLaptopFrame,isPhaseField,matchedInk,plainGallery,thresholdPiece]);

  // Toggle OrbitControls strictly by controlMode (VIEW = enabled, ADJUST GRID = disabled!)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.controls.enabled = controlMode === "view" && !cameraPan;
    eng.requestRender();
  }, [controlMode,cameraPan,isLaptopFrame,isPhaseField,matchedInk,plainGallery]);

  // Update plate physical dimensions when printSpec changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.updatePlateSizes(sheetW, sheetH);
    eng.requestRender();
  }, [sheetW, sheetH]);

  // Trigger re-render when grid pose, A/B mode, or corner labels toggle
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.requestRender();
  }, [gridPose3D, abCompareEnabled, poseA, poseB, showCornerLabels, gridDisplay, lidAngle,wallOffset,printSpec.plateGapMm,previewMix,compareSide]);

  useEffect(()=>{
    engineRef.current?.setZoneOutline(zoneOpen&&liveId&&!abCompareEnabled?(pickGeometry[liveId]?.polygonMm??[]):[]);
  },[zoneOpen,liveId,pickGeometry,abCompareEnabled,isLaptopFrame]);

  const pickAt=(clientX:number,clientY:number)=>{
    const eng=engineRef.current;
    if(!eng||abCompareEnabled||lidAngle>0)return;
    const box=eng.renderer.domElement.getBoundingClientRect();
    const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX-box.left)/box.width)*2-1,-((clientY-box.top)/box.height)*2+1),eng.camera);
    eng.topGroup.updateMatrixWorld(true);
    const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0).applyMatrix4(eng.topMaskMesh.matrixWorld);
    const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());
    if(!hit)return;
    eng.topMaskMesh.worldToLocal(hit);
    const pt={x:sheetW/2+hit.x/MM_TO_WORLD,y:sheetH/2-hit.y/MM_TO_WORLD};
    const found=[...pickZones].reverse().find(z=>insideZone(pt,pickGeometry[z.id]?.polygonMm??[]));
    if(!found){lastTap.current=null;return;}
    const time=performance.now(),last=lastTap.current;
    if(last?.zone===found.id&&time-last.time<390&&Math.hypot(last.x-clientX,last.y-clientY)<28){
      lastTap.current=null;setReplayDir(0);
      if(onOpenSquareLayer)onOpenSquareLayer(found.id);else{showZoneEditor(found.id);setStudioTab("zone");}return;
    }
    lastTap.current={zone:found.id,x:clientX,y:clientY,time};
    if(zoneOpen||studioTab==="zone"){onSelectZone(found.id);setReplayDir(0);}
  };

  const showZoneEditor=(id?:string)=>{
    if(id||liveId)onSelectZone(id??liveId!);
    setZoneOpen(true);setStudioTab("zone");setControlMode("view");setReplayDir(0);setPathsOpen(false);setViewMenu(null);
    setCalibrationOpen(false);setStoryOpen(false);setReadUndertow(false);setGridDisplay("physical");
    setLidAngle(0);setAbCompareEnabled(false);
  };
  // Build actual interlaced Bottom-Art + Top-Mask textures matching Print Exports 1:1
  useEffect(() => {
    if (!svgContent) return;
    let cancelled = false;
    setIsBuildingTextures(true);

    const bakeTimer=window.setTimeout(async () => {
      try {
        const pxPerMm = projectionStudio.ink.length
          ? Math.min(8, 1800 / Math.max(sheetW,sheetH))
          : printSpec.calibrationDistanceMm ? Math.min(12, 3960 / Math.max(sheetW, sheetH))
          : Math.min(8, Math.max(5, 1600 / Math.max(sheetW, sheetH)));
        const shoalSource = outerShoals ? Object.values(frameSources).find(s => s.frames.length >= 9) : undefined;
        if (shoalSource) {
          const plates = await bakeOuterShoals(Math.round(sheetW * pxPerMm), Math.round(sheetH * pxPerMm),
            sheetW, sheetH, printSpec.marginMm, shoalSource);
          const reports=projectionStudio.ink.length?await projectStudioInk(plates.rear,plates.mask,{widthMm:sheetW,heightMm:sheetH,gapMm:printSpec.plateGapMm},projectionStudio,inkMix,true):[];
          if (!cancelled) {fallbackPlates.current={rear:plates.rear,mask:plates.mask};setFallbackReady(v=>v+1);engineRef.current?.setTextures(plates.rear, plates.mask);setProjectionReports(reports);setProjectionIssue(null);}
          return;
        }
        const bottomRes = await renderBottomArtCanvas({
          svgContent,
          zones,
          zoneSettings,
          frameSources,
          printSpec,
          commonAnchor,
          pxPerMm,
          soloZoneId,
          hiddenZoneIds,
          forPrintExport: false,
        });
        const maskRes = renderTopMaskCanvas({
          svgContent,
          zones,
          zoneSettings,
          printSpec,
          commonAnchor,
          pxPerMm,
          soloZoneId,
          hiddenZoneIds,
          forPrintExport: false,
          opaqueSurround: hasArtMask,
        });
        if(plainGallery&&!hasArtMask&&!topArtwork){
          // Preview-only graphite makes black-on-black slits readable. Keep alpha
          // untouched and leave the print mask and rear substrate as authored.
          const ctx=maskRes.canvas.getContext("2d");
          if(ctx){
            ctx.save();ctx.globalCompositeOperation="source-atop";
            ctx.fillStyle="#343a45";ctx.fillRect(0,0,maskRes.canvas.width,maskRes.canvas.height);
            ctx.restore();
          }
        }
        if (topArtwork && showTopArt) await paintTopPlate(maskRes.canvas, topArtwork, maskRes.layout.artRectMm, pxPerMm, registeredWing && !fullWingPaint ? .16 : 1);
        if (cancelled) return;
        if (waveformPath && referenceFlat && referenceTilt && revealInk) {
          bakeWaveformReveal(bottomRes.canvas, maskRes.canvas, sheetW, sheetH, waveformPath, referenceTilt, referenceFlat);
        }
        try{
          const reports=projectionStudio.ink.length?await projectStudioInk(bottomRes.canvas,maskRes.canvas,
            {widthMm:sheetW,heightMm:sheetH,gapMm:printSpec.plateGapMm},projectionStudio,inkMix,true):[];
          if(cancelled)return;
          setProjectionReports(reports);setProjectionIssue(null);
        }catch(err){
          if(cancelled)return;
          setProjectionIssue(err instanceof Error?err.message:"Unable to project the drawing.");
        }
        fallbackPlates.current={rear:bottomRes.canvas,mask:maskRes.canvas};setFallbackReady(v=>v+1);
        engineRef.current?.setTextures(bottomRes.canvas, maskRes.canvas);
        if (isLaptopFrame) {rearPixels.current=bottomRes.canvas;setRearReady(true);setScreenArt(null);}
      } catch (err) {
        console.error("3D texture generation failed:", err);
      } finally {
        if (!cancelled) setIsBuildingTextures(false);
      }
    }, zoneOpen ? 65 : 0);

    return () => {
      cancelled = true;window.clearTimeout(bakeTimer);
    };
  }, [zoneOpen, svgContent, zones, zoneSettings, frameSources, printSpec, commonAnchor, soloZoneId, hiddenZoneIds, sheetW, sheetH, waveformPath, referenceFlat, referenceTilt, revealInk, outerShoals, topArtwork, showTopArt, hasArtMask, registeredWing, fullWingPaint, isLaptopFrame, projectionStudio, inkMix,plainGallery]);

  useEffect(()=>{
    if(!webglUnavailable)return;
    const c=fallbackCanvas.current, p=fallbackPlates.current;
    if(!c||!p)return;
    const scale=Math.min(1,720/Math.max(p.rear.width,p.rear.height));
    c.width=Math.round(p.rear.width*scale);c.height=Math.round(p.rear.height*scale);
    const ctx=c.getContext("2d");if(!ctx)return;
    ctx.drawImage(p.rear,0,0,c.width,c.height);
    if(gridDisplay!=="off"){
      ctx.globalAlpha=gridDisplay==="guide"?.42:1;
      ctx.drawImage(p.mask,0,0,c.width,c.height);
    }
  },[webglUnavailable,fallbackReady,gridDisplay]);

  // Move 3D camera along the selected saved Viewer Path (identical physical geometry!)
  const undertowStop=Math.round(routeT*8);
  useEffect(()=>{
    const engine=engineRef.current;
    if(!engine)return;
    if(!isUndertowPath||!readUndertow||!topArtwork||lidAngle>0||gridDisplay!=="physical"||abCompareEnabled){
      engine.setStoryTexture(null);return;
    }
    let cancelled=false;
    void import("../utils/blueUndertow").then(m=>m.readUndertowStory(topArtwork,undertowStop))
      .then(tex=>{if(!cancelled) engine.setStoryTexture(tex);})
      .catch(()=>{if(!cancelled)engine.setStoryTexture(null);});
    return ()=>{cancelled=true;};
  },[isUndertowPath,readUndertow,topArtwork,lidAngle,gridDisplay,abCompareEnabled,undertowStop]);

  const jumpPeek=(v:{xMm:number;yMm:number},zoom=eyeZoom)=>{
    const eng=engineRef.current;if(!eng)return;
    const eye=new THREE.Vector3(v.xMm*MM_TO_WORLD,-v.yMm*MM_TO_WORLD,PHASE_DISTANCE*MM_TO_WORLD);
    const focus=zoom&&phaseField==="bone-eclipse";
    eng.camera.zoom=focus?3.7:1;
    eng.setCameraLookAt(eye,focus?new THREE.Vector3(77.7*MM_TO_WORLD,2.77*MM_TO_WORLD,0):new THREE.Vector3());
    eng.camera.updateProjectionMatrix();eng.requestRender();
  };
  const positionCameraOnPath = (tVal: number) => {
    const eng = engineRef.current;
    if (!eng || !activePath) return;
    setCameraPan(false);
    const pt = sampleViewerPathAtT(activePath, tVal);
    // Physical mapping: X right = +X, 2D Y down = -Y in Three.js, distance = +Z
    eng.setCameraLookAt(
      new THREE.Vector3(pt.xMm * MM_TO_WORLD, -pt.yMm * MM_TO_WORLD, pt.viewingDistanceMm * MM_TO_WORLD),
      eyeZoom&&phaseField==="bone-eclipse"?new THREE.Vector3(77.7*MM_TO_WORLD,2.77*MM_TO_WORLD,0):new THREE.Vector3(0, 0, 0)
    );
  };

  useEffect(() => {
    engineRef.current?.setBacklight(backlight);
    engineRef.current?.setStudioLights(studioLightsOn);
  }, [backlight, studioLightsOn,isPhaseField,matchedInk,plainGallery]);

  useEffect(() => {
    if ((isLab || hasArtMask || isLaptopFrame) && activePath) { setRouteT(initialPathT); positionCameraOnPath(initialPathT); }
    else if (outerShoals && activePath) {
      setRouteT(shoalT(-43)); positionCameraOnPath(shoalT(-43));
    } else if (waveformPath && activePath?.id === waveformPath.id) {
      engineRef.current?.setCameraLookAt(
        new THREE.Vector3(0, 0, waveformPath.viewingDistanceMm * MM_TO_WORLD), new THREE.Vector3());
    } else if (startInViewerPath && activePath) positionCameraOnPath(0);
  }, [startInViewerPath, activePath?.id, waveformPath?.id, sheetW, sheetH, outerShoals, isLab, hasArtMask, isLaptopFrame, phaseField, matchedInk]);

  const routeKey=numberedRoute?MARK_ROUTE:activePath?.id??MARK_ROUTE;
  const timing=studio.timing[routeKey]??DEFAULT_TIMING;
  const toStudioPoint=(v:THREE.Vector3)=>({xMm:v.x/MM_TO_WORLD,yMm:v.y/MM_TO_WORLD,zMm:v.z/MM_TO_WORLD});
  const toWorld=(p:StudioMark["eye"])=>new THREE.Vector3(p.xMm*MM_TO_WORLD,p.yMm*MM_TO_WORLD,p.zMm*MM_TO_WORLD);
  const setStudioCamera=(mark:StudioMark)=>{
    const eng=engineRef.current;
    if(eng){eng.setCameraLookAt(toWorld(mark.eye),toWorld(mark.target),mark.fovDeg);eng.camera.lookAt(toWorld(mark.target));eng.camera.updateMatrixWorld();}
  };
  const cameraMark=():StudioMark|null=>{
    const eng=engineRef.current;
    if(!eng)return null;
    eng.flushCameraGesture();
    const eye=toStudioPoint(eng.camera.position);
    if(eye.zMm<=printSpec.plateGapMm+1){showStatus("Move in front of the closed mask before marking this view.","info");return null;}
    return {id:crypto.randomUUID(),eye,target:toStudioPoint(eng.controls.target),holdS:0,...(cameraPan?{fovDeg:eng.camera.fov}:{})};
  };
  const jumpMark=(mark:StudioMark)=>{
    setReplayDir(0);setCameraPan(false);setCurrentMark(mark.id);setStudioCamera(mark);
  };
  const homeMark=studio.marks.find(m=>m.id===HOME_MARK)??studioHome(Math.max(printSpec.plateGapMm+2,printSpec.calibrationDistanceMm||600));
  // Normalize older projects when the viewer first opens; never change a saved Home.
  useEffect(()=>{
    if(!studio.marks.some(m=>m.id===HOME_MARK)&&studio.marks.length<41){
      onStudioChange({...studio,marks:[homeMark,...studio.marks]});
    }
  },[studio.marks,homeMark.eye.zMm]);
  const markCurrent=()=>{
    if(studio.marks.length>=41)return;
    const m=cameraMark();if(!m)return;
    const existing=studio.marks.find(saved=>sameStudioView(m,saved));
    if(existing){jumpMark(existing);return;}
    setReplayDir(0);setNumberedRoute(true);setRouteT(0);setCurrentMark(m.id);
    onStudioChange({...studio,marks:[...studio.marks,m]});
  };
  const positionOnRoute=(t:number)=>{
    if(numberedRoute){const m=sampleStudioRoute(studio.marks,t,timing.durationS);if(m)setStudioCamera(m);}
    else positionCameraOnPath(t);
  };
  const totalSeconds=timing.durationS+(numberedRoute?studio.marks.reduce((t,m)=>t+m.holdS,0):0);
  const canPlay=numberedRoute?studio.marks.length>1:!!activePath;
  const drawingGuide=():string|undefined=>{
    const eng=engineRef.current;
    if(!eng||abCompareEnabled||lidAngle!==0)return;
    try{
      const {renderer,scene,camera}=eng;
      camera.updateMatrixWorld();
      // A close face-on pan crops the on-screen stage. Render a separate, off-center
      // frustum for the drawing guide so the whole physical sheet stays registered.
      if(Math.abs(camera.position.x-eng.controls.target.x)<1e-6&&Math.abs(camera.position.y-eng.controls.target.y)<1e-6){
        const distance=camera.position.z-printSpec.plateGapMm*MM_TO_WORLD;
        if(distance>camera.near){
          const guide=camera.clone();
          const scale=camera.near/distance, halfW=sheetW*MM_TO_WORLD/2, halfH=sheetH*MM_TO_WORLD/2;
          guide.projectionMatrix.makePerspective(
            (-halfW-camera.position.x)*scale,(halfW-camera.position.x)*scale,
            (halfH-camera.position.y)*scale,(-halfH-camera.position.y)*scale,
            camera.near,camera.far,camera.coordinateSystem);
          const out=document.createElement("canvas");out.width=640;out.height=Math.max(1,Math.round(640*sheetH/sheetW));
          const ctx=out.getContext("2d");if(!ctx)return;
          try{renderer.render(scene,guide);ctx.drawImage(renderer.domElement,0,0,out.width,out.height);}
          finally{eng.requestRender();}
          return out.toDataURL("image/jpeg",.75);
        }
      }
      const center=new THREE.Vector3(0,0,printSpec.plateGapMm*MM_TO_WORLD);
      const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(sheetW*MM_TO_WORLD/2);
      const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(sheetH*MM_TO_WORLD/2);
      const tl=center.clone().sub(right).add(up).project(camera),br=center.clone().add(right).sub(up).project(camera);
      const size=renderer.getDrawingBufferSize(new THREE.Vector2());
      const left=(tl.x+1)*size.x/2,top=(1-tl.y)*size.y/2,w=(br.x-tl.x)*size.x/2,h=(tl.y-br.y)*size.y/2;
      if(!Number.isFinite(left+top+w+h)||w<1||h<1)return;
      const out=document.createElement("canvas");out.width=640;out.height=Math.max(1,Math.round(640*sheetH/sheetW));
      const ctx=out.getContext("2d");if(!ctx)return;
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,left,top,w,h,0,0,out.width,out.height);
      return out.toDataURL("image/jpeg",.75);
    }catch{return;}
  };
  const openDraw=(editId?:string,fromHome=false)=>{
    if(abCompareEnabled||lidAngle!==0){
      showStatus("Close the lid and turn off A/B compare before drawing.","info");return;
    }
    setReplayDir(0);setStudioTab("paths");
    const ink=studio.ink.find(i=>i.id===editId);
    const existing=studio.marks.find(m=>m.id===ink?.markIds[0]);
    if(existing||fromHome){
      const m=existing??homeMark;
      jumpMark(m);setDrawing({mark:m,editId,background:drawingGuide()});return;
    }
    // Always capture the actual camera, not the last chip the viewer selected.
    const m=cameraMark();if(!m)return;
    const mark=studio.marks.find(p=>sameStudioView(p,m))??m;
    setDrawing({mark,editId,background:drawingGuide()});
  };
  useEffect(()=>{
    if(requestStudioDraw>handledDrawRequest.current){
      handledDrawRequest.current=requestStudioDraw;
      openDraw(undefined,true);
    }
  },[requestStudioDraw]);
  const applyDrawing=(value:ViewpointDrawing)=>{
    if(!drawing||!value.frames.length)return;
    const old=studio.ink.find(s=>s.id===drawing.editId);
    if(!old&&studio.ink.length>=16){showStatus("This project supports 16 drawing sequences.","info");return;}
    const origin=drawing.mark;
    const ordered=[...studio.marks];
    if(!ordered.some(m=>m.id===origin.id)){
      if(ordered.length>=41){showStatus("Delete an unused position to save a new one.","info");return;}
      ordered.push(origin);
    }
    const assigned=old?[...old.markIds.slice(0,value.frames.length)]:[origin.id];
    if(assigned.length<value.frames.length){
      const required=value.frames.length-assigned.length;
      if(ordered.length+required>41){showStatus("Delete unused positions before applying this many poses.","info");return;}
      const last=ordered.find(m=>m.id===assigned.at(-1))??origin;
      let from=0, close=Infinity;
      if(activePath)for(let i=0;i<=100;i++){
        const at=i/100,p=sampleViewerPathAtT(activePath,at);
        const d=Math.hypot(p.xMm-last.eye.xMm,-p.yMm-last.eye.yMm,p.viewingDistanceMm-last.eye.zMm);
        if(d<close){from=at;close=d;}
      }
      const base=activePath?sampleViewerPathAtT(activePath,from):null;
      const end=from>=.95?0:1;
      const step=Math.max(3,last.eye.zMm/Math.max(1,printSpec.plateGapMm));
      for(let i=1;i<=required;i++){
        const pt=activePath?sampleViewerPathAtT(activePath,from+(end-from)*i/required):null;
        const shift=pt&&base?{xMm:pt.xMm-base.xMm,yMm:base.yMm-pt.yMm,zMm:pt.viewingDistanceMm-base.viewingDistanceMm}:{xMm:i*step,yMm:0,zMm:0};
        if(Math.hypot(shift.xMm,shift.yMm,shift.zMm)<.1)shift.xMm=i*step;
        const eye={xMm:last.eye.xMm+shift.xMm,yMm:last.eye.yMm+shift.yMm,zMm:last.eye.zMm+shift.zMm};
        if(eye.zMm<=printSpec.plateGapMm+1){showStatus("Move your viewing route farther in front of the mask.","info");return;}
        const parallel=last.fovDeg!==undefined&&Math.abs(last.eye.xMm-last.target.xMm)<.001&&Math.abs(last.eye.yMm-last.target.yMm)<.001;
        const target=parallel?{...last.target,xMm:eye.xMm,yMm:eye.yMm}:last.target;
        const m={id:crypto.randomUUID(),eye,target,holdS:0,...(parallel?{fovDeg:last.fovDeg}:{})};
        ordered.push(m);assigned.push(m.id);
      }
    }
    const next={id:old?.id??crypto.randomUUID(),label:`${value.layer==="front"?"Front":"Rear"} drawing ${old?studio.ink.indexOf(old)+1:studio.ink.length+1}`,layer:value.layer,frames:value.frames,markIds:assigned,...((old?.hideAtHome||thresholdPiece&&origin.id!==HOME_MARK&&value.layer==="back")?{hideAtHome:true}:{})};
    onStudioChange({...studio,marks:ordered,ink:old?studio.ink.map(i=>i.id===old.id?next:i):[...studio.ink,next]});
    setCurrentMark(origin.id);setDrawing(null);setNumberedRoute(true);setLidAngle(0);setGridDisplay("physical");setBacklight(true);setReadUndertow(false);
    showStatus(`Projected ${value.frames.length} ${value.frames.length===1?"pose":"poses"}; check the numbered stops.`,"success");
  };
  useEffect(()=>{
    if(replayDir===0||!canPlay)return;
    setCameraPan(false);
    manualOrbitRef.current=false;
    let stepId=0,last=performance.now(),progress=routeT;
    const step=(now:number)=>{
      if(manualOrbitRef.current)return;
      progress+=replayDir*Math.min(.12,(now-last)/1000)*timing.speed/totalSeconds;
      last=now;
      const t=Math.max(0,Math.min(1,progress));
      setRouteT(t);positionOnRoute(t);
      if(progress<0||progress>1){setReplayDir(0);return;}
      stepId=requestAnimationFrame(step);
    };
    stepId=requestAnimationFrame(step);
    return()=>cancelAnimationFrame(stepId);
  },[replayDir,activePath,numberedRoute,studio.marks,timing.speed,totalSeconds,canPlay]);

  // Camera Presets (independent from grid pose!)
  const nudgeCamera = (yawDeg: number, pitchDeg: number) => {
    const eng = engineRef.current;
    if (!eng || controlMode !== "view") return;
    setReplayDir(0);setCameraPan(false);
    const target = eng.controls.target.clone();
    const orbit = new THREE.Spherical().setFromVector3(eng.camera.position.clone().sub(target));
    orbit.theta += THREE.MathUtils.degToRad(yawDeg);
    orbit.phi = THREE.MathUtils.clamp(orbit.phi + THREE.MathUtils.degToRad(pitchDeg), 0.05, Math.PI - 0.05);
    eng.setCameraLookAt(new THREE.Vector3().setFromSpherical(orbit).add(target), target);
  };

  const handleResetCamera = () => {
    setReplayDir(0);
    setShowCornerLabels(false);
    jumpMark(homeMark);
    setRouteT(0);
  };

  const handleViewerWalkPastView = () => {
    setReplayDir(0);setCameraPan(false);
    setShowCornerLabels(false);
    if (activePath) {
      setRouteT(0);
      positionCameraOnPath(0);
    } else {
      engineRef.current?.setCameraLookAt(new THREE.Vector3(0, 0, 60), new THREE.Vector3());
    }
  };

  const handleSideView = () => {
    setReplayDir(0);setCameraPan(false);
    setAbCompareEnabled(false);
    setShowCornerLabels(!isLaptopFrame);
    const sideDist = Math.max(sheetW, sheetH) * MM_TO_WORLD * 1.45;
    engineRef.current?.setCameraLookAt(
      isLaptopFrame ? new THREE.Vector3(sideDist, sideDist * .40, sideDist * .43 + gridPose3D.gapMm * MM_TO_WORLD)
        : new THREE.Vector3(sideDist, 2, (gridPose3D.gapMm * 0.5) * MM_TO_WORLD + 2.5),
      new THREE.Vector3(0, 0, (gridPose3D.gapMm * 0.5) * MM_TO_WORLD)
    );
  };

  // Independent Grid Pose updater with bottom-plate collision clamp
  const updateGridField = (patch: Partial<GridPose3D>) => {
    const candidate = { ...gridPose3D, ...patch };
    const { clampedPose, wasClamped } = computeGridCornerGapsMm(candidate, sheetW, sheetH);
    onUpdateGridPose3D(clampedPose);
    if (wasClamped) {
      showStatus("Top grid clamped at bottom plate (0.0 mm clearance) to prevent pass-through.", "info");
    }
  };

  const handleResetGrid = () => {
    const gapMm=squareFrame?printSpec.plateGapMm:DEFAULT_GRID_POSE_3D.gapMm;
    onUpdateGridPose3D({...DEFAULT_GRID_POSE_3D,gapMm});
    showStatus(`Reset top grid to centered parallel ${gapMm} mm gap (camera unchanged).`,"info");
  };

  const handleSavePoseToSlot = (slot: "A" | "B") => {
    const targetId = slot === "A" ? poseAId : poseBId;
    const label = `Pose ${slot} (${gridPose3D.gapMm.toFixed(1)}mm${
      Math.abs(gridPose3D.tiltXDeg) + Math.abs(gridPose3D.tiltYDeg) > 0.1 ? " tilted" : ""
    })`;
    const next = savedGridPoses.map((sp) =>
      sp.id === targetId ? { ...sp, name: label, pose: { ...gridPose3D } } : sp
    );
    onUpdateSavedGridPoses(next);
    showStatus(`Saved current grid pose to ${label}.`, "success");
  };

  const setHinge=(value:number)=>{
    if(!Number.isFinite(value))return;
    setReplayDir(0);setAbCompareEnabled(false);setGridDisplay("physical");
    setLidAngle(Math.min(105,Math.max(0,value)));
  };
  const startCameraPan=(center?:{x:number;y:number})=>{
    const eng=engineRef.current;if(!eng)return;
    eng.flushCameraGesture();
    manualOrbitRef.current=true;setReplayDir(0);setCurrentMark(null);
    setAbCompareEnabled(false);setShowCornerLabels(false);setEyeZoom(false);
    setControlMode("view");setCameraPan(true);eng.faceOn(center?.x,center?.y);
  };
  const faceSelectedZone=()=>{
    const polygon=liveId?pickGeometry[liveId]?.polygonMm:undefined;if(!polygon?.length)return;
    const x=polygon.map(p=>p.x),y=polygon.map(p=>p.y);
    startCameraPan({x:((Math.min(...x)+Math.max(...x))/2-sheetW/2)*MM_TO_WORLD,y:(sheetH/2-(Math.min(...y)+Math.max(...y))/2)*MM_TO_WORLD});
    setStudioTab(null);setZoneOpen(false);
  };
  const quickControl=appControl+" box-signal-control whitespace-nowrap";
  const quickTools=<div className="walk-studio__quick-controls" role="group" aria-label="Quick controls">
    <button type="button" data-signal="amber" aria-label="Studio lights" className={quickControl} aria-pressed={studioLightsOn} onClick={()=>setStudioLightsOn(v=>!v)}>Studio {studioLightsOn?"on":"off"}</button>
    <button type="button" data-signal="cyan" aria-label="Backlight" className={quickControl} aria-pressed={backlight} onClick={()=>setBacklight(v=>!v)}>Backlight {backlight?"on":"off"}</button>
    {isLaptopFrame&&!webglUnavailable&&<details onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();e.currentTarget.open=false;}}}>
      <summary data-signal="amber" className={quickControl+" flex cursor-pointer list-none items-center gap-1"}>Hinge {Math.round(lidAngle)}° <ChevronDown size={12} aria-hidden="true"/></summary>
      <div className="absolute left-0 top-full z-50 mt-1 grid w-[min(275px,calc(100vw-24px))] gap-2 rounded-md border border-[#414141] bg-[#0c0c0c] p-2 shadow-xl">
        <label className="flex items-center justify-between gap-1 text-xs">Top hinge <span><input type="number" aria-label="Hinge degrees" inputMode="numeric" min="0" max="105" className={appControl+" w-16"} value={lidAngle} onChange={e=>setHinge(e.currentTarget.valueAsNumber)}/> °</span></label>
        <input type="range" aria-label="Top hinge angle" min="0" max="105" value={lidAngle} className="h-8 w-full accent-cyan-400" onChange={e=>setHinge(e.currentTarget.valueAsNumber)}/>
        <div className="flex gap-1"><button type="button" className={appControl+" flex-1"} onClick={()=>setHinge(0)}>Close · 0°</button><button type="button" className={appControl+" flex-1"} onClick={()=>setHinge(85)}>Open · 85°</button></div>
      </div>
    </details>}
    <select aria-label="Front layer visibility" className={quickControl} value={gridDisplay} onChange={e=>{setGridDisplay(e.target.value as typeof gridDisplay);setReadUndertow(false);}}>
      <option value="physical">Grid: solid</option><option value="guide">Grid: guides</option><option value="off">Grid: off</option>
    </select>
    <button type="button" data-signal="cyan" className={quickControl} disabled={webglUnavailable} onClick={handleResetCamera}>Home</button>
    <button type="button" data-signal="cyan" className={quickControl+" inline-flex items-center gap-1"} aria-label="Pan camera" aria-pressed={cameraPan&&controlMode==="view"} title="Slide the camera while facing straight ahead" disabled={webglUnavailable}
      onClick={()=>{if(cameraPan&&controlMode==="view"){engineRef.current?.flushCameraGesture();setCameraPan(false);}else startCameraPan();}}><Move size={14} aria-hidden="true"/>Pan</button>
    <button type="button" data-signal="violet" aria-label="Mark this view" className={quickControl} disabled={webglUnavailable||studio.marks.length>=41} onClick={markCurrent}>Mark</button>
    <button type="button" data-signal="pink" aria-label="Draw at this view" className={quickControl} disabled={webglUnavailable} onClick={()=>openDraw()}>Draw</button>
  </div>;
  const appearance=<div className="grid gap-3">
    <StudioLayers mix={previewMix} setMix={updateMix} zones={zones} settings={zoneSettings} hidden={hiddenZoneIds} toggle={onToggleLayerVisibility} ink={studio.ink}/>
    {gridDisplay==="off"&&<p className="text-xs text-slate-400">Rear plate only. Scanimation artwork on this plate is sliced for printing, so it will look striped without the mask.</p>}
    {(isPhaseField||isLab||isPredatorPath||isUndertowPath||outerShoals||waveformDemo||registeredWing)&&<button className={appControl} aria-pressed={legacyTools} onClick={()=>{setDockCollapsed(true);setLegacyTools(x=>!x)}}>Project-specific tools</button>}
    <p className="text-xs text-slate-400">{cameraPan?"Drag to slide without turning · Pinch or scroll to move closer":"Drag to orbit · Pinch or scroll to zoom"}</p>
    {studioSaveLabel&&<p role="status" className="text-xs text-slate-400">{studioSaveLabel}</p>}
  </div>;
  const framePanel=<div className="grid gap-2.5">
    {isLaptopFrame&&<>
      <button type="button" className={appControl} disabled={!rearReady||isBuildingTextures} onClick={()=>{const c=rearPixels.current;if(c){setScreenArt(c.toDataURL("image/png"));setShowScreenArt(true);}}}>Laptop display</button>
      <details className="rounded-md border border-slate-800 p-2"><summary className="min-h-8 cursor-pointer pt-1 text-xs">Calibration</summary>
        <label className="flex items-center justify-between gap-1 text-xs">Closed gap (mm) <input type="number" min={minimumClosedGap} max="200" step=".01" inputMode="decimal" aria-label="Calibrated closed gap (mm)" className={appControl+" w-24"} value={gapInput} onChange={e=>setGapInput(e.target.value)}/></label>
        <button type="button" className={appControl+" mt-2"} disabled={!(Number(gapInput)>=minimumClosedGap&&Number(gapInput)<=200)} onClick={()=>{onCalibrateLaptopGap?.(Number(gapInput));setLidAngle(0);}}>Apply closed gap</button>
      </details>
    </>}
    <label className="flex items-center justify-between gap-1 text-xs">Preview gap (mm) <input type="number" aria-label="Preview gap (mm)" min="0" max="200" step=".1" inputMode="decimal" value={Number(gridPose3D.gapMm.toFixed(2))} className={appControl+" w-24"} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))updateGridField({gapMm:Math.min(200,Math.max(0,e.target.valueAsNumber))});}}/></label>
    <input aria-label="Preview gap slider" type="range" min="0" max={Math.max(60,gridPose3D.gapMm)} step=".1" value={gridPose3D.gapMm} className="w-full accent-cyan-400" onChange={e=>updateGridField({gapMm:+e.target.value})}/>
    <details className="rounded-md border border-slate-800 p-2"><summary className="min-h-8 cursor-pointer pt-1 text-xs">Tilt & position</summary><div className="grid gap-2">
      {([["shiftXMm","Horizontal shift","mm",60],["shiftYMm","Vertical shift","mm",60],["tiltXDeg","Tilt X","°",22],["tiltYDeg","Tilt Y","°",22],["twistZDeg","Twist","°",45]] as const).map(([id,title,unit,max])=>
        <div key={id} className="grid gap-1"><label className="flex items-center justify-between gap-1 text-xs">{title}<span><input type="number" aria-label={title} min={-max} max={max} step=".1" inputMode="decimal" value={Number(gridPose3D[id].toFixed(2))} className={appControl+" w-20"} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))updateGridField({[id]:Math.min(max,Math.max(-max,e.target.valueAsNumber))});}}/> {unit}</span></label>
        <input aria-label={title+" slider"} type="range" min={-max} max={max} step=".1" className="w-full accent-cyan-400" value={gridPose3D[id]} onChange={e=>updateGridField({[id]:+e.target.value})}/></div>)}
      {isLaptopFrame&&<label className="flex items-center justify-between gap-1 text-xs">Wall offset (mm) <input type="number" min="0" max="100" step="1" inputMode="decimal" value={wallOffset} className={appControl+" w-20"} onChange={e=>setWallOffset(wallStandOffMm(+e.target.value))}/></label>}
      <button type="button" className={appControl} onClick={handleResetGrid}>Reset grid pose</button>
    </div></details>
    <div className="grid grid-cols-2 gap-1"><button className={appControl} onClick={()=>handleSavePoseToSlot("A")}>Save as A</button><button className={appControl} onClick={()=>handleSavePoseToSlot("B")}>Save as B</button></div>
    <p className="text-xs text-slate-400">Printed projections align with the closed, parallel gap. Use a preview tilt to see how the image breaks apart.</p>
  </div>;
  const zonePanel=<div className="grid gap-2">
    <label className="grid gap-1 text-xs">Active zone
      <select aria-label="Active zone" value={liveId??""} className={appControl+" w-full"} onChange={e=>onSelectZone(e.target.value)}>
        {!liveId&&<option value="">No active zones</option>}
        {pickZones.map(z=><option key={z.id} value={z.id}>{zoneSettings[z.id]?.zoneName??z.id}</option>)}
      </select></label>
    {chosen&&<button className={appControl} disabled={webglUnavailable} type="button" onClick={faceSelectedZone}>Face selected zone</button>}
    {chosen&&<LiveZoneControls compact settings={chosen} sources={frameSources} onChange={onUpdateZone} onImportGif={()=>onImportZoneGif(chosen.zoneId)}/>}
    {studySource&&<button type="button" className={appControl} onClick={()=>{setReplayDir(0);if(chosen?.sourceId)setStudySourceId(chosen.sourceId);setStudyPose(0);}}>Preview source poses</button>}
    {chosen&&<button type="button" className={appControl} onClick={()=>onOpenSquareLayer?onOpenSquareLayer(chosen.zoneId):onOpenLayerBoundary()}>Open in Editor ↗</button>}
    <p className="text-xs text-slate-400">{onOpenSquareLayer?"Double-tap a zone to open its frame settings in Editor.":"Double-tap any zone to inspect it without leaving this view."}</p>
  </div>;
  const playback=<div className="flex min-w-0 items-center gap-2 text-xs">
    <button type="button" data-signal="pink" className={appControl+" box-signal-control shrink-0 min-w-10"} aria-label={replayDir?"Pause viewing path":"Play viewing path"} disabled={!canPlay}
      onClick={()=>{if(replayDir){setReplayDir(0);return;}setCameraPan(false);if(routeT>=1){setRouteT(0);positionOnRoute(0);}setCurrentMark(null);setReplayDir(1);}}>{replayDir?<Pause size={15}/>:<Play size={15}/>}</button>
    <select aria-label="Playback speed" data-signal="amber" className={appControl+" box-signal-control shrink-0"} value={timing.speed}
      onChange={e=>onStudioChange({...studio,timing:{...studio.timing,[routeKey]:{...timing,speed:+e.target.value}}})}>
      {[.25,.5,1,2,4].map((s,i)=><option key={s} value={s}>{["¼×","½×","1×","2×","4×"][i]}</option>)}
    </select>
    <input aria-label="Scrub viewing path" type="range" min="0" max="1" step=".001" value={routeT} disabled={!canPlay} className="min-w-12 flex-1 accent-cyan-400"
      onChange={e=>{const t=+e.target.value;setReplayDir(0);setCameraPan(false);setCurrentMark(null);setRouteT(t);positionOnRoute(t);}}/>
    <output className="shrink-0 tabular-nums text-slate-300" title="Playback duration at current speed">{(totalSeconds/timing.speed).toFixed(1)} s</output>
  </div>;
  const pathsPanel=<div className="grid gap-2.5">
    {thresholdPiece&&<section aria-label="Threshold chapters" className="grid gap-1.5">
      <span className="text-[11px] font-semibold text-cyan-200">OTB / THRESHOLD</span>
      <p className="text-xs text-slate-300">Move to reveal the artwork. At the marked stops, pause and look for the picture inside the slits.</p>
      <div className="flex flex-wrap gap-1">
        {["1 · Home","2 · Light","3 · Moth","4 · OTB","5 · Shell"].map((label,i)=>{
          const m=studio.marks.find(m=>m.id===(i===0?HOME_MARK:`threshold-${i+1}`));
          return m&&<button type="button" key={m.id} className={appControl} aria-pressed={currentMark===m.id} onClick={()=>jumpMark(m)}>{label}</button>;
        })}
      </div>
      <div className="flex flex-wrap gap-1">
        {studio.marks.filter(m=>m.id.startsWith("threshold-micro-")).map((m,i)=><button type="button" aria-label={`Micro bounce pose ${i+1}`} key={m.id} className={appControl} aria-pressed={currentMark===m.id} onClick={()=>jumpMark(m)}>{i===0?"Micro 1":i+1}</button>)}
      </div>
    </section>}
    <StudioPaths studio={studio} current={currentMark} route={routeKey} paths={viewerPaths} gap={gridPose3D.gapMm}
      onRoute={id=>{setReplayDir(0);setRouteT(0);setCurrentMark(null);setNumberedRoute(id===MARK_ROUTE);if(id!==MARK_ROUTE)onSelectActivePathId(id);else if(studio.marks[0])jumpMark(studio.marks[0]);}}
      onMark={markCurrent} onJump={jumpMark} onDraw={openDraw} onChange={onStudioChange} onEditRoute={onOpenNavigation}/>
    {projectionIssue&&<p className="text-xs text-amber-200">{projectionIssue}</p>}
    {!!projectionReports.length&&<details className="rounded-md border border-slate-800 p-2">
      <summary className="min-h-8 cursor-pointer pt-1 text-xs font-semibold">Reveal check</summary>
      <p className="mb-2 text-xs text-slate-400">Measured at your closed gap. Open slits naturally show only part of each rear pose.</p>
      {studio.ink.map(layer=>{const reports=projectionReports.filter(r=>r.layerId===layer.id);if(!reports.length)return null;
        return <div key={layer.id} className="mb-2 text-xs text-slate-200"><p>{layer.label}: {reports.map(r=>`${Math.round(r.coverage*100)}%`).join(" · ")} reaches the assigned surface{reports.some(r=>r.conflictPixels>0)?" · overlapping poses":""}.</p>
        {reports.map((r,i)=>{const worst=r.leakage?.slice().sort((a,b)=>b.fraction-a.fraction)[0];return worst&&worst.fraction>.08?<p key={i} className="text-amber-200">Pose {i+1}: approx. {Math.round(worst.fraction*100)}% also visible at nearby stop {worst.position}.</p>:null;})}</div>;})}
    </details>}
  </div>;
  const cameraPanel=<details className="rounded-md border border-[#333] bg-[#0c0c0c] text-slate-100">
    <summary aria-label="Camera" className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 px-2.5 py-1 text-xs text-cyan-200"><Camera size={15}/><span>Camera</span></summary>
    <div className="absolute right-0 top-full z-50 mt-1 grid w-36 gap-1 rounded-md border border-[#333] bg-[#0c0c0c] p-1.5 shadow-xl">
      {([["Home · face on",handleResetCamera],["Walk-past",handleViewerWalkPastView],["Side view",handleSideView],["A/B compare",()=>{setCameraPan(false);setAbCompareEnabled(v=>!v);}]] as const).map(([label,fn])=><button type="button" key={label} className={appControl} aria-pressed={label==="A/B compare"?abCompareEnabled:undefined} onClick={e=>{fn();e.currentTarget.closest("details")?.removeAttribute("open");}}>{label}</button>)}
    </div>
  </details>;

  return (
    <div className="flex-1 flex flex-col relative overflow-hidden bg-[#0b0f17] select-none min-h-0">
      <WalkaroundStudio selectedTab={studioTab} onTabChange={tab=>{setStudioTab(tab);setZoneOpen(tab==="zone");setControlMode("view");setViewMenu(null);}} view={appearance} frame={framePanel} zone={zonePanel} paths={pathsPanel} transport={playback} quick={quickTools} camera={cameraPanel}>
      <div className="absolute inset-0 flex min-h-0 flex-col overflow-hidden">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        onPointerDownCapture={e=>{
          if(viewMenu)setViewMenu(null);
          if(tapStart.current&&tapStart.current.id!==e.pointerId){tapStart.current=null;return;}
          if(controlMode==="view"&&e.button===0)tapStart.current={id:e.pointerId,x:e.clientX,y:e.clientY};
        }}
        onPointerMoveCapture={e=>{const t=tapStart.current;if(t&&t.id===e.pointerId&&Math.hypot(e.clientX-t.x,e.clientY-t.y)>7){tapStart.current=null;setCurrentMark(null);if(isPhaseField)setPhasePeek(-1);}}}
        onPointerUpCapture={e=>{const t=tapStart.current;tapStart.current=null;
          if(t&&t.id===e.pointerId&&Math.hypot(e.clientX-t.x,e.clientY-t.y)<7)pickAt(e.clientX,e.clientY);
        }}
        onPointerCancelCapture={()=>{tapStart.current=null;}}
        className={`flex-1 w-full h-full relative touch-none ${
          controlMode === "adjust" || cameraPan ? "cursor-grab active:cursor-grabbing" : "cursor-move"
        }`}
      />

      {cameraPan&&controlMode==="view"&&!webglUnavailable&&<div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-[#00f0ff] drop-shadow-[0_0_2px_black]"><span className="absolute left-0 top-1/2 h-px w-full bg-current"/><span className="absolute left-1/2 top-0 h-full w-px bg-current"/></div>}
      {webglUnavailable&&<section className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-6 pt-28 ${studioLightsOn?"bg-[#343434]":"bg-[#08090b]"}`} aria-label="Flat artwork preview">
        <canvas ref={fallbackCanvas} aria-label="Artwork viewed straight on" className="max-h-[75%] max-w-[92%] border-[6px] border-[#24262b] bg-black object-contain shadow-xl"/>
        <p role="status" className="rounded bg-black px-2 py-1 text-center text-xs text-slate-200">Flat preview · 3D rendering isn’t available on this device.</p>
      </section>}

      {studySource && studyPose !== null && (() => {
        const count = hasHardEdgeStudy ? 3 : studySource.frames.length;
        const at = Math.min(count - 1, studyPose);
        return (
          <section className="absolute inset-0 z-40 overflow-auto bg-[#090b10] p-3 md:p-4 flex flex-col items-center justify-center gap-3"
            role="region" aria-label="Unmasked source poses">
            <div className="w-full max-w-[860px] flex items-center justify-between gap-2">
              <div><div className="text-white text-base font-bold">{hasHardEdgeStudy ? "Wing poses" : "Source frames"}</div>
                <div className="text-stone-400 text-xs">Original artwork, no slits</div></div>
              <button autoFocus className="p-2 rounded border border-stone-600 text-white text-xs" onClick={() => setStudyPose(null)}>Back to 3D</button>
            </div>
            {!hasHardEdgeStudy && usableSources.length > 1 && (
              <label className="w-full max-w-[860px] text-xs text-stone-300">Frame source
                <select value={studySource.id} onChange={(e) => { setStudySourceId(e.target.value); setStudyPose(0); }}
                  className="ml-2 rounded bg-[#171a21] border border-stone-600 p-1">
                  {usableSources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
                </select>
              </label>
            )}
            {hasHardEdgeStudy ? (
              <div className="w-full max-w-[860px] grid grid-cols-2 bg-black gap-0" aria-label="Stitched butterfly pose">
                {studyWings.map((id) => <img key={id} className="w-full block" alt={frameSources[id].name} src={frameSources[id].frames[at + 2]} draggable={false} />)}
              </div>
            ) : (
              <img src={studySource.frames[at]} alt={`${studySource.name}, source frame ${at + 1}`}
                className="max-w-full max-h-[62%] object-contain rounded bg-black" draggable={false} />
            )}
            <div className="w-full max-w-[860px] flex items-center gap-3 text-xs text-white">
              <button aria-label="Previous frame" className="h-9 w-9 shrink-0 rounded border border-stone-600 disabled:opacity-30"
                onClick={() => setStudyPose(at - 1)} disabled={at === 0}>←</button>
              <input aria-label="Source frame" className="min-w-0 flex-1 accent-cyan-400" type="range" min={0} max={count - 1}
                step={1} value={at} disabled={count < 2} onChange={(e) => setStudyPose(e.currentTarget.valueAsNumber)} />
              <span className="shrink-0 tabular-nums">{hasHardEdgeStudy ? ["Folded", "Halfway", "Open"][at] : `${at + 1} / ${count}`}</span>
              <button aria-label="Next frame" className="h-9 w-9 shrink-0 rounded border border-stone-600 disabled:opacity-30"
                onClick={() => setStudyPose(at + 1)} disabled={at === count - 1}>→</button>
            </div>
            {hasHardEdgeStudy && <div className="flex gap-2">
              {["Folded", "Halfway", "Open"].map((label, index) => <button key={label} aria-pressed={at === index}
                className="rounded border border-stone-600 px-2 py-1 text-xs text-white aria-pressed:bg-stone-700"
                onClick={() => setStudyPose(index)}>{label}</button>)}
            </div>}
          </section>
        );
      })()}

      {/* A/B Split-Screen Divider & Headers */}
      {abCompareEnabled && (
        <>
          <div className="pointer-events-none hidden min-[721px]:block absolute inset-y-0 left-1/2 w-[2px] bg-[#00f0ff] z-10" />
          <div className="pointer-events-none hidden min-[721px]:block absolute top-14 left-4 z-10 px-2.5 py-1 rounded bg-[#0c0c0c] border border-[#00f0ff]/60 text-[10px] font-mono text-[#00f0ff] font-bold">
            A · {savedGridPoses.find((p) => p.id === poseAId)?.name || "Pose A"} ({poseA.gapMm.toFixed(1)}mm)
          </div>
          <div className="pointer-events-none hidden min-[721px]:block absolute top-14 right-4 z-10 px-2.5 py-1 rounded bg-[#0c0c0c] border border-[#ff007f]/60 text-[10px] font-mono text-[#ff007f] font-bold">
            B · {savedGridPoses.find((p) => p.id === poseBId)?.name || "Pose B"} ({poseB.gapMm.toFixed(1)}mm)
          </div>
        </>
      )}

      {/* Projected Corner Gap Labels (Side View / Measurement Overlay) */}
      {showCornerLabels && !abCompareEnabled && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {cornerLabels
            .filter((c) => c.visible)
            .map((c) => (
              <div
                key={c.id}
                className="absolute px-1.5 py-0.5 rounded bg-[#0a0e16] border border-[#ff007f] text-[9.5px] font-mono font-bold text-white shadow"
                style={{
                  left: `${Math.round(c.x)}px`,
                  top: `${Math.round(c.y)}px`,
                  transform: "translate(-50%, -120%)",
                }}
              >
                <span className="text-[#ff007f] mr-1">{c.id}</span>
                <span>{c.gapMm.toFixed(1)}mm</span>
              </div>
            ))}
        </div>
      )}

      {legacyTools&&!squareFrame&&<div className="pointer-events-none absolute inset-x-2 top-2 z-40 flex justify-center sm:justify-start" onKeyDown={e=>{if(e.key==="Escape")setViewMenu(null);}}>
        <nav aria-label="3D view tools" className="pointer-events-auto relative inline-flex max-w-full items-center gap-0.5 rounded-lg border border-slate-700 bg-[#10151d] p-0.5 text-[11px] font-medium text-slate-100 shadow-md">
          <button type="button" aria-label="View" aria-pressed={controlMode==="view"} title="Drag to orbit, pinch to zoom."
            onClick={()=>{setControlMode("view");setViewMenu(null);}} className={`min-h-10 rounded px-2 sm:px-3 ${controlMode==="view"?"bg-cyan-300 text-slate-950":"hover:bg-slate-800"}`}>View</button>
          <button type="button" aria-label="Adjust grid" aria-pressed={controlMode==="adjust"} title="Move the top plate in the preview."
            onClick={()=>{setReplayDir(0);setControlMode(controlMode==="adjust"?"view":"adjust");setZoneOpen(false);setCalibrationOpen(false);setViewMenu(null);}}
            className={`min-h-10 rounded px-2 sm:px-3 ${controlMode==="adjust"?"bg-fuchsia-500 text-white":"hover:bg-slate-800"}`}>Grid</button>
          <button type="button" aria-expanded={zoneOpen} onClick={()=>{setViewMenu(null);if(zoneOpen)setZoneOpen(false);else showZoneEditor();}}
            className={`min-h-10 rounded px-2 sm:px-3 ${zoneOpen?"bg-cyan-300 text-slate-950":"hover:bg-slate-800"}`}>Zones</button>
          <span className="mx-0.5 h-5 w-px bg-slate-700" aria-hidden="true"/>
          <button type="button" aria-expanded={viewMenu==="display"} onClick={()=>{setPathsOpen(false);setViewMenu(viewMenu==="display"?null:"display");}}
            className="min-h-10 rounded px-2 aria-expanded:bg-slate-700 hover:bg-slate-800 sm:px-3">Display</button>
          <button type="button" aria-expanded={pathsOpen} onClick={()=>{setViewMenu(null);setZoneOpen(false);setPathsOpen(!pathsOpen);}} className="min-h-10 rounded px-2 aria-expanded:bg-slate-700 hover:bg-slate-800 sm:px-3">Paths</button>
          <button type="button" aria-expanded={viewMenu==="camera"} onClick={()=>{setPathsOpen(false);setViewMenu(viewMenu==="camera"?null:"camera");}}
            className="min-h-10 rounded px-2 aria-expanded:bg-slate-700 hover:bg-slate-800 sm:px-3">Camera</button>
          {viewMenu==="display"&&<section aria-label="Display options" className="absolute left-0 right-0 top-[calc(100%+5px)] grid gap-1.5 rounded-lg border border-slate-600 bg-[#10151d] p-2 shadow-xl">
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Top grid visibility">
              {([['physical','Solid'],['guide','Guide'],['off','Off']] as const).map(([mode,label])=>
                <button key={mode} type="button" aria-pressed={gridDisplay===mode} onClick={()=>{setGridDisplay(mode);if(mode==="physical")setReadUndertow(false);}}
                  className="min-h-9 rounded border border-slate-700 aria-pressed:border-cyan-400 aria-pressed:text-cyan-200">{label}</button>)}
            </div>
            {studySource&&<button type="button" onClick={()=>{setReplayDir(0);setStudyPose(0);setViewMenu(null);}}
              className="min-h-9 rounded border border-slate-700">{hasHardEdgeStudy?"Wing poses":"Source frames"}</button>}
            <div className="grid grid-cols-2 gap-1">
              <button type="button" aria-label="Studio lights" aria-pressed={studioLightsOn} onClick={()=>{if(studioLightsOn)setBacklight(true);setStudioLightsOn(!studioLightsOn);}}
                className="min-h-9 rounded border border-slate-700 aria-pressed:text-amber-200">Studio {studioLightsOn?"on":"off"}</button>
              <button type="button" aria-pressed={backlight} onClick={()=>setBacklight(!backlight)}
                className="min-h-9 rounded border border-slate-700 aria-pressed:text-cyan-200">Backlight</button>
            </div>
          </section>}
          {viewMenu==="camera"&&<section aria-label="Camera options" className="absolute left-0 right-0 top-[calc(100%+5px)] grid grid-cols-2 gap-1.5 rounded-lg border border-slate-600 bg-[#10151d] p-2 shadow-xl">
            <button type="button" onClick={()=>{handleViewerWalkPastView();setViewMenu(null);}} className="min-h-9 rounded border border-slate-700">Walk-past</button>
            <button type="button" onClick={()=>{handleSideView();setViewMenu(null);}} className="min-h-9 rounded border border-slate-700">Side view</button>
            <button type="button" aria-pressed={abCompareEnabled} onClick={()=>{setAbCompareEnabled(!abCompareEnabled);setViewMenu(null);}} className="min-h-9 rounded border border-slate-700">A/B compare</button>
            <button type="button" onClick={()=>{handleResetCamera();setViewMenu(null);}} className="min-h-9 rounded border border-slate-700">Reset camera</button>
            <button type="button" onClick={()=>{handleResetGrid();setViewMenu(null);}} className="col-span-2 min-h-9 rounded border border-slate-700 text-fuchsia-200">Reset grid pose</button>
          </section>}
        </nav>
      </div>}
      {abCompareEnabled&&<div aria-label="Compare grid poses" className="pointer-events-auto absolute right-3 top-24 z-20 grid gap-1 rounded border border-slate-600 bg-[#10151d] p-2 text-xs">
        <div className="grid grid-cols-2 gap-1 min-[721px]:hidden">{(["A","B"] as const).map(slot=><button key={slot} aria-pressed={compareSide===slot} className={appControl} onClick={()=>setCompareSide(slot)}>{slot}</button>)}</div>
        {([["A",poseAId,setPoseAId],["B",poseBId,setPoseBId]] as const).map(([label,id,set])=><label key={label} className="flex items-center gap-1">{label}<select aria-label={`Comparison pose ${label}`} className={appControl+" max-w-32"} value={id} onChange={e=>set(e.target.value)}>{savedGridPoses.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>)}
      </div>}

      {isBuildingTextures && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded bg-[#0c0c0c] border border-[#00f0ff]/50 text-[#00f0ff] text-[10px] font-mono font-bold">
          UPDATING 3D OPTICAL PLATES...
        </div>
      )}

      {isLaptopFrame && showScreenArt && screenArt && <section aria-label="Calibrated laptop rear artwork"
        className="fixed inset-0 z-[100] grid place-items-center overflow-auto bg-black text-white">
        <div className="absolute top-0 left-0 z-10 flex w-full flex-wrap items-center justify-center gap-2 bg-[#10141b] p-2 text-sm">
          <button type="button" className="min-h-8 rounded border border-stone-600 px-2" onClick={()=>setShowScreenArt(false)}>Back to preview</button>
          <button type="button" className="min-h-8 rounded border border-stone-600 px-2" onClick={e=>{
            const panel=e.currentTarget.closest("section"); if(document.fullscreenElement){void document.exitFullscreen().catch(()=>{});}
            else if(panel?.requestFullscreen){void panel.requestFullscreen().catch(()=>{});}
          }}>Full screen</button>
          <label>50 mm line size <input aria-label="50 mm line size" type="range" min="75" max="350" value={rulerPixels}
            onChange={e=>setRulerPixels(Number(e.target.value))}/></label>
          <div style={{width:rulerPixels}} className="h-3 border-x-2 border-b-2 border-white" aria-hidden="true"/>
          <p className="basis-full text-center text-xs text-stone-300">Adjust until the white line measures 50 mm on your real ruler. Do not use Fit to Screen.</p>
        </div>
        <img src={screenArt} alt="Interlaced three-fish image for the laptop screen, without the slit mask"
          style={{width:sheetW*rulerPixels/50,height:sheetH*rulerPixels/50,maxWidth:"none"}}/>
      </section>}

      {controlMode==="adjust"&&<div className="pointer-events-none absolute right-2 top-[47%] z-30 -translate-y-1/3 sm:right-3">
        <GridPoseRail pose={gridPose3D} onPatch={updateGridField} onDragAxis={setAdjustDragAxis} savePose={handleSavePoseToSlot} corners={cornerInfo.corners}/>
      </div>}
      {/* Collapsible Unified Bottom Control Dock (Zero Viewport Occlusion!) */}
      <div className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(960px,96vw)] flex-col items-center pointer-events-none ${legacyTools?"flex":"hidden"}`}>
        {isLaptopFrame && calibrationOpen && <section aria-label="Laptop frame fit" className="pointer-events-auto mb-1 w-full max-w-xl rounded border border-cyan-900 bg-[#11151d] p-2 text-xs text-stone-100">
          <p className="mb-1">{lidAngle > 0 ? "Lid open: these are the real interleaved strips on the rear image." : "Wall offset 0 = flush. Screen gap is the separate distance from the display to the slit mask."}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1">Screen gap (mm)
              <input type="number" min="5" max="45" step=".1" value={gapInput}
                onChange={e=>setGapInput(e.target.value)} className="min-h-8 w-16 rounded border border-stone-600 bg-black px-1"/>
            </label>
            <button type="button" className="min-h-8 rounded border border-cyan-700 px-2"
              disabled={Number(gapInput)<5 || Number(gapInput)>45 || !Number.isFinite(Number(gapInput))}
              onClick={()=>{onCalibrateLaptopGap?.(Number(gapInput)); setLidAngle(0); setReplayDir(0); setRouteT(initialPathT); positionCameraOnPath(initialPathT);setCalibrationOpen(false);}}>Calibrate gap</button>
            <button type="button" disabled={!rearReady || isBuildingTextures} className="min-h-8 rounded border border-cyan-700 px-2 disabled:opacity-40"
              onClick={()=>{const c=rearPixels.current;if(c){setScreenArt(c.toDataURL("image/png"));setShowScreenArt(true);setCalibrationOpen(false);}}}>Laptop display</button>
            <button type="button" aria-expanded={lidAngle > 0} className="min-h-8 rounded border border-amber-600 px-2"
              onClick={()=>{setReplayDir(0);setAbCompareEnabled(false);setGridDisplay("physical");setLidAngle(lidAngle>0?0:85);}}>
              {lidAngle > 0 ? "Close lid" : "Open lid"}</button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="flex grow items-center gap-2">Wall offset
              <input type="range" min="0" max="100" step="1" aria-label="Wall offset slider" className="min-w-16 flex-1 accent-cyan-400" value={wallOffset} onChange={e=>setWallOffset(wallStandOffMm(Number(e.currentTarget.value)))}/>
            </label>
            <input type="number" inputMode="decimal" min="0" max="100" step="1" aria-label="Wall offset (mm)" className="min-h-8 w-16 rounded border border-stone-600 bg-black px-1" value={wallOffset}
              onChange={e=>setWallOffset(wallStandOffMm(Number(e.currentTarget.value)))}/>
            <span>mm</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <label className="flex grow items-center gap-2">Top hinge
              <input type="range" aria-label="Top hinge angle" min="0" max="105" value={lidAngle}
                onChange={e=>{setReplayDir(0);setAbCompareEnabled(false);setGridDisplay("physical");setLidAngle(Number(e.target.value));}} className="w-full"/></label>
            <output aria-label="Lid angle">{lidAngle}°</output>
          </div>
        </section>}
        {storyOpen&&(isPredatorPath||isUndertowPath)&&<section className="pointer-events-auto mb-1 w-full max-w-xl rounded border border-slate-600 bg-[#11151d] p-2 text-xs text-stone-100" aria-label="Story controls"><div className="flex flex-wrap items-center gap-2">
            {isPredatorPath && ([["Center",initialPathT],["Right edge",1]] as const).map(([label,t])=>(
              <button key={label} type="button" className="min-h-8 rounded border border-stone-600 px-2"
                onClick={()=>{setLidAngle(0);setReplayDir(0);setAbCompareEnabled(false);setGridDisplay("physical");setRouteT(t);positionCameraOnPath(t);}}>{label}</button>
            ))}
          {isUndertowPath && <div aria-label="Calibrated count stops" className="mt-2 flex flex-wrap items-center gap-1">
            <button type="button" aria-pressed={showTopArt} className="rounded border border-amber-600 px-2 py-1.5 mr-1"
              onClick={()=>setShowTopArt(!showTopArt)}>{showTopArt ? "Painted top" : "Black top"}</button>
            <button type="button" aria-pressed={readUndertow} className="rounded border border-cyan-700 px-2 py-1.5 mr-1"
              onClick={()=>{setLidAngle(0);setAbCompareEnabled(false);setGridDisplay("physical");setReadUndertow(!readUndertow);}}>{readUndertow?"Story view · digital":"Read story"}</button>
            {Array.from({length:9},(_,i)=>{
              const t=i/8;
              return <button key={i} type="button" aria-label={`Stop ${i+1}`} aria-pressed={Math.abs(routeT-t)<.024}
                className={`min-h-8 min-w-8 rounded border px-1 ${Math.abs(routeT-t)<.024 ? "border-cyan-400 bg-cyan-950" : "border-stone-600"}`}
                onClick={()=>{setLidAngle(0);setReplayDir(0);setAbCompareEnabled(false);setGridDisplay("physical");setRouteT(t);positionCameraOnPath(t);}}>{i+1}</button>;
            })}
          </div>}
          </div></section>}
        {(isLaptopFrame||isPredatorPath||isUndertowPath)&&<div className="pointer-events-auto mb-1 flex items-center gap-1.5">
          {!squareFrame&&isLaptopFrame&&<button type="button" aria-expanded={calibrationOpen} onClick={()=>{setCalibrationOpen(!calibrationOpen);setStoryOpen(false);}} className="min-h-9 rounded border border-slate-600 bg-[#10151d] px-3 text-xs font-semibold text-white">Calibration</button>}
          {(isPredatorPath||isUndertowPath)&&<button type="button" aria-expanded={storyOpen} onClick={()=>{setStoryOpen(!storyOpen);setCalibrationOpen(false);}} className="min-h-9 rounded border border-slate-600 bg-[#10151d] px-3 text-xs font-semibold text-white">Story</button>}
        </div>}
        {isPhaseField&&<div className="pointer-events-auto mb-1 flex flex-col items-center gap-1.5 text-xs">
          {phaseHunt&&<section aria-label="Calibrated peeks" className="rounded-lg border border-slate-600 bg-[#11151d] p-1.5 text-stone-100">
            <div className="flex flex-wrap justify-center gap-1" role="group" aria-label="Test positions">
              {peekStops.map((v,i)=><button key={v.name} type="button" aria-pressed={phasePeek===i} className="min-h-8 rounded border border-slate-700 px-1.5 aria-pressed:border-cyan-300 aria-pressed:text-cyan-200"
                onClick={()=>{setPhasePeek(i);setReplayDir(0);setGridDisplay("physical");setBacklight(true);setAbCompareEnabled(false);setLidAngle(0);
                  jumpPeek(v);
                }}>{v.name}</button>)}
            </div>
            {phaseField==="bone-eclipse"&&<button type="button" aria-pressed={eyeZoom} className="mt-1 min-h-8 w-full rounded border border-slate-700 px-2 text-xs"
              onClick={()=>{const zoom=!eyeZoom;setEyeZoom(zoom);setReplayDir(0);jumpPeek(peekStops[phasePeek]??peekStops[0],zoom);}}>{eyeZoom?"Whole fish":"Eye close-up"}</button>}
            {phaseField==="bone-current"&&<button type="button" aria-pressed={!showTopArt} className="mt-1 min-h-8 w-full rounded border border-slate-700 px-2 text-xs"
              onClick={()=>setShowTopArt(!showTopArt)}>{showTopArt?"Dark mask · preview only":"Restore the painted bones"}</button>}
          </section>}
          <button type="button" aria-expanded={phaseHunt} onClick={()=>setPhaseHunt(v=>!v)}
            className="min-h-8 rounded border border-slate-600 bg-[#10151d] px-3 font-semibold text-stone-100">Peek positions</button>
        </div>}
                {hasArtMask && !isUndertowPath && !isPhaseField && (
          <section className="pointer-events-auto mb-1 w-full max-w-lg rounded border border-amber-900 bg-[#11151d] px-2 py-1.5 text-xs text-stone-100" aria-label="Painted mask guide">
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-pressed={showTopArt} className="min-h-8 rounded border border-amber-600 px-2" onClick={()=>{
                if (!registeredWing) return setShowTopArt(!showTopArt);
                if (!showTopArt) { setShowTopArt(true); setFullWingPaint(false); }
                else if (!fullWingPaint) setFullWingPaint(true);
                else setShowTopArt(false);
              }}>{showTopArt ? (registeredWing && !fullWingPaint ? "Front: dark blue" : "Painted top") : "Black top"}</button>
              {([["←",-65,0],["↑",0,71.5],["Center",0,0],["↗",30,30],["↖",-26,26],["↓",0,-71.5],["→",65,0]] as const)
                .map(([label,x,y])=><button key={label} type="button" aria-label={`Eye ${label}`}
                  className="min-h-8 min-w-8 rounded border border-stone-700 px-1.5"
                  onClick={()=>{setReplayDir(0);engineRef.current?.setCameraLookAt(new THREE.Vector3(x*MM_TO_WORLD,y*MM_TO_WORLD,LAB_DIST*MM_TO_WORLD),new THREE.Vector3());}}>{label}</button>)}
            </div>
            {registeredWing ? <div className="mt-1 flex flex-wrap items-center gap-2">
              <button type="button" className="min-h-8 rounded border border-cyan-700 px-2" onClick={() => {
                setReplayDir(0); setAbCompareEnabled(false); setRouteT(.5);
                onUpdateGridPose3D({...DEFAULT_GRID_POSE_3D, gapMm: REGISTERED_WING_GAP});
                setGridDisplay("physical"); setShowTopArt(true); setFullWingPaint(false); setBacklight(true); setStudioLightsOn(true);
                engineRef.current?.setCameraLookAt(new THREE.Vector3(0, 0, REGISTERED_WING_DISTANCE * MM_TO_WORLD), new THREE.Vector3());
              }}>Match straight on</button>
              <button type="button" className="min-h-8 rounded border border-cyan-700 px-2" onClick={() => {
                setReplayDir(0);
                engineRef.current?.setCameraLookAt(
                  new THREE.Vector3(65 * MM_TO_WORLD, 0, REGISTERED_WING_DISTANCE * MM_TO_WORLD), new THREE.Vector3());
              }}>Wings touch</button>
              <p className="text-[11px] text-stone-300">Sweep sideways or use the arrows to see the wing fold. Tap the front color to compare finishes.</p>
            </div> : <p className="mt-1 text-[11px] text-stone-300">Blue: step sideways for a wingbeat. Amber: lift or lower your head for the bloom. Silver: try each diagonal for hidden counts.</p>}
          </section>
        )}
        {isLab && onLabBottom && (
          <section className="pointer-events-auto mb-1 w-full max-w-xl rounded border border-cyan-950 bg-[#11151d] px-2 py-1.5 text-xs text-stone-100" aria-label="Direction Lab bottom artwork">
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="flex grow items-center gap-1">Bottom only
                <select className="min-h-8 grow rounded bg-[#242c36] px-2" value={labBottom}
                  onChange={(event)=>{setReplayDir(0); onLabBottom(Number(event.target.value));}}>
                  {LAB_VARIANTS.map((label,i)=><option key={label} value={i}>{i+1}. {label}</option>)}
                </select>
              </label>
              {([["←",-48,0],["↑",0,48],["Center",0,0],["↗",48,48],["↓",0,-48],["→",48,0]] as const)
                .map(([label,x,y])=><button key={label} type="button"
                  aria-label={`Eye ${label}`} className="min-h-8 min-w-8 rounded border border-stone-700 px-1.5"
                  onClick={()=>{setReplayDir(0);engineRef.current?.setCameraLookAt(new THREE.Vector3(x*MM_TO_WORLD,y*MM_TO_WORLD,LAB_DIST*MM_TO_WORLD),new THREE.Vector3());}}>{label}</button>)}
            </div>
            <p className="mt-1 text-[11px] leading-tight text-stone-300">{LAB_HINTS[labBottom]}</p>
          </section>
        )}
        {outerShoals && (
          <div className="pointer-events-auto mb-1 flex flex-wrap justify-center gap-1 rounded border border-amber-700/50 bg-[#121019] p-1 text-[10px] font-mono text-amber-100">
            {([["Past left", -463], ["Left shoal", -426], ["Middle", -43], ["Right shoal", 353], ["Past right", 392]] as const).map(([label, x]) =>
              <button key={label} type="button" className="rounded border border-stone-600 px-2 min-h-8"
                onClick={() => { setReplayDir(0); setAbCompareEnabled(false); setRouteT(shoalT(x)); positionCameraOnPath(shoalT(x)); }}>{label}</button>
            )}
            <button type="button" className="rounded border border-amber-700 px-2 min-h-8"
              onClick={() => { setAbCompareEnabled(false); setGridDisplay("physical"); onUpdateGridPose3D({...DEFAULT_GRID_POSE_3D, gapMm: SHOAL_GAP}); }}>Calibrated grid</button>
          </div>
        )}
        {waveformPath && referenceTilt && (
          <div className="pointer-events-auto mb-1 flex flex-wrap justify-center gap-1 rounded border border-amber-700/50 bg-[#121019] p-1 text-[10px] font-mono text-amber-100">
            <button type="button" className="rounded border border-amber-700 bg-amber-950 px-2 min-h-8"
              onClick={() => {
                setReplayDir(0); setControlMode("view"); setGridDisplay("physical");
                setAbCompareEnabled(false); setBacklight(true); setStudioLightsOn(false);
                onUpdateGridPose3D(referenceTilt);
                onSelectActivePathId(waveformPath.id);
                setRouteT(WAVEFORM_KEYS[1]);
                const point = sampleViewerPathAtT(waveformPath, WAVEFORM_KEYS[1]);
                requestAnimationFrame(() => engineRef.current?.setCameraLookAt(
                  new THREE.Vector3(point.xMm * MM_TO_WORLD, -point.yMm * MM_TO_WORLD, point.viewingDistanceMm * MM_TO_WORLD),
                  new THREE.Vector3()
                ));
              }}>Find amber fish</button>
            <button type="button" className="rounded border border-stone-600 px-2 min-h-8"
              onClick={() => {
                setReplayDir(0); setAbCompareEnabled(false); setGridDisplay("physical");
                onUpdateGridPose3D(DEFAULT_GRID_POSE_3D);
                engineRef.current?.setCameraLookAt(new THREE.Vector3(0, 0, waveformPath.viewingDistanceMm * MM_TO_WORLD), new THREE.Vector3());
              }}>Front / flat</button>
            <button type="button" aria-pressed={revealInk} className="rounded border border-stone-600 px-2 min-h-8"
              onClick={() => setRevealInk(!revealInk)}>Amber ink {revealInk ? "on" : "off"}</button>
          </div>
        )}

        <div className="flex max-w-full items-end justify-center gap-1">
      {!squareFrame && controlMode === "view" && !dockCollapsed && (
        <div role="group" aria-label="Camera rotation" className="pointer-events-auto flex rounded-t border border-[#262626] bg-[#0c0c0c]">
          {([
            ["←", "Rotate camera left", -12, 0],
            ["→", "Rotate camera right", 12, 0],
            ["↑", "Rotate camera up", 0, -12],
            ["↓", "Rotate camera down", 0, 12],
          ] as const).map(([symbol, label, yaw, pitch]) => (
            <button key={label} type="button" aria-label={label} title={label}
              onClick={() => nudgeCamera(yaw, pitch)}
              className="h-11 w-11 rounded text-lg text-stone-200 hover:bg-[#262626] focus-visible:outline focus-visible:outline-[#00f0ff]">
              {symbol}
            </button>
          ))}
        </div>
      )}
        {!squareFrame&&controlMode==="view"&&<button
          onClick={() => setDockCollapsed(!dockCollapsed)}
          className="pointer-events-auto px-3 py-0.5 rounded-t bg-[#0c0c0c] border border-b-0 border-[#262626] text-[9px] font-mono font-bold text-stone-300 hover:text-white flex items-center gap-1 cursor-pointer uppercase"
        >
          {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span>{dockCollapsed ? "SHOW 3D CONTROLS" : "HIDE CONTROLS"}</span>
        </button>}
        </div>

        {!squareFrame&&!dockCollapsed && controlMode==="view" && (
          <div className="pointer-events-auto w-full bg-[#0c0c0c] border border-[#262626] rounded-lg p-3 shadow-2xl flex flex-col gap-2.5">
            {/* VIEW MODE CONTROLS: Saved Viewer Path Replay + A/B Pose Selectors */}
            {controlMode === "view" && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                    <span className="text-[9.5px] font-mono font-bold text-[#00f0ff] uppercase shrink-0">
                      3D PATH REPLAY:
                    </span>
                    <select
                      value={activePath?.id || ""}
                      onChange={(e) => {
                        setReplayDir(0);
                        onSelectActivePathId(e.target.value);
                        setRouteT(0);
                        const chosen = viewerPaths.find((p) => p.id === e.target.value);
                        if (chosen && engineRef.current) {
                          const pt = sampleViewerPathAtT(chosen, 0);
                          engineRef.current.setCameraLookAt(
                            new THREE.Vector3(
                              pt.xMm * MM_TO_WORLD,
                              -pt.yMm * MM_TO_WORLD,
                              pt.viewingDistanceMm * MM_TO_WORLD
                            ),
                            new THREE.Vector3(0, 0, 0)
                          );
                        }
                      }}
                      className="flex-1 bg-[#141414] border border-[#262626] rounded px-2 py-1 text-[10px] font-mono text-stone-200"
                    >
                      {viewerPaths.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.viewingDistanceMm}mm)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Replay Forward / Hold / Reverse */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        if (routeT <= 0.01) setRouteT(1);
                        setReplayDir(-1);
                      }}
                      className={`px-2.5 py-1 rounded text-[9.5px] font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                        replayDir === -1
                          ? "bg-[#ff007f] text-white border-[#ff007f]"
                          : "bg-[#151515] border-[#262626] text-stone-300"
                      }`}
                    >
                      <Rewind className="w-3 h-3" /> REV
                    </button>
                    <button
                      onClick={() => setReplayDir(0)}
                      className={`px-2.5 py-1 rounded text-[9.5px] font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                        replayDir === 0
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                          : "bg-[#151515] border-[#262626] text-stone-300"
                      }`}
                    >
                      <Pause className="w-3 h-3" /> HOLD
                    </button>
                    <button
                      onClick={() => {
                        if (routeT >= 0.99) setRouteT(0);
                        setReplayDir(1);
                      }}
                      className={`px-2.5 py-1 rounded text-[9.5px] font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                        replayDir === 1
                          ? "bg-[#00f0ff] text-black border-[#00f0ff]"
                          : "bg-[#151515] border-[#262626] text-stone-300"
                      }`}
                    >
                      <Play className="w-3 h-3" /> FWD
                    </button>
                  </div>
                </div>

                {/* Route Scrubber */}
                <div className="flex items-center gap-3">
                  <input
                    aria-label="3D viewer position"
                    type="range"
                    min="0"
                    max="1"
                    step="0.002"
                    value={routeT}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setReplayDir(0);
                      setRouteT(val);
                      positionCameraOnPath(val);
                    }}
                    className="flex-1 accent-[#00f0ff] h-1.5 cursor-pointer"
                  />
                  <span className="text-[10px] font-mono font-bold text-[#00f0ff] w-10 text-right">
                    {Math.round(routeT * 100)}%
                  </span>
                </div>

                {/* Quick Status + A/B Pose Pickers */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#262626] text-[9px] font-mono text-stone-400">
                  <div className="flex items-center gap-3">
                    <span>
                      GRID POSE:{" "}
                      <strong className="text-white">
                        Gap {gridPose3D.gapMm.toFixed(1)}mm · Shift ({gridPose3D.shiftXMm.toFixed(1)},{" "}
                        {gridPose3D.shiftYMm.toFixed(1)})mm · Tilt ({gridPose3D.tiltXDeg.toFixed(1)}°,{" "}
                        {gridPose3D.tiltYDeg.toFixed(1)}°) · Twist {gridPose3D.twistZDeg.toFixed(1)}°
                      </strong>
                    </span>
                  </div>

                  {abCompareEnabled && (
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[#00f0ff]">
                        <span>A:</span>
                        <select
                          value={poseAId}
                          onChange={(e) => setPoseAId(e.target.value)}
                          className="bg-[#141414] border border-[#00f0ff]/40 rounded px-1.5 py-0.5 text-[9px] text-white"
                        >
                          {savedGridPoses.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-1 text-[#ff007f]">
                        <span>B:</span>
                        <select
                          value={poseBId}
                          onChange={(e) => setPoseBId(e.target.value)}
                          className="bg-[#141414] border border-[#ff007f]/40 rounded px-1.5 py-0.5 text-[9px] text-white"
                        >
                          {savedGridPoses.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
      {legacyTools&&!squareFrame&&pathsOpen&&<section aria-label="Viewing paths" className="absolute inset-x-2 top-14 z-40 mx-auto grid w-[min(340px,calc(100%-16px))] gap-1.5 rounded-lg border border-slate-600 bg-[#10151d] p-2 text-xs text-white shadow-xl sm:left-2 sm:right-auto">
        <div className="flex min-w-0 gap-1.5">
          <select aria-label="Viewing path" value={activePathId} onChange={e=>{setReplayDir(0);onSelectActivePathId(e.target.value)}} className="min-w-0 grow rounded border border-slate-700 bg-[#151e2a] p-1.5">
            {viewerPaths.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" aria-label={replayDir===0?"Play viewing path":"Pause viewing path"} className="min-w-9 rounded border border-slate-700" disabled={!activePath} onClick={()=>{if(replayDir===0&&routeT>=1){setRouteT(0);positionCameraOnPath(0);}setReplayDir(replayDir===0?1:0);}}>{replayDir===0?"▶":"Ⅱ"}</button>
        </div>
        {activePath&&<input type="range" min="0" max="1" step=".001" aria-label="Scrub viewing path" className="w-full accent-cyan-400" value={routeT} onChange={e=>{const t=Number(e.target.value);setReplayDir(0);setRouteT(t);positionCameraOnPath(t);}}/>}
        <button type="button" onClick={onOpenNavigation} className="min-h-8 rounded border border-cyan-900 text-cyan-200">Create or edit paths in Navigation ↗</button>
      </section>}
      </div>
      </WalkaroundStudio>
      {legacyTools&&!squareFrame&&zoneOpen&&<aside aria-label="3D zone editor" className="pointer-events-auto z-30 max-h-[39%] shrink-0 space-y-2 overflow-auto overscroll-contain border border-cyan-900 bg-[#10151d] p-2 text-white shadow-xl md:absolute md:right-3 md:top-14 md:max-h-[calc(100%-4.25rem)] md:w-[310px] md:rounded-lg">
        <div className="flex items-center gap-2"><label className="min-w-0 flex-1 text-sm">Active zone
          <select aria-label="Active zone" value={liveId??""} onChange={e=>onSelectZone(e.target.value)} className="mt-1 block w-full rounded border border-slate-600 bg-[#151e2a] p-1.5 text-sm">
            {!liveId&&<option value="">No zones</option>}
            {pickZones.map(z=><option key={z.id} value={z.id}>{zoneSettings[z.id].zoneName}</option>)}
          </select></label><button type="button" aria-label="Close zone editor" className="min-h-10 min-w-10 rounded border border-slate-700" onClick={()=>setZoneOpen(false)}>×</button>
        </div>
        {chosen&&<button className={appControl} disabled={webglUnavailable} type="button" onClick={faceSelectedZone}>Face selected zone</button>}
    {chosen&&<LiveZoneControls compact settings={chosen} sources={frameSources} onChange={onUpdateZone} onImportGif={()=>onImportZoneGif(chosen.zoneId)}/>}
        {chosen&&<button type="button" className="rounded border border-slate-600 px-2 py-1.5 text-xs text-cyan-200" onClick={onOpenLayerBoundary}>Reshape in Layers ↗</button>}
      </aside>}
      {drawing&&<ViewpointDraw width={sheetW} height={sheetH}
        initial={studio.ink.find(i=>i.id===drawing.editId)} background={drawing.background}
        onApply={applyDrawing} onClose={()=>setDrawing(null)}/>}
    </div>
  );
}
