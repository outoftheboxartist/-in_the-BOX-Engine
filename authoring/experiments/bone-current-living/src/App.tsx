import ViewpointDraw, {type ViewpointDrawing} from "./components/ViewpointDraw";
import { appendCurveArtwork, fitTracedPath } from "./utils/editorIntake";
import { EMPTY_STUDIO, type StudioState } from "./utils/walkaroundStudioState";
import { makeMeasuredFrame, makeCleanMeasuredFrame, MEASURED_FRAME, readSquareFrame, MM_PER_INCH, squareTravelMm, type SquareFrameSpec } from "./utils/measuredFrame";
import { FrameDimensions, SquareCellControls } from "./components/SquareFrameEditor";
import smileInk from "./assets/split-smile/exact-blue-ink.png?inline";
import smileSignature from "./assets/split-smile/front-signature.png?inline";
import {PHASE_TITLES} from "./utils/phaseStudies";
import {ProjectLibrary} from "./components/ProjectLibrary";
import {artworkThumbnail,listShelfRecords,saveShelfRecord,type ProjectCard,type ShelfRecord} from "./utils/projectShelf";
import {makeStillContrast,stillFrameOrder,type StillTreatment} from "./utils/stillPoses";
import projectCounts from "./assets/project-counts.json";
const projectThumbnails = import.meta.glob("./assets/project-thumbs/*.webp", { eager:true, query:"?inline", import:"default" }) as Record<string,string>;
import { makePrintPackage, printProjectSlug } from "./utils/quickPrint";
import { GifTrimDialog } from "./components/GifTrimDialog";
import { isGifFile, loadFilesToFrameSource } from "./utils/gifSampler";
import { LiveZoneControls } from "./components/LiveZoneControls";
import { ZonePlacementControls } from "./components/ZonePlacementControls";
import {NEUTRAL_BOUNDARY,type BoundaryPlacement} from "./utils/zoneBoundary";
import { fitLiveZone,sourceFrameRange } from "./utils/liveZoneOptics";
import { ReferenceStudio, loadReference, placeReference, type ReferencePart } from "./components/ReferenceStudio";
import {artLayerPart, readEditorArt, writeEditorArt, type EditorArtLayer, type ArtSide} from "./utils/editorArtLayers";
import { fitPredatorStory } from "./utils/predatorStory";
import { fitLaptopFrame } from "./utils/laptopFrame";
import { makePaintedMaskProject } from "./utils/paintedMask";
import { LAB_VARIANTS, makeLabProject, makeLabSources } from "./utils/directionLab";
import { SHOAL_GAP, SHOAL_ROUTE } from "./utils/outerShoals";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { ZoneListSidebar } from "./components/ZoneListSidebar";
import { SvgCanvas } from "./components/SvgCanvas";
import { ZonePropertiesPanel } from "./components/ZonePropertiesPanel";
import {
  DEFAULT_FRAME_TRANSFORM,
  DEFAULT_GRID_POSE_3D,
  DEFAULT_PRINT_SPEC,
  DEFAULT_SAVED_GRID_POSES,
  DEFAULT_VIEWER_PATHS,
  DEFAULT_ZONE_PALETTE,
  FrameSource,
  GridPose3D,
  PrintSpec,
  ProjectData,
  SavedGridPose,
  SVGZoneInfo,
  ViewerPath,
  ZoneSettings,
} from "./types";
import { SAMPLE_SVGS } from "./sampleSvgs";
import { instrumentSVG, createDefaultSettingsForZones, isBackgroundCanvasRect } from "./svgParser";
import {
  Download,
  Upload,
  RotateCcw,
  Undo2,
  Redo2,
  HelpCircle,
  CheckCircle2,
  Pencil,
  Eye,
  Compass,
  Box,
  Layers,
  Images,
  AlertTriangle,
  X,
} from "lucide-react";
import { ImageTracerModal } from "./components/ImageTracerModal";
import { ColorPickerTracerModal } from "./components/ColorPickerTracerModal";
import { ExportPreviewModal } from "./components/ExportPreviewModal";
import { ViewerPathPreview } from "./components/ViewerPathPreview";
import { Walkaround3D } from "./components/Walkaround3D";
import { CruciformIcon } from "./components/CruciformIcon";
import {
  buildTopMaskSvgString,
  detectMaskConflicts,
  getEffectivePitchMm,
  beginBoundaryPlacement,editNativeBoundary,computeSheetLayout,extractAllZoneGeometriesMm,
  parseSvgViewBox,
} from "./utils/interlaceEngine";
import {
  CURRENT_SCHEMA_VERSION,
  validateAndMigrateProjectJson,
} from "./utils/projectSchema";
import {
  buildFourZoneButterflyFixture,
  buildMotionFossilsFixture,
} from "./utils/fixtures";
import externalProjectExample from "../examples/external-project-example.json";

const DEMOS = [
  {id:"undertow-smile",name:"Undertow · The Smile"},
  {id:"first-step",name:"The First Step"},
  {id:"all-black-154-squares",name:"All Black 154 Squares"},
  {id:"otb-threshold",name:"OTB / Threshold"},
  {id:"the-dark-moves-with-you",name:"The Dark Moves With You"},
  {id:"what-the-dark-grows",name:"What the Dark Grows"},
  {id:"pond-watch",name:"While the Cat Looks Away · Pond Watch"},
  {id:"while-the-cat-looks-away",name:"While the Cat Looks Away"},
  {id:"measured-square-frame",name:"Measured Square Frame"},
  {id:"living-circuit",name:"OTB Fireflies · Measured Box"},
  {id:"bone-eclipse",name:"Bone Eclipse"},
  {id:"bone-current",name:"Bone Current"},
  {id:"bone-current-living",name:"Bone Current: Living Anatomy"},
  { id:"split-smile-neon", name:"Split Smile: Neon Afterimage" },
  { id:"split-smile", name:"Split Smile" },
  { id:"eclipse-array", name:PHASE_TITLES["eclipse-array"] },
  { id:"signal-pixels", name:PHASE_TITLES["signal-pixels"] },
  { id: "silver-duet", name: "Silver Duet" },
  { id: "fourfold-eclipse", name: "Fourfold Eclipse" },
  { id: "hard-edge-wingbeat", name: "Hard-Edge Wingbeat" },
  { id: "night-bloom", name: "Night Bloom · Painted Mask" },
  { id: "night-bloom-depth", name: "Night Bloom · Wing Depth" },
  { id: "direction-lab", name: "Direction Lab" },
  { id: "outer-shoals", name: "Outer Shoals" },
  { id: "waveform-crossing", name: "Waveform Crossing" },
  { id: "current-of-three", name: "Current of Three" },
  { id: "laptop-frame", name: "Hinged Frame · Laptop Fish Test" },
  { id: "blue-undertow", name: "Blue Undertow · Fish, bones and counting bubbles" },
  { id: "last-current", name: "The Last Current · Hinged Frame" },
];

export default function App() {
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  // Core Project State (v2.0 superset, 100% backward compatible with v1.0)
  const [projectName, setProjectName] = useState<string>("Monarch Quartet (4-Zone Butterfly)");
  const [fileName, setFileName] = useState<string>("monarch-quartet-butterfly.svg");
  const [showDemos, setShowDemos] = useState(false);
  const [savedProjects,setSavedProjects] = useState<ShelfRecord[]>([]);
  const [shelfBusy,setShelfBusy] = useState(false);
  useEffect(()=>{
    let alive=true;
    void listShelfRecords().then(async current=>{
      let legacy: {name:string;data:unknown}[]=[];
      try{const value=JSON.parse(localStorage.getItem("inthebox-reference-projects-v1")||"[]");if(Array.isArray(value))legacy=value;}catch{}
      if(alive)setSavedProjects(current);
      for(const old of legacy){
        if(!old?.name||current.some(r=>r.id===old.name))continue;
        const checked=validateAndMigrateProjectJson(old.data);
        if(!checked.ok||!checked.project)continue;
        const data=checked.project;
        const record={id:old.name,name:old.name,data,count:countWindows(data),thumbnail:await artworkThumbnail(data)};
        try{await saveShelfRecord(record)}catch{}
        if(alive)setSavedProjects(prev=>prev.some(r=>r.id===record.id)?prev:[record,...prev]);
      }
    }).catch(()=>{});return()=>{alive=false;};
  },[]);
  const [localSave, setLocalSave] = useState<"saved" | "pending" | "failed">("pending");
  const [showReferenceStudio, setShowReferenceStudio] = useState(false);
  const [showNewDocument,setShowNewDocument]=useState(false);
  const [newDocumentBusy,setNewDocumentBusy]=useState(false);
  const [newSheetUnit,setNewSheetUnit]=useState<"in"|"mm">("in");
  const [newSheetWidth,setNewSheetWidth]=useState("9.5");
  const [newSheetHeight,setNewSheetHeight]=useState("7.5");
  const [zoneArtwork,setZoneArtwork]=useState<{id:string;width:number;height:number}|null>(null);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [originalSvgContent, setOriginalSvgContent] = useState<string>("");
  const [editArtId,setEditArtId]=useState<string|null>(null);
  const [artBusy,setArtBusy]=useState(false);
  const editorArt=useMemo(()=>readEditorArt(svgContent),[svgContent]);

  const [zones, setZones] = useState<SVGZoneInfo[]>([]);
  const [zoneSettings, setZoneSettings] = useState<Record<string, ZoneSettings>>({});
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [editorTools,setEditorTools]=useState<"composer"|"optics"|"placement">("composer");
  const [editorPlacement,setEditorPlacement]=useState<BoundaryPlacement>(NEUTRAL_BOUNDARY);
  const [showLayerPlacement,setShowLayerPlacement]=useState(false);
  const editorBasis=useRef<ReturnType<typeof beginBoundaryPlacement>>(null);
  const [hiddenZoneIds, setHiddenZoneIds] = useState<Record<string, boolean>>({});
  const [soloZoneId, setSoloZoneId] = useState<string | null>(null);

  // v2.0 Optical Workbench State
  const [printSpec, setPrintSpec] = useState<PrintSpec>({ ...DEFAULT_PRINT_SPEC });
  const [commonAnchor, setCommonAnchor] = useState<{ x: number; y: number }>({ x: 200, y: 200 });
  const [walkaroundStudio,setWalkaroundStudio]=useState<StudioState>(EMPTY_STUDIO);
  const [openStudioDraw,setOpenStudioDraw]=useState(0);
  const [frameSources, setFrameSources] = useState<Record<string, FrameSource>>({});
  const [viewerPaths, setViewerPaths] = useState<ViewerPath[]>(
    DEFAULT_VIEWER_PATHS.map((p) => ({ ...p, waypoints: p.waypoints.map((w) => ({ ...w })) }))
  );
  const [activePathId, setActivePathId] = useState<string>(DEFAULT_VIEWER_PATHS[0].id);
  const [gridPose3D, setGridPose3D] = useState<GridPose3D>({ ...DEFAULT_GRID_POSE_3D });
  const [savedGridPoses, setSavedGridPoses] = useState<SavedGridPose[]>(
    DEFAULT_SAVED_GRID_POSES.map((p) => ({ ...p, pose: { ...p.pose } }))
  );

  // Primary Workspace Mode: Editor | Viewer Path | 3D Walkaround
  const [workspaceMode, setWorkspaceMode] = useState<"editor" | "viewer-path" | "walkaround-3d">("editor");

  // Modal & Notification Toast State
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const [importErrorReport, setImportErrorReport] = useState<{
    fileName: string;
    errors: string[];
  } | null>(null);

  // Mobile View Tabs State (for Editor mode)
  const [activeMobileTab, setActiveMobileTab] = useState<"layers" | "canvas" | "properties">("canvas");

  // Modals
  const [isImageTracerOpen, setIsImageTracerOpen] = useState<boolean>(false);
  const [isColorTracerOpen, setIsColorTracerOpen] = useState<boolean>(false);
  const [droppedImageFile, setDroppedImageFile] = useState<File | null>(null);
  const [isExportPreviewOpen, setIsExportPreviewOpen] = useState<boolean>(false);
  const [quickPrintBusy,setQuickPrintBusy]=useState(false);
  const quickPrintLock=useRef(false);

  // Canvas Editor Slicing Overlay State
  const [isSlicingPreviewActive, setIsSlicingPreviewActive] = useState<boolean>(true);
  const [slicingPhase, setSlicingPhase] = useState<number>(0.0);
  const [slicingScale, setSlicingScale] = useState<number>(1.0);
  const [slicingMode, setSlicingMode] = useState<"cutting" | "bars">("bars");

  // Compute physical mask overlap conflicts whenever zones/settings change
  const maskConflicts = useMemo(() => {
    if (!svgContent || zones.length < 2) return [];
    try {
      return detectMaskConflicts(zones, zoneSettings, svgContent, printSpec);
    } catch {
      return [];
    }
  }, [svgContent, zones, zoneSettings, printSpec]);

  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 4500);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  const showStatus = (text: string, type: "success" | "error" | "info" = "success") => {
    setStatusMessage({ text, type });
  };

  const [loadedDemo,setLoadedDemo]=useState<string|null>(null);

  // Apply a validated ProjectData object cleanly into active state
  const applyProjectData = (proj: ProjectData, toastText?: string) => {
    setProjectName(proj.projectName);
    setLoadedDemo(demoLink);
    setIsExportPreviewOpen(false);
    setFileName(proj.fileName);
    setSvgContent(proj.svgContent);
    setOriginalSvgContent(proj.originalSvgContent);
    setZones(proj.zones);
    setZoneSettings(proj.settings);
    setHiddenZoneIds({});
    setSoloZoneId(null);

    const vb = parseSvgViewBox(proj.svgContent);
    setPrintSpec(proj.printSpec ? { ...DEFAULT_PRINT_SPEC, ...proj.printSpec } : { ...DEFAULT_PRINT_SPEC });
    setCommonAnchor(
      proj.commonAnchor || { x: vb.minX + vb.vbWidth / 2, y: vb.minY + vb.vbHeight / 2 }
    );
    setFrameSources(proj.frameSources || {});
    setWalkaroundStudio(proj.walkaroundStudio ?? EMPTY_STUDIO);
    const paths =
      proj.viewerPaths && proj.viewerPaths.length > 0
        ? proj.viewerPaths
        : DEFAULT_VIEWER_PATHS.map((p) => ({ ...p, waypoints: p.waypoints.map((w) => ({ ...w })) }));
    setViewerPaths(paths);
    setActivePathId(paths[0].id);
    setGridPose3D(proj.gridPose3D ? { ...DEFAULT_GRID_POSE_3D, ...proj.gridPose3D } : { ...DEFAULT_GRID_POSE_3D });
    setSavedGridPoses(
      proj.savedGridPoses && proj.savedGridPoses.length > 0
        ? proj.savedGridPoses
        : DEFAULT_SAVED_GRID_POSES.map((p) => ({ ...p, pose: { ...p.pose } }))
    );

    const firstEditable = proj.zones.find((z) => !isBackgroundCanvasRect(z, proj.settings[z.id]));
    setSelectedZoneId(firstEditable ? firstEditable.id : proj.zones[0]?.id || null);

    if (toastText) showStatus(toastText, "success");
  };

  // Keep local work first. An explicit demo link opens a temporary independent copy.
  const [portableDemo, setPortableDemo] = useState(() =>
    new URLSearchParams(window.location.search).has("work")?"local-work":new URLSearchParams(window.location.search).get("demo") || document.querySelector('meta[name="inthebox-portable-demo"]')?.getAttribute("content") || null
  );
  const demoLink = portableDemo === "local-work" ? null : portableDemo || new URLSearchParams(window.location.search).get("demo");
  const isEclipseDemo = demoLink === "fourfold-eclipse";
  const isHardWingDemo = demoLink === "hard-edge-wingbeat";
  const isRegisteredWing = demoLink === "night-bloom-depth";
  const isPaintedMask = demoLink === "night-bloom" || isRegisteredWing;
  const isDirectionLab = demoLink === "direction-lab";
  const [labBottom, setLabBottom] = useState(0);
  const isOuterShoals = demoLink === "outer-shoals";
  const isWaveformDemo = demoLink === "waveform-crossing";
  const isFishDemo = demoLink === "current-of-three";
  const isPredatorStory = demoLink === "last-current";
  const isUndertow = demoLink === "blue-undertow";
  const isLaptopFrame = demoLink === "laptop-frame" || isPredatorStory;
  const squareSpec = useMemo(()=>readSquareFrame(svgContent),[svgContent]);
  const [frameUnit,setFrameUnit]=useState<"in"|"mm">("in");
  const usesFrame = isLaptopFrame || isUndertow || Boolean(svgContent?.includes('data-inthebox-laptop-frame="true"'));
  const explicitDemo = DEMOS.some(({ id }) => id === demoLink);
  const loadingProject=explicitDemo&&loadedDemo!==demoLink;
  useEffect(()=>{
    document.title=svgContent&&!loadingProject&&projectName.trim()? `${projectName.trim()} | In the Box Engine` : "In the Box Engine";
  },[projectName,svgContent,loadingProject]);
  useEffect(()=>{
    const url=new URL(window.location.href);
    const prev=url.href;
    if(portableDemo==="local-work"){
      url.searchParams.set("work","1");
      url.searchParams.delete("demo");
    }else{
      url.searchParams.delete("work");
      const linked=document.querySelector('meta[name="inthebox-portable-demo"]')?.getAttribute("content");
      if(portableDemo && portableDemo!==linked)url.searchParams.set("demo",portableDemo);
      else url.searchParams.delete("demo");
    }
    if(prev!==url.href)window.history.replaceState(window.history.state,"",url);
  },[portableDemo]);
  useEffect(() => {
    let cancelled = false;
    if (portableDemo==="local-work"){
      if(!svgContent){
        try{
          const raw=localStorage.getItem("inthebox_v2_project");
          if(raw){const existing=validateAndMigrateProjectJson(JSON.parse(raw));if(existing.ok&&existing.project)applyProjectData(existing.project);}
        }catch{showStatus("Couldn’t restore this browser’s draft. Open a Library copy or load JSON.","info");}
      }
      return;
    }
    if(demoLink==="pond-watch"){
      void import("./utils/pondWatchArtwork").then(m=>m.makePondWatch())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Pond Watch",errors:[err instanceof Error?err.message:"The artwork could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="while-the-cat-looks-away"){
      void import("./utils/catHalftoneArtwork").then(m=>m.makeCatHalftone())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"While the Cat Looks Away",errors:[err instanceof Error?err.message:"The artwork could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="what-the-dark-grows"){
      void import("./utils/abyssArtwork").then(m=>m.makeAbyssArtwork())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"What the Dark Grows",errors:[err instanceof Error?err.message:"The artwork could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="the-dark-moves-with-you"){
      void import("./utils/lyricArtwork").then(m=>m.makeLyricArtwork())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"The Dark Moves With You",errors:[err instanceof Error?err.message:"The artwork could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="otb-threshold"){
      void import("./utils/thresholdArtwork").then(m=>m.makeThresholdArtwork())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"OTB / Threshold",errors:[err instanceof Error?err.message:"The artwork could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="living-circuit"){
      void import("./utils/otbFireflies").then(m=>m.makeOTBFireflies())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"OTB Fireflies",errors:[err instanceof Error?err.message:"The fireflies could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="all-black-154-squares"){
      void import("../examples/all-black-154-squares.json").then(({default:data})=>{
        const result=validateAndMigrateProjectJson(data);
        if(!result.ok||!result.project)throw new Error(result.errors.join("; "));
        if(!cancelled){applyProjectData(result.project);setWorkspaceMode("walkaround-3d");}
      }).catch(err=>{if(!cancelled)setImportErrorReport({fileName:"All Black 154 Squares",errors:[err instanceof Error?err.message:"Could not load the blank project."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="measured-square-frame"){
      applyProjectData(makeMeasuredFrame());setWorkspaceMode("walkaround-3d");return;
    }
    if(demoLink==="bone-eclipse"){
      void import("./utils/rayEclipse").then(m=>m.makeRayEclipse())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Bone Eclipse",errors:[err instanceof Error?err.message:"This optical study could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="bone-current"){
      void import("./utils/boneCurrent").then(m=>m.makeBoneCurrent())
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Bone Current",errors:[err instanceof Error?err.message:"This optical study could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="first-step"||demoLink==="undertow-smile"){
      const url=new URL("./first-step/study.js",window.location.href).href;
      void import(/* @vite-ignore */ url).then(m=>m.study(demoLink==="first-step",writeEditorArt,instrumentSVG)).then(p=>{
        if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}
      }).catch(err=>{if(!cancelled)setImportErrorReport({fileName:demoLink,errors:[String(err)]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="bone-current-living"){
      void fetch("./bone-current-living-project.json",{cache:"no-cache"}).then(async r=>{
        if(!r.ok)throw new Error("The editable fish project was not found.");
        const result=validateAndMigrateProjectJson(await r.json());
        if(!result.ok||!result.project)throw new Error(result.errors.join("; "));
        if(!cancelled){applyProjectData(result.project);setWorkspaceMode("walkaround-3d");}
      }).catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Bone Current: Living Anatomy",errors:[err instanceof Error?err.message:"Could not open the project."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="split-smile-neon"){
      void fetch("./split-smile-neon-project.json",{cache:"no-cache"}).then(async r=>{
        if(!r.ok)throw new Error("The editable project file was not found.");
        const result=validateAndMigrateProjectJson(await r.json());
        if(!result.ok||!result.project)throw new Error(result.errors.join("; "));
        if(!cancelled){applyProjectData(result.project);setWorkspaceMode("walkaround-3d");}
      }).catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Split Smile: Neon Afterimage",errors:[err instanceof Error?err.message:"Could not open the project."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="split-smile"){
      void import("./utils/splitFaceStudy").then(m=>m.makeSplitFaceStudy(smileInk,smileSignature))
        .then(p=>{if(!cancelled){applyProjectData(p);setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:"Split Smile",errors:[err instanceof Error?err.message:"This optical study could not load."]});});
      return ()=>{cancelled=true;};
    }
    if(demoLink==="eclipse-array"||demoLink==="signal-pixels"){
      const id=demoLink;
      void import("./utils/phaseStudies").then(m=>{if(!cancelled){applyProjectData(m.makePhaseStudy(id));setWorkspaceMode("walkaround-3d");}})
        .catch(err=>{if(!cancelled)setImportErrorReport({fileName:PHASE_TITLES[id],errors:[err instanceof Error?err.message:"This optical study could not load."]});});
      return ()=>{cancelled=true;};
    }
    if (isUndertow) {
      void import("./utils/blueUndertow").then(m=>m.makeUndertowProject()).then(p=>{
        if (cancelled) return;
        applyProjectData(p);setWorkspaceMode("walkaround-3d");
      }).catch(()=>{if (!cancelled) setImportErrorReport({fileName:"Blue Undertow",errors:["The traced mural could not load."]});});
      return ()=>{cancelled=true;};
    }
    if (isPaintedMask) {
      void makePaintedMaskProject(isRegisteredWing).then(p=>{
        if (cancelled) return;
        applyProjectData(p);setWorkspaceMode("walkaround-3d");
      }).catch(()=>{if (!cancelled) setImportErrorReport({fileName:"Night Bloom",errors:["The painted mask could not load."]});});
      return ()=>{cancelled=true;};
    }
    if (isDirectionLab) {
      setLabBottom(0);
      applyProjectData(makeLabProject());
      setWorkspaceMode("walkaround-3d");
      return;
    }
    if (!explicitDemo) {
      try {
        const savedV2 = localStorage.getItem("inthebox_v2_project");
        if (savedV2) {
          const parsed = JSON.parse(savedV2);
          const res = validateAndMigrateProjectJson(parsed);
          if (res.ok && res.project) {
            applyProjectData(res.project, "Restored active scanimation workbench session.");
            if (res.project.projectName === "Afterimage Butterfly / Silver Duet") setWorkspaceMode("walkaround-3d");
            return;
          }
        }
  
        // Legacy v1.0 localStorage fallback
        const savedSvgContent = localStorage.getItem("inthebox_svgContent");
        const savedZones = localStorage.getItem("inthebox_zones");
        const savedZoneSettings = localStorage.getItem("inthebox_zoneSettings");
        if (savedSvgContent && savedZones && savedZoneSettings) {
          const legacyRaw = {
            projectName: localStorage.getItem("inthebox_projectName") || "Restored Legacy Project",
            fileName: localStorage.getItem("inthebox_fileName") || "legacy.svg",
            svgContent: savedSvgContent,
            originalSvgContent: localStorage.getItem("inthebox_originalSvgContent") || savedSvgContent,
            zones: JSON.parse(savedZones),
            settings: JSON.parse(savedZoneSettings),
            updatedAt: new Date().toISOString(),
          };
          const res = validateAndMigrateProjectJson(legacyRaw);
          if (res.ok && res.project) {
            applyProjectData(res.project, "Migrated legacy v1.0 session to v2.0 workbench.");
            return;
          }
        }
  
      } catch (err) {
        console.warn("Could not restore local project:", err);
      }
    }
    const demoAsset = isOuterShoals || isWaveformDemo || isFishDemo || isLaptopFrame
      ? import("../examples/current-of-three.json")
      : isHardWingDemo
      ? import("../Fourfold Eclipse - Hard-Edge Wingbeat.json")
      : isEclipseDemo
        ? import("../Fourfold Eclipse - Matte Black Project.json")
        : import("../Silver Duet - Scanimation Project.json");
    void demoAsset.then(async ({ default: demo }) => {
      const tuned = isOuterShoals || isWaveformDemo ? (await import("../examples/waveform-settings.json")).default : null;
      if (cancelled) return;
      const result = validateAndMigrateProjectJson(tuned ? {
        ...demo, ...tuned, projectName: isOuterShoals ? "Outer Shoals" : "Waveform Crossing",
        ...(isOuterShoals ? {
          viewerPaths: [SHOAL_ROUTE],
          gridPose3D: {...tuned.gridPose3D, gapMm: SHOAL_GAP},
          savedGridPoses: [SHOAL_GAP, SHOAL_GAP + 4].map((gapMm, i) => ({
            id: `shoal-gap-${i}`, name: `Flat · ${gapMm} mm`, pose: {...tuned.gridPose3D, gapMm},
          })),
        } : {}),
      } : demo);
      if (!result.ok || !result.project) throw new Error(result.errors.join("; "));
      const project = isLaptopFrame ? fitLaptopFrame(result.project) : result.project;
      const configured = isPredatorStory ? await fitPredatorStory(project) : project;
      if (cancelled) return;
      applyProjectData(configured);
      setWorkspaceMode("walkaround-3d");
    }).catch((err) => {
      if (cancelled) return;
      console.warn("Requested demo could not load:", err);
      setImportErrorReport({ fileName: demoLink || "Default demo", errors: ["The demo could not load. Refresh to retry or choose another demo."] });
      if (!explicitDemo) applyProjectData(buildFourZoneButterflyFixture());
    });
    return () => { cancelled = true; };
  }, [portableDemo, explicitDemo, isEclipseDemo, isHardWingDemo, isFishDemo, isWaveformDemo, isOuterShoals, isDirectionLab, isPaintedMask, isRegisteredWing, isLaptopFrame, isPredatorStory, isUndertow]);

  // Build current full v2.0 ProjectData snapshot
  const buildCurrentProjectSnapshot = (): ProjectData => ({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectName,
    fileName,
    svgContent: svgContent || "",
    originalSvgContent,
    zones,
    settings: zoneSettings,
    updatedAt: new Date().toISOString(),
    printSpec,
    commonAnchor,
    frameSources,
    viewerPaths,
    gridPose3D,
    savedGridPoses,
    walkaroundStudio,
  });

  const saveDemoWalkaround=(part:Partial<ProjectData>)=>{
    if(!explicitDemo||!demoLink)return;
    const base=buildCurrentProjectSnapshot();
    const id=`studio-draft-${demoLink}`, name=`${base.projectName} · Walkaround draft`;
    const data:ProjectData={...base,...part,projectName:name};
    const record:ShelfRecord={id,name,data,count:countWindows(data),thumbnail:""};
    void saveShelfRecord(record).then(()=>{
      setSavedProjects(prev=>[record,...prev.filter(p=>p.id!==id)]);
    }).catch(()=>showStatus("Couldn’t save the Walkaround draft to Library. Use Save JSON for a backup.","error"));
  };
  const updateStudio=(next:StudioState)=>{
    setWalkaroundStudio(next);
    // Do not make an edit copy merely for the automatic Home mark.
    const actualChange=next.ink!==walkaroundStudio.ink || next.timing!==walkaroundStudio.timing ||
      JSON.stringify(next.marks.filter(m=>m.id!=="@home"))!==JSON.stringify(walkaroundStudio.marks.filter(m=>m.id!=="@home"));
    if(actualChange)saveDemoWalkaround({walkaroundStudio:next});
  };

  // All project updates land in a single shared history, including asynchronous source imports.
  type HistoryState = { project:ProjectData; zone:string|null; path:string; hidden:Record<string,boolean>; solo:string|null; placement:BoundaryPlacement; basis:typeof editorBasis.current; demo:string|null; lab:number };
  const history = useRef<{past:HistoryState[];future:HistoryState[];last:HistoryState|null;restoring:boolean;gesture:boolean;captured:boolean}>({past:[],future:[],last:null,restoring:false,gesture:false,captured:false});
  const [historyAvailable,setHistoryAvailable] = useState({undo:false,redo:false});
  const updateHistoryButtons=()=>{
    const {past,future}=history.current;
    setHistoryAvailable({undo:past.length>0,redo:future.length>0});
  };
  useEffect(()=>{
    const h=history.current;
    const next:HistoryState={project:buildCurrentProjectSnapshot(),zone:selectedZoneId,path:activePathId,hidden:hiddenZoneIds,solo:soloZoneId,placement:editorPlacement,basis:editorBasis.current,demo:demoLink,lab:labBottom};
    if(h.restoring){h.restoring=false;h.last=next;updateHistoryButtons();return;}
    if(h.last?.demo!==demoLink){h.past=[];h.future=[];h.last=null;updateHistoryButtons();}
    const previous=h.last;
    h.last=next;
    if(!previous?.project.svgContent)return;
    const p=previous.project,q=next.project;
    const changed=Object.keys(q).some(key=>key!=="updatedAt"&&p[key as keyof ProjectData]!==q[key as keyof ProjectData])||previous.hidden!==next.hidden||previous.solo!==next.solo;
    if(!changed)return;
    if(!h.gesture||!h.captured){
      h.past.push(previous);if(h.past.length>50)h.past.shift();
      h.captured=h.gesture;
      h.future=[];
      updateHistoryButtons();
    }
  },[projectName,fileName,svgContent,originalSvgContent,zones,zoneSettings,printSpec,commonAnchor,frameSources,viewerPaths,gridPose3D,savedGridPoses,walkaroundStudio,selectedZoneId,activePathId,hiddenZoneIds,soloZoneId,editorPlacement,demoLink,labBottom]);
  useEffect(()=>{
    const finish=()=>{history.current.gesture=false;history.current.captured=false;};
    window.addEventListener("pointerup",finish);window.addEventListener("pointercancel",finish);window.addEventListener("blur",finish);
    return()=>{window.removeEventListener("pointerup",finish);window.removeEventListener("pointercancel",finish);window.removeEventListener("blur",finish);};
  },[]);
  function stepHistory(forward=false){
    const h=history.current;
    const entry=(forward?h.future:h.past).pop();
    if(!entry||!h.last)return;
    (forward?h.past:h.future).push(h.last);
    h.restoring=true;
    applyProjectData(entry.project);
    setSelectedZoneId(entry.zone);setActivePathId(entry.path);setHiddenZoneIds(entry.hidden);setSoloZoneId(entry.solo);
    setEditorPlacement(entry.placement);editorBasis.current=entry.basis;
    setLabBottom(entry.lab);
    updateHistoryButtons();
  }
  useEffect(()=>{
    const listener=(e:KeyboardEvent)=>{
      if(!(e.metaKey||e.ctrlKey)||e.altKey||!["z","y"].includes(e.key.toLowerCase())||(e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]")||document.querySelector('[aria-modal="true"]'))return;
      e.preventDefault();stepHistory(e.shiftKey||e.key.toLowerCase()==="y");
    };
    window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener);
  },[]);
  const countWindows=(p:ProjectData)=>p.zones.filter(z=>p.settings[z.id]&&!p.settings[z.id].muted&&(!p.settings[z.id].isStatic||p.svgContent.includes('data-inthebox-phase-field="bone-eclipse"'))&&!isBackgroundCanvasRect(z,p.settings[z.id])).length;
  const saveActiveToLibrary=async()=>{
    if(shelfBusy||!svgContent)return;
    const data=buildCurrentProjectSnapshot(),name=data.projectName.trim()||"Untitled project";
    setShelfBusy(true);
    try{
      const record:ShelfRecord={id:name,name,data,count:countWindows(data),thumbnail:await artworkThumbnail(data)};
      await saveShelfRecord(record);
      setSavedProjects(prev=>[record,...prev.filter(c=>c.id!==record.id)]);
      showStatus(`Saved “${name}” in the project library on this device.`);
    }catch{showStatus("The browser couldn’t save this project. Save JSON makes a backup.","error");}
    finally{setShelfBusy(false);}
  };
  const newDocument=()=>{
    const unit=frameUnit==="mm"?"mm":"in";
    const k=unit==="in"?MM_PER_INCH:1;
    setNewSheetUnit(unit);setNewSheetWidth(String(+(printSpec.widthMm/k).toFixed(3)));setNewSheetHeight(String(+(printSpec.heightMm/k).toFixed(3)));
    setShowNewDocument(true);
  };
  const editZoneOptics=(id:string)=>{
    setSelectedZoneId(id);setWorkspaceMode("editor");setActiveMobileTab("properties");
    setShowLayerPlacement(false);setEditorTools("optics");
    window.requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('input[aria-label="Optical frames"]')?.focus());
  };
  const openZoneArtwork=(id:string)=>{
    const geo=extractAllZoneGeometriesMm(svgContent,computeSheetLayout(svgContent,printSpec))[id]?.bboxMm;
    if(!geo||geo.width<=0||geo.height<=0){showStatus("This zone is missing a closed drawing boundary.","info");return;}
    setZoneArtwork({id,width:geo.width,height:geo.height});
  };
  const saveZoneArtwork=(draft:ViewpointDrawing)=>{
    const z=zoneArtwork?zoneSettings[zoneArtwork.id]:null;
    if(!z||!zoneArtwork||!draft.frames.length)return;
    const src:FrameSource={id:`zone-ink-${crypto.randomUUID()}`,name:z.zoneName+" · drawn poses",kind:"images",
      width:zoneArtwork.width,height:zoneArtwork.height,frames:draft.frames,createdAt:new Date().toISOString()};
    setFrameSources(prev=>({...prev,[src.id]:src}));
    setZoneSettings(prev=>({...prev,[z.zoneId]:{...z,sourceId:src.id,lockToCommonAnchor:false,frameTransform:{...DEFAULT_FRAME_TRANSFORM},
      selectedFrameIndices:sourceFrameRange(0,src.frames.length-1,z.frameCount,src.frames.length)}}));
    setZoneArtwork(null);showStatus(`Added ${draft.frames.length} drawn ${draft.frames.length===1?"pose":"poses"} to ${z.zoneName}. Frame count unchanged.`);
  };
  const startNewDocument=async(kind:"frame"|"sheet"|"freeform")=>{
    if(newDocumentBusy)return;
    const k=newSheetUnit==="in"?MM_PER_INCH:1;
    const w=kind==="sheet"?Number(newSheetWidth)*k:printSpec.widthMm,h=kind==="sheet"?Number(newSheetHeight)*k:printSpec.heightMm;
    if(!Number.isFinite(w+h)||w<15||h<15||w>2000||h>2000){showStatus("Enter sheet width and height between 15 and 2,000 mm.","info");return;}
    setNewDocumentBusy(true);
    try{
      // Unlike a manual Save Current, a recovery copy never overwrites a named shelf project.
      if(svgContent&&(!explicitDemo||history.current.past.length>0)){
        const data=buildCurrentProjectSnapshot(),id=`recovery-${crypto.randomUUID()}`,name=`${data.projectName||"Untitled project"} · before New document`;
        const record:ShelfRecord={id,name,data,count:countWindows(data),thumbnail:await artworkThumbnail(data)};
        await saveShelfRecord(record);
        setSavedProjects(prev=>[record,...prev]);
      }
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" data-editor-layout="${kind}" viewBox="0 0 ${w} ${h}"></svg>`;
      const newData:ProjectData=kind==="frame"?makeCleanMeasuredFrame(squareSpec??MEASURED_FRAME):
        {schemaVersion:"2.0",projectName:kind==="sheet"?"Untitled Sheet":"Untitled Freeform",fileName:"untitled.svg",svgContent:svg,originalSvgContent:svg,zones:[],settings:{},
          printSpec:{...DEFAULT_PRINT_SPEC,widthMm:w,heightMm:h,marginMm:0,paperColor:"#000000"},commonAnchor:{x:w/2,y:h/2},updatedAt:new Date().toISOString()};
      setPortableDemo("local-work");setShowNewDocument(false);setWorkspaceMode("editor");setActiveMobileTab("layers");
      setEditorTools("composer");setShowLayerPlacement(false);editorBasis.current=null;setShowDemos(false);
      applyProjectData(newData,kind==="frame"?"New measured frame, without sample color bars.":kind==="sheet"?"New fixed-size sheet.":"New freeform layout. Set its physical size at print.");
    }catch(err){showStatus("Couldn’t back up the open project. Save JSON before starting a new document.","error");}
    finally{setNewDocumentBusy(false);}
  };
  const openShelfProject=(record:ShelfRecord)=>{
    if(workspaceMode==="editor") setActiveMobileTab("layers");
    setPortableDemo("local-work");setShowDemos(false);
    applyProjectData(record.data,`Opened “${record.name}”.`);
  };
  const pngForZone = useRef<{id:string;source:FrameSource}|null>(null);
  const [pendingStill,setPendingStill] = useState<{id:string;source:FrameSource}|null>(null);
  const [stillColor,setStillColor] = useState("#080b11");
  const [stillBusy,setStillBusy] = useState(false);
  const zoneImportSession=useRef(0);
  useEffect(()=>{zoneImportSession.current++;setPendingStill(null);pngForZone.current=null;},[demoLink]);
  const applyStillTreatment=async(treatment:StillTreatment)=>{
    const pending=pngForZone.current;
    if(!pending||!zoneSettings[pending.id]||stillBusy)return;
    const session=zoneImportSession.current;
    const frames=[pending.source.frames[0]];
    setStillBusy(true);
    try{
      if(treatment!=="hold")frames.push(await makeStillContrast(frames[0],treatment,stillColor));
      if(zoneImportSession.current!==session||pngForZone.current!==pending)return;
      const source={...pending.source,kind:"images" as const,frames,frameDelaysMs:undefined,
        name:pending.source.name+(treatment==="hold"?"":treatment==="solid"?" + solid":" + inverse")};
      setFrameSources(prev=>({...prev,[source.id]:source}));
      setZoneSettings(prev=>{
        const zone=prev[pending.id];if(!zone)return prev;
        const optical=treatment==="hold"?{}:fitLiveZone(getEffectivePitchMm(zone),2,zone.windowWidth,"auto");
        return {...prev,[pending.id]:{...zone,...optical,sourceId:source.id,selectedFrameIndices:stillFrameOrder(treatment==="hold"?zone.frameCount:2,treatment)}};
      });
      setPendingStill(null);pngForZone.current=null;showStatus(treatment==="hold"?"Still added without changing the optical frame count.":"Added a two-frame reveal.");
    }catch(err){showStatus(err instanceof Error?err.message:"Could not prepare this still.","error");}
    finally{setStillBusy(false);}
  };

  const giveAngle = (zoneId: string, angle: number) => {
    if (!Number.isFinite(angle)) return;
    const a=angle*Math.PI/180;
    setZoneSettings(prev=>prev[zoneId]?{...prev,[zoneId]:{...prev[zoneId],revealDirection:{angle,dx:Math.cos(a),dy:Math.sin(a)}}}:prev);
  };
  const addReference = async (part: ReferencePart) => {
    const ns="http://www.w3.org/2000/svg";
    const seed=svgContent || `<svg xmlns="${ns}" viewBox="0 0 ${printSpec.widthMm} ${printSpec.heightMm}"></svg>`;
    const doc = new DOMParser().parseFromString(seed,"image/svg+xml");
    const root=doc.documentElement;
    if(root.localName!=="svg")throw new Error("Open a valid SVG canvas first.");
    const [x,y,w,h]=(root.getAttribute("viewBox")||"0 0 400 400").split(/[\s,]+/).map(Number);
    if(!Number.isFinite(w/h)||w<=0||h<=0)throw new Error("The artwork canvas is missing a usable size.");
    const n=part.name.trim()||"Freeform zone";
    const editing=editArtId&&editorArt.find(l=>l.id===editArtId);
    if(editing || (part.photo&&(part.side==="top"||(part.side==="bottom"&&part.wholeRear))&&part.points.length<3)){
      if(!part.photo || part.side==="guide")throw new Error("Choose an image and a destination.");
      const layers=[...editorArt], sides:ArtSide[]=[part.side];
      const layer:EditorArtLayer={id:editing?editing.id:crypto.randomUUID(),name:part.name.trim()||part.fileName||"Placed image",side:part.side,
        photo:part.photo,x:part.x,y:part.y,scale:part.scale,rotation:part.rotation,hidden:editing?editing.hidden:false,
        baked:!!editing&&editing.baked&&editing.photo===part.photo};
      if(editing){layers[layers.indexOf(editing)]=layer;sides.push(editing.side);}
      else {
        layers.push(layer);
        if(part.bothPlanes){const other=part.side==="top"?"bottom":"top";layers.push({...layer,id:crypto.randomUUID(),side:other});sides.push(other);}
      }
      await writeEditorArt(root,layers,sides);
      const raw=new XMLSerializer().serializeToString(doc);
      setSvgContent(raw);setOriginalSvgContent(raw);
      if(!svgContent)setCommonAnchor({x:x+w/2,y:y+h/2});
      setEditArtId(null);setShowReferenceStudio(false);setWorkspaceMode("editor");setActiveMobileTab("layers");
      showStatus(editing?"Artwork layer updated.":"Placed in Art & References.","success");
      return;
    }
    const insertZone=part.points.length>=3||part.side==="bottom"&&!part.wholeRear&&!selectedZoneId;
    let zid=selectedZoneId;
    if(insertZone){
      const polygon=doc.createElementNS(ns,"polygon");
      zid=`freeform-${crypto.randomUUID()}`;
      polygon.setAttribute("id",zid); polygon.setAttribute("data-zone-id",zid);
      polygon.setAttribute("fill","#42b1b4");polygon.setAttribute("fill-opacity",".28");
      polygon.setAttribute("stroke","#70e2e9");polygon.setAttribute("stroke-width",String(w/350));
      const pts=part.points.length>=3?part.points:[[0,0],[1,0],[1,1],[0,1]];
      polygon.setAttribute("points",pts.map(([u,v])=>`${(x+u*w).toFixed(3)},${(y+v*h).toFixed(3)}`).join(" "));
      root.append(polygon);
    }
    let source: FrameSource | null=null;
    if(part.photo&&part.side!=="guide"){
      const c=document.createElement("canvas");
      const f=1200/Math.max(w,h);c.width=Math.max(1,Math.round(w*f));c.height=Math.max(1,Math.round(h*f));
      const ctx=c.getContext("2d")!;
      if(part.side==="top"){
        await writeEditorArt(root,[...editorArt,{id:crypto.randomUUID(),name:part.name.trim()||part.fileName||"Front artwork",
          side:"top",photo:part.photo,x:part.x,y:part.y,scale:part.scale,rotation:part.rotation,hidden:false}],["top"]);
      }else if(zid){
        const im=await loadReference(part.photo);
        placeReference(ctx,im,c.width,c.height,part);
        const data=c.toDataURL("image/webp",.9);
        const animated=part.animation?.frames??[];
        const frames=[data];
        for(const image of animated.slice(1)){
          ctx.clearRect(0,0,c.width,c.height);
          placeReference(ctx,await loadReference(image),c.width,c.height,part);
          frames.push(c.toDataURL("image/webp",.85));
        }
        source={id:`reference-${crypto.randomUUID()}`,name:n+" rear artwork",kind:frames.length>1?"gif":"images",width:c.width,height:c.height,frames,
          frameDelaysMs:part.animation?.delaysMs,createdAt:new Date().toISOString()};
      }
    }
    const raw = new XMLSerializer().serializeToString(doc);
    const {zones:nextZones,instrumentedSvgContent}=instrumentSVG(raw);
    if(insertZone&&!nextZones.some(z=>z.id===zid))throw new Error("The outline couldn’t be turned into a zone.");
    const freshSettings={...zoneSettings};
    if(insertZone&&zid){
      const a=(Number.isFinite(part.angle)?part.angle:0)*Math.PI/180;
      const pitch=Math.max(.5,Math.min(30,part.pitch||6));
      freshSettings[zid]={zoneId:zid,originalId:zid,tagName:"polygon",zoneName:n,
        frameCount:Math.max(2,Math.min(16,Math.round(part.frames||6))),
        revealDirection:{angle:part.angle||0,dx:Math.cos(a),dy:Math.sin(a)},phase:0,
        slitPitchMm:pitch,windowWidth:Math.max(.05,Math.min(pitch*.95,part.width||.85)),
        zOrder:Math.max(0,...(Object.values(zoneSettings) as ZoneSettings[]).map(z=>z.zOrder??0))+1,
        lockToCommonAnchor:true,notes:"Hand-traced from Freeform & Reference."};
    }
    if(source&&zid&&freshSettings[zid]){
      const z=freshSettings[zid];
      freshSettings[zid]={...z,sourceId:source.id,lockToCommonAnchor:true,frameTransform:{...DEFAULT_FRAME_TRANSFORM,
        offsetXMm:(x+w/2-(svgContent?commonAnchor.x:x+w/2))*Math.min(printSpec.widthMm/w,printSpec.heightMm/h),
        offsetYMm:(y+h/2-(svgContent?commonAnchor.y:y+h/2))*Math.min(printSpec.widthMm/w,printSpec.heightMm/h)
      },selectedFrameIndices:sourceFrameRange(0,source.frames.length-1,z.frameCount,source.frames.length)};
      const src=source;setFrameSources(prev=>({...prev,[src.id]:src}));
    }
    setSvgContent(instrumentedSvgContent);setOriginalSvgContent(raw);setZones(nextZones);setZoneSettings(freshSettings);
    if(zid)setSelectedZoneId(zid);
    if(!svgContent)setCommonAnchor({x:x+w/2,y:y+h/2});
    setShowReferenceStudio(false);setWorkspaceMode("editor");setActiveMobileTab(insertZone||source?"layers":"canvas");
    showStatus(insertZone?`Added "${n}" zone.`:part.wholeRear?"Rear canvas artwork placed. Existing zones were kept.":"Reference placed.", "success");
  };

  const toggleEditorArt=async (layer:EditorArtLayer)=>{
    if(artBusy||showReferenceStudio)return;
    setArtBusy(true);
    try{
      const doc=new DOMParser().parseFromString(svgContent,"image/svg+xml");
      await writeEditorArt(doc.documentElement,editorArt.map(l=>l.id===layer.id?{...l,hidden:!l.hidden}:l),[layer.side]);
      const raw=new XMLSerializer().serializeToString(doc);
      setSvgContent(raw);setOriginalSvgContent(raw);
    }catch(e){showStatus(e instanceof Error?e.message:"Couldn’t update artwork.","error");}
    finally{setArtBusy(false);}
  };

  // Auto-persist session to localStorage (gracefully handles large base64 GIF quota limits)
  useEffect(() => {
    if (!svgContent || explicitDemo) return;
    try {
      const snap = buildCurrentProjectSnapshot();
      localStorage.setItem("inthebox_v2_project", JSON.stringify(snap));
      setLocalSave("saved");
    } catch {
      setLocalSave("failed");
    }
  }, [
    explicitDemo,
    projectName,
    fileName,
    svgContent,
    originalSvgContent,
    zones,
    zoneSettings,
    printSpec,
    commonAnchor,
    frameSources,
    viewerPaths,
    gridPose3D,
    savedGridPoses,
    walkaroundStudio,
  ]);

  const handleToggleZoneVisibility = (zoneId: string) => {
    setHiddenZoneIds((prev) => ({ ...prev, [zoneId]: !prev[zoneId] }));
  };

  const handleToggleSoloZone = (zoneId: string) => {
    setSoloZoneId((prev) => (prev === zoneId ? null : zoneId));
  };

  const handleToggleMuteZone = (zoneId: string) => {
    setZoneSettings((prev) => {
      const existing = prev[zoneId];
      if (!existing) return prev;
      return {
        ...prev,
        [zoneId]: { ...existing, muted: !existing.muted },
      };
    });
  };

  const handleUpdateZoneSettings = (updated: ZoneSettings) => {
    setZoneSettings((prev) => ({
      ...prev,
      [updated.zoneId]: updated,
    }));
  };

  const applyBoundarySvg=(svg:string)=>{setSvgContent(svg);setOriginalSvgContent(svg);};
  const startEditorPlacement=()=>{
    if(!svgContent||!selectedZoneId)return;
    const g=extractAllZoneGeometriesMm(svgContent,computeSheetLayout(svgContent,printSpec))[selectedZoneId];
    if(!g)return;
    editorBasis.current=beginBoundaryPlacement(svgContent,selectedZoneId,g);
    setEditorPlacement(NEUTRAL_BOUNDARY);setEditorTools("placement");setShowLayerPlacement(true);
  };
  useEffect(()=>{
    if(workspaceMode==="editor"&&editorTools==="placement"&&editorBasis.current?.zoneId!==selectedZoneId)startEditorPlacement();
  },[workspaceMode,editorTools,selectedZoneId]);
  const editPlacement2D=(p:BoundaryPlacement)=>{
    if(!svgContent||!editorBasis.current||editorBasis.current.zoneId!==selectedZoneId)return;
    try{applyBoundarySvg(editNativeBoundary(svgContent,computeSheetLayout(svgContent,printSpec),editorBasis.current,p));setEditorPlacement(p);}
    catch(e){showStatus(e instanceof Error?e.message:"Could not move that zone.","error");}
  };
  const importZoneGifRef=useRef<HTMLInputElement|null>(null);
  const gifTarget=useRef<string|null>(null);
  const openZoneGif=(id:string)=>{gifTarget.current=id;importZoneGifRef.current?.click();};
  const [zoneGif,setZoneGif]=useState<{file:File;id:string;session:number}|null>(null);
  useEffect(()=>setZoneGif(null),[demoLink]);
  const assignZoneSource=(decoded:FrameSource,id:string,session:number)=>{
    if(session!==zoneImportSession.current||!zoneSettings[id])return;
    if(decoded.kind!=="gif"&&decoded.frames.length===1){
      const next={id,source:decoded};pngForZone.current=next;setPendingStill(next);return;
    }
    if(!decoded.frames.length)throw new Error("No readable frames.");
    setFrameSources(prev=>({...prev,[decoded.id]:decoded}));
    setZoneSettings(prev=>{
      const zone=prev[id];if(!zone)return prev;
      const fit=fitLiveZone(getEffectivePitchMm(zone),Math.min(zone.frameCount,decoded.frames.length),zone.windowWidth,"auto");
      return {...prev,[id]:{...zone,...fit,sourceId:decoded.id,
        selectedFrameIndices:sourceFrameRange(0,decoded.frames.length-1,fit.frameCount,decoded.frames.length)}};
    });
    showStatus(`Imported ${decoded.frames.length} source frame${decoded.frames.length===1?"":"s"}.`,"success");
  };
  const handleZoneGif=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const files=Array.from<File>(e.currentTarget.files??[]),id=gifTarget.current;
    e.currentTarget.value="";
    if(!files.length||!id||!zoneSettings[id])return;
    const session=zoneImportSession.current;
    if(files.length===1&&isGifFile(files[0])){setZoneGif({file:files[0],id,session});return;}
    try{assignZoneSource(await loadFilesToFrameSource(files),id,session);}
    catch(err){showStatus(err instanceof Error?err.message:"Could not read that artwork.","error");}
  };

  const handleAddFrameSource = (source: FrameSource) => {
    setFrameSources((prev) => ({
      ...prev,
      [source.id]: source,
    }));
  };

  // Duplicate zone (clones SVG element + settings with slightly shifted zOrder!)
  const handleDuplicateZone = (zoneId: string) => {
    if (!svgContent) return;
    const origSettings = zoneSettings[zoneId];
    if (!origSettings) return;
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgContent, "image/svg+xml");
      const targetEl = doc.querySelector(`[data-zone-id="${zoneId}"]`);
      if (!targetEl || !targetEl.parentNode) return;

      const newId = `zone-dup-${Date.now()}`;
      const cloneEl = targetEl.cloneNode(true) as Element;
      cloneEl.setAttribute("data-zone-id", newId);
      cloneEl.removeAttribute("id");
      targetEl.parentNode.appendChild(cloneEl);

      const updatedSvg = new XMLSerializer().serializeToString(doc);
      const maxZ = Math.max(0, ...(Object.values(zoneSettings) as ZoneSettings[]).map((s) => s.zOrder ?? 0));

      const newZone: SVGZoneInfo = {
        id: newId,
        tagName: origSettings.tagName,
        originalId: null,
        defaultName: `${origSettings.zoneName} Copy`,
      };
      const newSettings: ZoneSettings = {
        ...origSettings,
        zoneId: newId,
        originalId: null,
        zoneName: `${origSettings.zoneName} Copy`,
        zOrder: maxZ + 1,
        frameTransform: origSettings.frameTransform ? { ...origSettings.frameTransform } : { ...DEFAULT_FRAME_TRANSFORM },
        palette: origSettings.palette ? { ...origSettings.palette } : { ...DEFAULT_ZONE_PALETTE },
        selectedFrameIndices: origSettings.selectedFrameIndices ? [...origSettings.selectedFrameIndices] : undefined,
      };

      setSvgContent(updatedSvg);
      setOriginalSvgContent(updatedSvg);
      setZones((prev) => [...prev, newZone]);
      setZoneSettings((prev) => ({ ...prev, [newId]: newSettings }));
      setSelectedZoneId(newId);
      showStatus(`Duplicated "${origSettings.zoneName}" on top of overlap stack.`, "success");
    } catch (err: any) {
      showStatus(`Duplicate failed: ${err?.message}`, "error");
    }
  };

  // Explicit overlap order Up / Down
  const handleMoveZoneOrder = (zoneId: string, direction: "up" | "down") => {
    const activeOrdered = [...zones]
      .filter((z) => !isBackgroundCanvasRect(z, zoneSettings[z.id]))
      .sort((a, b) => (zoneSettings[a.id]?.zOrder ?? 0) - (zoneSettings[b.id]?.zOrder ?? 0));

    const idx = activeOrdered.findIndex((z) => z.id === zoneId);
    if (idx < 0) return;
    const swapIdx = direction === "up" ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= activeOrdered.length) return;

    const reordered = [...activeOrdered];
    const tmp = reordered[idx];
    reordered[idx] = reordered[swapIdx];
    reordered[swapIdx] = tmp;

    setZoneSettings((prev) => {
      const next = { ...prev };
      reordered.forEach((z, newOrder) => {
        if (next[z.id]) {
          next[z.id] = { ...next[z.id], zOrder: newOrder };
        }
      });
      return next;
    });
  };

  // Load SVG vector template
  const loadTemplate = (index: number) => {
    try {
      const template = SAMPLE_SVGS[index];
      const result = instrumentSVG(template.content);
      const defaults = createDefaultSettingsForZones(result.zones);
      const vb = parseSvgViewBox(result.instrumentedSvgContent);

      applyProjectData(
        {
          schemaVersion: CURRENT_SCHEMA_VERSION,
          projectName: template.name,
          fileName: `${template.name.toLowerCase().replace(/\s+/g, "-")}.svg`,
          svgContent: result.instrumentedSvgContent,
          originalSvgContent: template.content,
          zones: result.zones,
          settings: defaults,
          updatedAt: new Date().toISOString(),
          printSpec: { ...DEFAULT_PRINT_SPEC },
          commonAnchor: { x: vb.minX + vb.vbWidth / 2, y: vb.minY + vb.vbHeight / 2 },
          frameSources: {},
          viewerPaths: DEFAULT_VIEWER_PATHS.map((p) => ({
            ...p,
            waypoints: p.waypoints.map((w) => ({ ...w })),
          })),
          gridPose3D: { ...DEFAULT_GRID_POSE_3D },
          savedGridPoses: DEFAULT_SAVED_GRID_POSES.map((p) => ({ ...p, pose: { ...p.pose } })),
        },
        `Template "${template.name}" loaded!`
      );
    } catch (err: any) {
      showStatus(err.message || "Error loading template", "error");
    }
  };

  // Load built-in multi-zone workbench fixtures
  const handleLoadFixture = (fixtureId: "motion-fossils" | "butterfly-4zone" | "external-example") => {
    try {
      if (fixtureId === "motion-fossils") {
        const proj = buildMotionFossilsFixture();
        applyProjectData(proj, "Loaded Motion Fossils (3-Zone GIF fixture with 6 poses each).");
      } else if (fixtureId === "butterfly-4zone") {
        const proj = buildFourZoneButterflyFixture();
        applyProjectData(proj, "Loaded 4-Zone Monarch Butterfly with Fixed Body anchor.");
      } else {
        const res = validateAndMigrateProjectJson(
          externalProjectExample,
          "external-project-example.json"
        );
        if (!res.ok || !res.project) {
          setImportErrorReport({ fileName: "external-project-example.json", errors: res.errors });
          return;
        }
        applyProjectData(res.project, "Loaded v2.0 External Collaborator JSON Example!");
      }
    } catch (err: any) {
      showStatus(`Failed to load fixture: ${err?.message}`, "error");
    }
  };

  // Handle uploaded SVG file (or raster redirect to tracer)
  const changeSquareFrame=(spec:SquareFrameSpec)=>{
    try{
      if(squareSpec&&svgContent&&["widthMm","heightMm","rows","columns","ribMm"].every(k=>squareSpec[k as keyof SquareFrameSpec]===spec[k as keyof SquareFrameSpec])){
        const gap=Math.max(1,Math.min(200,spec.gapMm));
        if(!Number.isFinite(gap)||gap===squareSpec.gapMm)return;
        const data=[spec.widthMm,spec.heightMm,gap,spec.rows,spec.columns,spec.ribMm].join(",");
        const updateMeta=(text:string)=>text.replace(/data-square-layout="[^"]*"/,`data-square-layout="${data}"`);
        setSvgContent(updateMeta(svgContent));setOriginalSvgContent(updateMeta(originalSvgContent));
        setPrintSpec(old=>({...old,plateGapMm:gap}));
        setGridPose3D(old=>({...old,gapMm:gap}));
        setViewerPaths(old=>old.map(path=>path.id==="measured-square-sweep"&&path.waypoints.length===2&&
          path.waypoints[0].xMm===0&&path.waypoints[0].yMm===0&&path.waypoints[1].xMm===0&&Math.abs(path.waypoints[1].yMm-squareTravelMm(4.8,4,squareSpec.gapMm)*3)<.1?
          {...path,waypoints:[{xMm:0,yMm:0},{xMm:0,yMm:squareTravelMm(4.8,4,gap)*3}]}:path));
        return;
      }
      const next=makeMeasuredFrame(spec,buildCurrentProjectSnapshot());
      const selected=selectedZoneId;
      applyProjectData(next);
      if(selected&&next.settings[selected])setSelectedZoneId(selected);
    }catch(err){showStatus(err instanceof Error?err.message:"Invalid square frame dimensions.","error");}
  };
  const addCurves=(source:string,name:string)=>{
    const active=svgContent??"";
    const freeStart=zones.length===0&&active.includes('data-editor-layout="freeform"')&&!active.includes('data-editor-rear-art=');
    const added=appendCurveArtwork(freeStart?"":active,source,name,freeStart?undefined:{x:0,y:0,width:printSpec.widthMm,height:printSpec.heightMm});
    const marker=(text:string)=>freeStart?text.replace("<svg ",'<svg data-editor-layout="freeform" '):text;
    const fresh=createDefaultSettingsForZones(added.zones,zoneSettings);
    const last=Math.max(-1,...(Object.values(zoneSettings) as ZoneSettings[]).map(z=>z.zOrder??0));
    for(const [i,id] of added.addedIds.entries()){
      fresh[id]={...fresh[id],zoneName:name+(added.addedIds.length>1?` ${i+1}`:""),zOrder:last+i+1,notes:"Added with Start Here. Original project layers were kept."};
    }
    setSvgContent(marker(added.instrumentedSvgContent));setOriginalSvgContent(marker(added.raw));setZones(added.zones);setZoneSettings(fresh);
    if(freeStart)setPrintSpec(prev=>({...prev,heightMm:Math.max(15,Math.min(2000,prev.widthMm*added.bounds.height/added.bounds.width))}));
    if(!active||freeStart)setCommonAnchor({x:added.bounds.x+added.bounds.width/2,y:added.bounds.y+added.bounds.height/2});
    setSelectedZoneId(added.addedIds[0]);setWorkspaceMode("editor");setActiveMobileTab("layers");
    showStatus(`Added ${added.addedIds.length} editable ${added.addedIds.length===1?"zone":"zones"}. Existing layers kept.`,"success");
  };
  const handleSvgUpload = (file: File) => {
    if (/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name) || (file.type.startsWith("image/")&&file.type!=="image/svg+xml"&&!/\.svg$/i.test(file.name))) {
      setDroppedImageFile(file);
      setIsImageTracerOpen(true);
      showStatus("Raster file detected. Opening vector outline tracer...", "info");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      try {
        addCurves(text,file.name.replace(/\.[^/.]+$/,""));
      } catch (err: any) {
        showStatus(`Parsing failed: ${err.message || "Invalid SVG file"}`, "error");
      }
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".svg")) {
        handleSvgUpload(file);
      } else if (lower.endsWith(".json")) {
        loadProjectFromFile(file);
      } else if (/\.(jpe?g|png|webp|gif|bmp)$/i.test(lower) || file.type.startsWith("image/")) {
        setDroppedImageFile(file);
        setIsImageTracerOpen(true);
        showStatus("Image dropped. Opening vectorizer...", "info");
      } else {
        showStatus("Unsupported file. Drop an SVG, image, or v1/v2 project JSON.", "error");
      }
    }
  };

  // Save full v2.0 project JSON
  const handleSaveProject = () => {
    try {
      const projectData = buildCurrentProjectSnapshot();
      const jsonString = JSON.stringify(projectData, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      const safeProjectName = printProjectSlug(projectData.projectName);
      link.href = url;
      link.download = `inthebox-v2-${safeProjectName}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showStatus("Exported versioned v2.0 project JSON (zones, frames, routes, grid pose)!", "success");
    } catch (err: any) {
      showStatus(`Save failed: ${err.message}`, "error");
    }
  };

  const handleLoadProjectClick = () => jsonFileInputRef.current?.click();

  const handleJsonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      loadProjectFromFile(e.target.files[0]);
      e.target.value = "";
    }
  };

  // Validate & import v1.0 / v2.0 JSON WITHOUT replacing current open project on error!
  const loadProjectFromFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (syntaxErr: any) {
        setImportErrorReport({
          fileName: file.name,
          errors: [`Invalid JSON syntax: ${syntaxErr?.message || "Could not parse JSON file."}`],
        });
        showStatus(`Import rejected for "${file.name}" — current project kept intact.`, "error");
        return;
      }

      const validation = validateAndMigrateProjectJson(parsed, file.name);
      if (!validation.ok || !validation.project) {
        setImportErrorReport({
          fileName: file.name,
          errors: validation.errors,
        });
        showStatus(
          `Validation failed (${validation.errors.length} issue${
            validation.errors.length > 1 ? "s" : ""
          }) — open project was NOT replaced.`,
          "error"
        );
        return;
      }

      const verTag =
        validation.migratedFromVersion === "1.0" ? " (migrated from v1.0)" : " (v2.0)";
      applyProjectData(
        validation.project,
        `Loaded "${validation.project.projectName}"${verTag}!`
      );
    };
    reader.readAsText(file);
  };

  const handleResetSettings = () => {
    const defaults = createDefaultSettingsForZones(zones);
    setZoneSettings(defaults);
    setSoloZoneId(null);
    showStatus("Reverted zone settings to clean baseline.", "info");
  };

  const activeZoneInfo = selectedZoneId
    ? zones.find((z) => z.id === selectedZoneId) || null
    : null;

  const handleVectorGenerated = (tracedSvg: string, trackedFileName: string) => {
    try {
      addCurves(tracedSvg,trackedFileName.replace(/\.[^/.]+$/,"").replace("-traced","")+" trace");
      return true;
    } catch (err: any) {
      showStatus(`Failed to parse traced curves: ${err.message}`, "error");
      return false;
    }
  };

  const handleAddTracedPath = (pathD: string, colorHex: string, colorName: string, width:number,height:number): string => {
    try {
      const parser = new DOMParser();
      const activeSvg =
        svgContent && svgContent.trim() !== ""
          ? svgContent
          : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${printSpec.widthMm} ${printSpec.heightMm}"></svg>`;

      const doc = parser.parseFromString(activeSvg, "image/svg+xml");
      const svgElement = doc.querySelector("svg");
      if (!svgElement) throw new Error("Target parent SVG element not found.");

      const zoneId = `zone-color-${Date.now()}-${zones.length}`;
      const uniqueName = `${colorName} Region #${zones.length + 1}`;

      const pathEl = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      pathEl.setAttribute("d", pathD);
      fitTracedPath(pathEl,width,height,activeSvg);
      pathEl.setAttribute("fill", `${colorHex}50`);
      pathEl.setAttribute("stroke", colorHex);
      pathEl.setAttribute("stroke-width", "2");
      pathEl.setAttribute("data-zone-id", zoneId);
      pathEl.setAttribute("role", "button");
      svgElement.appendChild(pathEl);

      const updatedSvgText = new XMLSerializer().serializeToString(doc);
      const maxZ = Math.max(-1, ...(Object.values(zoneSettings) as ZoneSettings[]).map((s) => s.zOrder ?? 0));

      const newZone: SVGZoneInfo = {
        id: zoneId,
        tagName: "path",
        originalId: null,
        defaultName: uniqueName,
      };
      const newSetting: ZoneSettings = {
        zoneId,
        tagName: "path",
        originalId: null,
        zoneName: uniqueName,
        frameCount: 6,
        windowWidth: 1.0,
        slitPitchMm: null,
        phase: 0,
        revealDirection: { dx: 1.0, dy: 0.0, angle: 0 },
        sourceId: null,
        lockToCommonAnchor: true,
        frameTransform: { ...DEFAULT_FRAME_TRANSFORM },
        palette: { ...DEFAULT_ZONE_PALETTE },
        zOrder: maxZ + 1,
        muted: false,
        isStatic: false,
        notes: `Color-traced ${colorHex} (${colorName})`,
      };

      setSvgContent(updatedSvgText);
      setOriginalSvgContent(updatedSvgText);
      setZones((prev) => [...prev, newZone]);
      setZoneSettings((prev) => ({ ...prev, [zoneId]: newSetting }));
      setSelectedZoneId(zoneId);
      if(!svgContent)setCommonAnchor({x:printSpec.widthMm/2,y:printSpec.heightMm/2});
      setWorkspaceMode("editor");setActiveMobileTab("layers");
      showStatus(`Added ${uniqueName} vector zone!`, "success");
      return zoneId;
    } catch (err: any) {
      showStatus(`Color trace layer failed: ${err.message}`, "error");
      return "";
    }
  };

  const handleUpdateTracedPath = (zoneId: string, updatedName: string, updatedColorHex: string) => {
    try {
      if (!svgContent) return;
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgContent, "image/svg+xml");
      const pathEl = doc.querySelector(`[data-zone-id="${zoneId}"]`);
      if (pathEl) {
        pathEl.setAttribute("fill", `${updatedColorHex}50`);
        pathEl.setAttribute("stroke", updatedColorHex);
      }
      const updatedSvgText = new XMLSerializer().serializeToString(doc);
      setSvgContent(updatedSvgText);
      setOriginalSvgContent(updatedSvgText);
      setZones((prev) => prev.map((z) => (z.id === zoneId ? { ...z, defaultName: updatedName } : z)));
      setZoneSettings((prev) => {
        const existing = prev[zoneId];
        if (!existing) return prev;
        return {
          ...prev,
          [zoneId]: { ...existing, zoneName: updatedName },
        };
      });
    } catch (err) {
      console.error("Failed to update traced path:", err);
    }
  };

  const handleRemoveTracedPath = (zoneId: string) => {
    try {
      if (!svgContent) return;
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgContent, "image/svg+xml");
      const pathEl = doc.querySelector(`[data-zone-id="${zoneId}"]`);
      if (pathEl) pathEl.remove();
      const updatedSvgText = new XMLSerializer().serializeToString(doc);
      setSvgContent(updatedSvgText);
      setOriginalSvgContent(updatedSvgText);
      setZones((prev) => prev.filter((z) => z.id !== zoneId));
      setZoneSettings((prev) => {
        const copy = { ...prev };
        delete copy[zoneId];
        return copy;
      });
      setSelectedZoneId((prev) => (prev === zoneId ? null : prev));
    } catch (err) {
      console.error("Failed to remove traced path:", err);
    }
  };

  // Single-zone quick mask exports wired to the unified interlaceEngine (matching physical mm!)
  const downloadPrintPair=async()=>{
    if(quickPrintLock.current||loadingProject)return;
    if(!svgContent||!zones.length){showStatus("Load an artwork before printing.","info");return;}
    quickPrintLock.current=true;setQuickPrintBusy(true);setIsExportPreviewOpen(true);
    try{
      const snapshot=buildCurrentProjectSnapshot();
      const blob=await makePrintPackage(snapshot);
      const url=URL.createObjectURL(blob), link=document.createElement("a");
      link.href=url;link.download=`${printProjectSlug(snapshot.projectName)}-print-layers.zip`;
      document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),15000);
      showStatus("Matched top and bottom print files downloaded.","success");
    }catch(e){showStatus(e instanceof Error?e.message:"Could not build the print package.","error");}
    finally{quickPrintLock.current=false;setQuickPrintBusy(false);}
  };

  const handleExportSingleZoneMask = (mode: "standard" | "cricut") => {
    if (!selectedZoneId || !zoneSettings[selectedZoneId]) {
      showStatus("Select a zone first.", "error");
      return;
    }
    const targetZone = zones.find((z) => z.id === selectedZoneId);
    if (!targetZone) return;
    try {
      const { svg } = buildTopMaskSvgString({
        projectName: `${projectName}-${zoneSettings[selectedZoneId].zoneName}`,
        svgContent,
        zones: [targetZone],
        zoneSettings,
        printSpec,
        commonAnchor,
        mode,
        cutStyle: slicingMode === "cutting" ? "slits" : "bars",
      });
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const cleanName = zoneSettings[selectedZoneId].zoneName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      link.href = url;
      link.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${cleanName}-mask-${mode}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showStatus(`Exported ${mode.toUpperCase()} top mask SVG for "${zoneSettings[selectedZoneId].zoneName}".`, "success");
    } catch (err: any) {
      showStatus(`Mask export failed: ${err?.message}`, "error");
    }
  };

  const projectCards:ProjectCard[]=[
    ...savedProjects.map(r=>({...r,active:!explicitDemo&&projectName===r.name,open:()=>openShelfProject(r)})),
    ...DEMOS.map(d=>({...d,count:d.id==="first-step"?4:d.id==="undertow-smile"?2:d.id==="bone-current-living"?8:d.id==="pond-watch"?5:d.id==="while-the-cat-looks-away"?4:d.id==="what-the-dark-grows"?9:["measured-square-frame","living-circuit","all-black-154-squares","split-smile-neon","otb-threshold","the-dark-moves-with-you"].includes(d.id)?154:projectCounts[d.id as keyof typeof projectCounts],thumbnail:d.id==="first-step"||d.id==="undertow-smile"?`./first-step/${d.id}.svg`:d.id==="bone-current-living"?"./bone-current-living-thumb.webp":projectThumbnails[`./assets/project-thumbs/${d.id==="measured-square-frame"?"signal-pixels":d.id}.webp`],active:demoLink===d.id,
      open:()=>{if(portableDemo!==d.id){setPortableDemo(d.id);}setShowDemos(false);}})),
    {id:"butterfly-4zone",name:"4-zone butterfly",count:4,thumbnail:projectThumbnails["./assets/project-thumbs/butterfly-4zone.webp"],open:()=>{handleLoadFixture("butterfly-4zone");setShowDemos(false);}},
    {id:"motion-fossils",name:"Motion Fossils",count:3,thumbnail:projectThumbnails["./assets/project-thumbs/motion-fossils.webp"],open:()=>{handleLoadFixture("motion-fossils");setShowDemos(false);}},
    {id:"external-example",name:"JSON example",count:projectCounts["external-example"],thumbnail:projectThumbnails["./assets/project-thumbs/external-example.webp"],open:()=>{handleLoadFixture("external-example");setShowDemos(false);}},
    ...SAMPLE_SVGS.map((t,i)=>({id:`template-${i}`,name:t.name,count:[6,9,4][i]??0,thumbnail:projectThumbnails[`./assets/project-thumbs/template-${i}.webp`],open:()=>{loadTemplate(i);setShowDemos(false);}})),
  ];
  const library=<ProjectLibrary cards={projectCards} onSave={()=>void saveActiveToLibrary()}/>;

  return (
    <div
      onPointerDownCapture={e=>{if((e.target as HTMLElement).closest?.('input[type="range"], [data-boundary-handle]')){history.current.gesture=true;history.current.captured=false;}}}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="flex flex-col h-dvh bg-black text-stone-300 font-mono tracking-tight antialiased select-none overflow-hidden bg-scanlines bg-grid-cyber bg-blend-soft-light"
    >
      {/* Status Toast */}
      {statusMessage && (
        <div className="fixed top-16 right-4 z-50 max-w-md shadow-2xl">
          <div
            className={`px-3.5 py-2.5 rounded border text-[11px] font-mono font-semibold flex items-center gap-2 ${
              statusMessage.type === "success"
                ? "bg-[#051a1d] text-[#00f0ff] border-[#00f0ff]/50"
                : statusMessage.type === "error"
                ? "bg-rose-950 text-rose-300 border-rose-500/50"
                : "bg-[#0d1424] text-sky-300 border-sky-500/40"
            }`}
          >
            <span>{statusMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main Workspace Header */}
      <header data-workbench-header className="relative box-divider-signal border-b border-[#262626] bg-black px-3 md:px-5 py-1.5 grid grid-cols-[auto_1fr] sm:flex sm:h-14 items-center justify-between gap-1.5 sm:gap-2 shrink-0 z-30">
        <div className="col-span-2 flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <CruciformIcon className="w-5 h-5 flex-shrink-0" glow />
            <h1 className="box-brand-type hidden lg:inline text-xs font-bold tracking-widest text-[#00f0ff] font-mono">
              [INTHE] BOX
            </h1>
          </div>

          <input
            id="project-name-input"
            aria-label="Artwork name"
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="bg-transparent border-b border-transparent hover:border-[#262626] focus:border-[#00f0ff]/50 text-[11px] font-mono font-bold text-[#00f0ff] focus:outline-none px-1 min-w-0 w-full sm:w-36 lg:w-44 truncate uppercase tracking-wider"
            placeholder="Artwork Name"
          />
          <div role="group" aria-label="Edit history" className="ml-auto flex shrink-0 items-center gap-1">
            <button type="button" title="Undo (Ctrl or ⌘ Z)" aria-label="Undo" disabled={!historyAvailable.undo} onClick={()=>stepHistory()} className="grid min-h-7 min-w-8 place-items-center rounded border border-slate-700 text-cyan-100 disabled:opacity-35"><Undo2 size={15}/></button>
            <button type="button" title="Redo (Ctrl or ⌘ Shift Z)" aria-label="Redo" disabled={!historyAvailable.redo} onClick={()=>stepHistory(true)} className="grid min-h-7 min-w-8 place-items-center rounded border border-slate-700 text-cyan-100 disabled:opacity-35"><Redo2 size={15}/></button>
          </div>
        </div>

        {/* Center Workbench Mode Switcher: Editor | Viewer Path | 3D Walkaround */}
        <div className="flex items-center bg-[#0d0d0d] border border-[#262626] rounded p-0.5 gap-0.5 shrink-0">
          <button
            aria-label="Editor"
            title="Editor"
            aria-pressed={workspaceMode === "editor"}
            onClick={() => setWorkspaceMode("editor")}
            className={`px-2.5 py-1.5 rounded text-[10px] font-mono font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors ${
              workspaceMode === "editor"
                ? "bg-[#00f0ff] text-black"
                : "text-stone-400 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">EDITOR</span>
          </button>
          <button
            aria-label="Navigation"
            title="Navigation · Viewer paths"
            aria-pressed={workspaceMode === "viewer-path"}
            onClick={() => setWorkspaceMode("viewer-path")}
            className={`px-2.5 py-1.5 rounded text-[10px] font-mono font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors ${
              workspaceMode === "viewer-path"
                ? "bg-[#00f0ff] text-black"
                : "text-stone-400 hover:text-white"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">NAVIGATION</span>
          </button>
          <button
            aria-label="3D Walkaround"
            title="3D Walkaround"
            aria-pressed={workspaceMode === "walkaround-3d"}
            onClick={() => setWorkspaceMode("walkaround-3d")}
            className={`px-2.5 py-1.5 rounded text-[10px] font-mono font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors ${
              workspaceMode === "walkaround-3d"
                ? "bg-[#ff007f] text-white"
                : "text-stone-400 hover:text-white"
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">3D WALKAROUND</span>
          </button>
        </div>

        {/* Right Actions: Guide, Load JSON, Save JSON, Print Export */}
        <div className="justify-self-end flex items-center gap-1.5 shrink-0">
          {workspaceMode==="editor"&&svgContent&&<button type="button" title="Draw poses" aria-label="Draw poses" data-signal="pink" className="box-console-action inline-flex min-h-7 shrink-0 items-center gap-1 border px-2 py-1" onClick={()=>{setWorkspaceMode("walkaround-3d");setOpenStudioDraw(n=>n+1);}}><Pencil className="size-3.5 shrink-0" aria-hidden="true"/><span className="hidden xl:inline">Draw poses</span></button>}
          <button
            onClick={() => setShowDemos(true)}
            title="Open project library" aria-label="Open project library"
            className="p-1.5 px-2 rounded border border-[#262626] bg-[#121212] text-stone-300 hover:text-white"
          ><Images className="w-3.5 h-3.5" /></button>
          <button
            onClick={() => setShowWelcome(true)}
            className="p-1.5 px-2 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-stone-300 text-[10px] flex items-center gap-1 font-bold font-mono cursor-pointer"
            title="Workbench Guide"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#00f0ff]" />
          </button>

          <button
            onClick={handleResetSettings}
            className="hidden xl:flex p-1.5 px-2 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-stone-300 text-[10px] items-center gap-1 font-bold font-mono cursor-pointer"
            title="Reset zone settings"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <input
            ref={jsonFileInputRef}
            type="file"
            accept=".json"
            onChange={handleJsonFileChange}
            className="hidden"
            id="project-json-uploader"
          />
          <button
            onClick={handleLoadProjectClick}
            className="p-1.5 px-2.5 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#262626] text-stone-300 hover:text-white flex items-center gap-1 text-[10px] font-bold font-mono cursor-pointer"
            title="Load v1.0 or v2.0 project JSON"
          >
            <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span className="hidden md:inline">LOAD JSON</span>
          </button>

          <button
            onClick={handleSaveProject}
            className="p-1.5 px-2.5 rounded bg-[#121212] hover:bg-[#1a1a1a] border border-[#00f0ff]/25 text-[#00f0ff] flex items-center gap-1 text-[10px] font-bold font-mono cursor-pointer"
            title="Save v2.0 project JSON"
          >
            <Download className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span className="hidden md:inline">SAVE JSON</span>
          </button>

          <button
            onClick={()=>void downloadPrintPair()} disabled={quickPrintBusy||loadingProject}
            className="p-1.5 px-3 rounded bg-[#00f0ff] hover:bg-[#00c8d6] text-black font-black flex items-center gap-1.5 text-[10px] font-mono cursor-pointer shadow-md"
            title="Make and download matched print files" aria-label="PRINT EXPORT"
          >
            <Eye className="w-3.5 h-3.5 text-black" />
            <span className="hidden sm:inline">PRINT EXPORT</span>
          </button>
        </div>
      </header>

      {showReferenceStudio && <ReferenceStudio aspect={(()=>{
        const vb=svgContent?.match(/viewBox=["']([^"']+)/)?.[1].split(/[\s,]+/).map(Number);
        return vb&&vb[2]>0&&vb[3]>0?vb[2]/vb[3]:printSpec.widthMm/printSpec.heightMm;
      })()}
        selected={selectedZoneId?zoneSettings[selectedZoneId]?.zoneName:undefined}
        onAngle={a=>{if(selectedZoneId)giveAngle(selectedZoneId,a);}}
        initial={editArtId&&editorArt.find(l=>l.id===editArtId)?artLayerPart(editorArt.find(l=>l.id===editArtId)!):undefined}
        onClose={()=>{setEditArtId(null);setShowReferenceStudio(false);}} onApply={addReference} />}
      {/* Mobile Subtask Tabs (Editor mode only) */}
      {workspaceMode === "editor" && (
        <div className="flex md:hidden bg-[#0c0c0c] border-b border-[#262626] shrink-0 z-20">
          {(["layers", "canvas", "properties"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => {setActiveMobileTab(tab);if(tab!=="layers"&&editorTools==="placement"){setEditorTools("composer");setShowLayerPlacement(false);}}}
              className={`flex-1 py-2.5 text-center text-[10px] font-mono font-bold uppercase tracking-widest border-b-2 ${
                activeMobileTab === tab
                  ? "border-[#00f0ff] text-[#00f0ff] bg-[#00f0ff]/5"
                  : "border-transparent text-stone-400"
              }`}
            >
              {tab === "layers" ? `ZONES (${zones.length})` : tab === "canvas" ? "CANVAS" : "COMPOSER"}
            </button>
          ))}
        </div>
      )}

      <input ref={importZoneGifRef} type="file" multiple accept="image/gif,image/png,image/jpeg,image/webp,.gif" className="hidden" onChange={handleZoneGif} aria-label="Upload image or GIF for active zone"/>
      {/* Main Content Area Switched by Workspace Mode */}
      {workspaceMode === "editor" && (
        <main className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 relative z-10">
          <div className={`${activeMobileTab === "layers" ? "flex" : "hidden md:flex"} flex-col min-h-0 max-md:h-[45%] max-md:overflow-auto shrink-0 w-full md:h-full md:w-80`}>
            {showLayerPlacement&&selectedZoneId&&zoneSettings[selectedZoneId]&&<div className="min-h-0 overflow-auto p-1.5 md:hidden">
              <button type="button" data-signal="cyan" className="box-console-action border p-1.5" onClick={()=>{setShowLayerPlacement(false);setEditorTools("composer")}}>← Back to layers</button>
              <ZonePlacementControls key={selectedZoneId} placement={editorPlacement} onPlace={editPlacement2D} s={zoneSettings[selectedZoneId]} onSettings={handleUpdateZoneSettings} clipped={false}/>
            </div>}
            <div className={`min-h-0 flex-1 ${showLayerPlacement&&selectedZoneId?"hidden md:block":""}`}>
            <ZoneListSidebar
              zones={zones}
              selectedZoneId={selectedZoneId}
              onSelectZone={setSelectedZoneId}
              zoneSettings={zoneSettings}
              onUploadSvg={handleSvgUpload}
              library={library}
              onNewDocument={newDocument}
              onOpenReference={()=>{setEditArtId(null);setShowReferenceStudio(true);}}
              artLayers={editorArt}
              artBusy={artBusy}
              onEditArt={layer=>{setEditArtId(layer.id);setShowReferenceStudio(true);}}
              onToggleArt={toggleEditorArt}
              onReshape={selectedZoneId&&!selectedZoneId.startsWith("square-")?startEditorPlacement:undefined}
              onOpenImageTracer={() => {
                setDroppedImageFile(null);
                setIsImageTracerOpen(true);
              }}
              onOpenColorTracer={()=>setIsColorTracerOpen(true)}
              hiddenZoneIds={hiddenZoneIds}
              onToggleZoneVisibility={handleToggleZoneVisibility}
              soloZoneId={soloZoneId}
              onToggleSoloZone={handleToggleSoloZone}
              onToggleMuteZone={handleToggleMuteZone}
              onDuplicateZone={selectedZoneId?.startsWith("square-")?undefined:handleDuplicateZone}
              onMoveZoneOrder={handleMoveZoneOrder}
              conflicts={maskConflicts}
            />
            </div>
          </div>

          <div className={`flex min-h-0 flex-1 flex-col p-1 md:p-3 bg-[#050505] overflow-hidden max-md:order-3`}>
            <SvgCanvas
              svgContent={svgContent}
              zones={zones}
              selectedZoneId={selectedZoneId}
              onEditZone={editZoneOptics}
              onSelectZone={(zoneId) => {
                setSelectedZoneId(zoneId);
                if (window.innerWidth < 768 && zoneId && activeMobileTab!=="layers") setActiveMobileTab("properties");
              }}
              zoneSettings={zoneSettings}
              isSlicingPreviewActive={isSlicingPreviewActive}
              slicingPhase={slicingPhase}
              slicingScale={slicingScale}
              slicingMode={slicingMode}
              hiddenZoneIds={hiddenZoneIds}
              soloZoneId={soloZoneId}
              commonAnchor={commonAnchor}
              dimensionsLabel={squareSpec||svgContent?.includes('data-editor-layout="sheet"')?`${squareSpec?"Glass":"Sheet"} ${+(printSpec.widthMm/(frameUnit==="in"?MM_PER_INCH:1)).toFixed(3)} × ${+(printSpec.heightMm/(frameUnit==="in"?MM_PER_INCH:1)).toFixed(3)} ${frameUnit}`:svgContent?.includes('data-editor-layout="freeform"')?"Freeform · set size at print":undefined}
              boundaryHandles={!selectedZoneId?.startsWith("square-")&&editorTools==="placement"&&svgContent?{value:editorPlacement,mmPerSvg:computeSheetLayout(svgContent,printSpec).scaleSvgToMm,apply:editPlacement2D}:undefined}
            />
          </div>

          <div className={`${activeMobileTab === "properties" ? "flex" : "hidden md:flex"} h-full min-h-0 flex-col shrink-0 w-full max-md:h-[42%] md:w-80 lg:w-[350px]`}>
            {squareSpec&&<FrameDimensions spec={squareSpec} change={changeSquareFrame} unit={frameUnit} setUnit={setFrameUnit}/>}
            {selectedZoneId&&zoneSettings[selectedZoneId]&&<div className="box-editor-chrome box-editor-actions flex items-center justify-between gap-2 border-b px-2 py-1.5 text-xs"><span className="box-console-meta text-[10px] text-[#ff65af]">Frame count first</span><button type="button" data-signal="pink" className="box-console-action min-h-9 border px-2" onClick={()=>openZoneArtwork(selectedZoneId)}>Draw or import frame art</button></div>}
            {squareSpec&&selectedZoneId?.startsWith("square-")&&zoneSettings[selectedZoneId]?<div className="min-h-0 flex-1 overflow-auto"><SquareCellControls key={selectedZoneId} s={zoneSettings[selectedZoneId]} change={handleUpdateZoneSettings} gap={squareSpec.gapMm}/></div>:<>
            {selectedZoneId&&zoneSettings[selectedZoneId]&&<div role="group" aria-label="2D zone editor tools" className="box-editor-chrome box-editor-actions flex gap-1.5 border-b p-2">
              {(["composer","optics","placement"] as const).map((mode,i)=><button key={mode} type="button" aria-pressed={editorTools===mode}
                data-signal={mode==="optics"?"amber":mode==="placement"?"pink":"cyan"} className={`box-console-action min-h-8 border px-2 ${mode==="placement"?"max-md:hidden":""}`} onClick={()=>mode==="placement"?startEditorPlacement():setEditorTools(mode)}>
                {["Composer","Optics & source","Edit boundary"][i]}</button>)}
            </div>}
            {selectedZoneId&&zoneSettings[selectedZoneId]&&editorTools!=="composer"?<div className="box-editor-chrome min-h-0 flex-1 overflow-auto p-2">
              {editorTools==="optics"?<LiveZoneControls settings={zoneSettings[selectedZoneId]} sources={frameSources} onChange={handleUpdateZoneSettings} onImportGif={()=>openZoneGif(selectedZoneId)}/>
                :<ZonePlacementControls key={selectedZoneId} placement={editorPlacement} onPlace={editPlacement2D} s={zoneSettings[selectedZoneId]} onSettings={handleUpdateZoneSettings} clipped={false}/>}
            </div>:<ZonePropertiesPanel
              selectedZoneSettings={selectedZoneId ? zoneSettings[selectedZoneId] : null}
              onUpdateSettings={handleUpdateZoneSettings}
              onResetToDefaultName={() => {
                if (activeZoneInfo && selectedZoneId) {
                  handleUpdateZoneSettings({
                    ...zoneSettings[selectedZoneId],
                    zoneName: activeZoneInfo.defaultName,
                  });
                }
              }}
              originalDefaultName={activeZoneInfo ? activeZoneInfo.defaultName : null}
              frameSources={frameSources}
              onAddFrameSource={handleAddFrameSource}
              commonAnchor={commonAnchor}
              onUpdateCommonAnchor={setCommonAnchor}
              conflicts={maskConflicts}
              showStatus={showStatus}
              isSlicingPreviewActive={isSlicingPreviewActive}
              setIsSlicingPreviewActive={setIsSlicingPreviewActive}
              slicingPhase={slicingPhase}
              setSlicingPhase={setSlicingPhase}
              slicingScale={slicingScale}
              setSlicingScale={setSlicingScale}
              slicingMode={slicingMode}
              setSlicingMode={setSlicingMode}
              onExportSlices={() => handleExportSingleZoneMask("standard")}
              onExportCricutSlices={() => handleExportSingleZoneMask("cricut")}
            />}
            </>}
          </div>
        </main>
      )}

      {workspaceMode === "viewer-path" && (
        <ViewerPathPreview
          svgContent={svgContent}
          zones={zones}
          zoneSettings={zoneSettings}
          frameSources={frameSources}
          printSpec={printSpec}
          onUpdatePrintSpec={next=>{setPrintSpec(next);if(next.plateGapMm!==printSpec.plateGapMm)setGridPose3D({...DEFAULT_GRID_POSE_3D,gapMm:next.plateGapMm});}}
          commonAnchor={commonAnchor}
          viewerPaths={viewerPaths}
          onUpdateViewerPaths={next=>{setViewerPaths(next);saveDemoWalkaround({viewerPaths:next});}}
          activePathId={activePathId}
          onSelectActivePathId={setActivePathId}
          soloZoneId={soloZoneId}
          onToggleSoloZone={handleToggleSoloZone}
          hiddenZoneIds={hiddenZoneIds}
          showStatus={showStatus}
        />
      )}

      {(workspaceMode === "walkaround-3d"||squareSpec) && (
        <div className={workspaceMode==="walkaround-3d"?"flex min-h-0 flex-1":"hidden"}><Walkaround3D
          onOpenSquareLayer={squareSpec?editZoneOptics:undefined}
          selectedZoneId={selectedZoneId} onSelectZone={setSelectedZoneId} onUpdateZone={handleUpdateZoneSettings} onImportZoneGif={openZoneGif}
          onOpenNavigation={()=>setWorkspaceMode("viewer-path")}
          studio={walkaroundStudio} onStudioChange={updateStudio} requestStudioDraw={openStudioDraw}
          studioSaveLabel={explicitDemo?"Demo · use Save JSON":localSave==="failed"?"Not saved · use Save JSON":localSave==="saved"?"Saved on this device":undefined}
          onToggleLayerVisibility={handleToggleZoneVisibility}
          onOpenLayerBoundary={()=>{setWorkspaceMode("editor");setActiveMobileTab("layers");startEditorPlacement();}}
          onRegisterRear={(distance,gap)=>{
            setPrintSpec(prev=>({...prev,plateGapMm:gap,calibrationDistanceMm:distance,registerRearArtwork:true}));
            setGridPose3D({...DEFAULT_GRID_POSE_3D,gapMm:gap});
          }}
          startInViewerPath={usesFrame || isFishDemo || isWaveformDemo || isOuterShoals || isDirectionLab || isPaintedMask}
          onCalibrateLaptopGap={usesFrame ? (gap)=>{if(squareSpec){changeSquareFrame({...squareSpec,gapMm:gap});return;}setPrintSpec({...printSpec,plateGapMm:gap}); setGridPose3D({...DEFAULT_GRID_POSE_3D,gapMm:gap});} : undefined}
          labBottom={isDirectionLab ? labBottom : undefined}
          onLabBottom={isDirectionLab ? (i) => {
            setFrameSources(makeLabSources(i)); setLabBottom(i); setProjectName(`Direction Lab - ${LAB_VARIANTS[i]}`);
          } : undefined}
          outerShoals={isOuterShoals}
          waveformDemo={isWaveformDemo}
          svgContent={svgContent}
          zones={zones}
          zoneSettings={zoneSettings}
          frameSources={frameSources}
          printSpec={printSpec}
          commonAnchor={commonAnchor}
          viewerPaths={viewerPaths}
          activePathId={activePathId}
          onSelectActivePathId={setActivePathId}
          gridPose3D={gridPose3D}
          onUpdateGridPose3D={setGridPose3D}
          savedGridPoses={savedGridPoses}
          onUpdateSavedGridPoses={setSavedGridPoses}
          soloZoneId={soloZoneId}
          hiddenZoneIds={hiddenZoneIds}
          showStatus={showStatus}
        /></div>
      )}

      {showDemos && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={() => setShowDemos(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="demo-library-title"
            onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") setShowDemos(false); }}
            className="w-full max-w-lg rounded-lg border border-[#333] bg-[#0c0c0c] p-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h2 id="demo-library-title" className="font-mono font-bold text-[#00f0ff]">Project library</h2>
              <button autoFocus className="p-2 text-stone-300" aria-label="Close project library" onClick={() => setShowDemos(false)}><X size={16} /></button>
            </div>
            {library}
            <p className="mt-2 text-xs text-stone-400">Saved projects stay in this browser. Save JSON makes a portable copy.</p>
          </section>
        </div>
      )}

      {workspaceMode!=="walkaround-3d"&& (explicitDemo ? (
        <div className="fixed bottom-1 left-2 z-40 pointer-events-none rounded bg-black/80 px-1.5 text-[9px] text-stone-300" role="status">Demo · no autosave</div>
      ) : localSave === "failed" ? (
        <button onClick={handleSaveProject} role="status"
          className="fixed bottom-1 left-2 z-40 rounded bg-amber-950 px-2 py-1 text-[10px] text-amber-100">
          Not saved on device · Download backup
        </button>
      ) : localSave === "saved" && (
        <div className="fixed bottom-1 left-2 z-40 pointer-events-none rounded bg-black/80 px-1.5 text-[9px] text-stone-400" role="status">Saved on this device</div>
      ))}

      {showNewDocument&&<div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4">
        <section role="dialog" aria-modal="true" aria-labelledby="new-document-title" onKeyDown={e=>{if(e.key==="Escape"&&!newDocumentBusy)setShowNewDocument(false);}} className="grid w-full max-w-sm gap-3 rounded-xl border border-[#333] bg-[#0c0c0c] p-5 text-slate-100 shadow-xl">
          <div className="flex items-center justify-between"><h2 id="new-document-title" className="font-mono font-semibold text-[#ff65af]">New document</h2><button type="button" autoFocus disabled={newDocumentBusy} aria-label="Cancel new document" className="p-2" onClick={()=>setShowNewDocument(false)}><X size={18}/></button></div>
          <p className="text-sm text-slate-300">Start clean. Changes to the current artwork are backed up in your Project Library first.</p>
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <label className="grid gap-1 text-xs">Sheet width<input type="number" inputMode="decimal" step="any" value={newSheetWidth} onChange={e=>setNewSheetWidth(e.target.value)} className="min-w-0 rounded border border-[#343434] bg-black p-1.5 text-sm"/></label>
            <label className="grid gap-1 text-xs">Sheet height<input type="number" inputMode="decimal" step="any" value={newSheetHeight} onChange={e=>setNewSheetHeight(e.target.value)} className="min-w-0 rounded border border-[#343434] bg-black p-1.5 text-sm"/></label>
            <label className="grid gap-1 text-xs">Units<select value={newSheetUnit} className="rounded border border-[#343434] bg-black p-1 text-sm" onChange={e=>{const u=e.target.value as "in"|"mm";const k=u==="mm"?MM_PER_INCH:1/MM_PER_INCH;setNewSheetWidth(String(+(Number(newSheetWidth)*k).toFixed(3)));setNewSheetHeight(String(+(Number(newSheetHeight)*k).toFixed(3)));setNewSheetUnit(u);}}><option value="in">Inches</option><option value="mm">mm</option></select></label>
          </div>
          <button type="button" disabled={newDocumentBusy} data-signal="cyan" className="box-signal-control rounded-md border px-3 py-2 text-left text-sm" onClick={()=>void startNewDocument("sheet")}>Fixed sheet <span className="block text-xs text-slate-400">Start with rectangular glass at the size above.</span></button>
          <button type="button" disabled={newDocumentBusy} data-signal="pink" className="box-signal-control rounded-md border px-3 py-2 text-left text-sm" onClick={()=>void startNewDocument("freeform")}>Freeform cutout <span className="block text-xs text-slate-400">Start from your SVG or trace. Choose physical size later.</span></button>
          <button type="button" disabled={newDocumentBusy} data-signal="amber" className="box-signal-control rounded-md border px-3 py-2 text-left text-sm" onClick={()=>void startNewDocument("frame")}>Clean measured frame <span className="block text-xs text-slate-400">Keep the hinged box and evenly spaced squares, without sample artwork.</span></button>
        </section>
      </div>}
      {zoneArtwork&&zoneSettings[zoneArtwork.id]&&<ViewpointDraw width={zoneArtwork.width} height={zoneArtwork.height}
        zoneName={zoneSettings[zoneArtwork.id].zoneName}
        initial={(()=>{const z=zoneSettings[zoneArtwork.id],source=z.sourceId?frameSources[z.sourceId]:null;return source&&source.id!=="square-signals"?{layer:"back",frames:source.frames.slice(0,24)}:undefined;})()}
        onApply={saveZoneArtwork} onClose={()=>setZoneArtwork(null)}/>}
      {/* Existing Vector / Color Tracer Modals */}
      <ImageTracerModal
        isOpen={isImageTracerOpen}
        onClose={() => {
          setIsImageTracerOpen(false);
          setDroppedImageFile(null);
        }}
        onVectorGenerated={handleVectorGenerated}
        showStatus={showStatus}
        initialImageFile={droppedImageFile}
      />

      <ColorPickerTracerModal
        isOpen={isColorTracerOpen}
        onClose={() => setIsColorTracerOpen(false)}
        onAddTracedPath={handleAddTracedPath}
        onUpdateTracedPath={handleUpdateTracedPath}
        onRemoveTracedPath={handleRemoveTracedPath}
        showStatus={showStatus}
      />

      {zoneGif&&<GifTrimDialog file={zoneGif.file} onCancel={()=>setZoneGif(null)} onImport={source=>{assignZoneSource(source,zoneGif.id,zoneGif.session);setZoneGif(null);}}/>}
      {pendingStill&&<div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-3">
        <section role="dialog" aria-modal="true" aria-label="Still image treatment" className="grid w-full max-w-sm gap-3 rounded-lg border border-slate-600 bg-[#121925] p-4 text-sm text-white">
          <header className="flex justify-between"><strong>How should this still reveal?</strong><button type="button" onClick={()=>{pngForZone.current=null;setPendingStill(null)}} aria-label="Cancel still import">×</button></header>
          <img src={pendingStill.source.frames[0]} alt="Imported still preview" className="mx-auto max-h-28 object-contain"/>
          <button type="button" disabled={stillBusy} onClick={()=>void applyStillTreatment("hold")} className="rounded border border-cyan-800 p-2 text-left">Keep {zoneSettings[pendingStill.id]?.frameCount??0} frames · same still in every slot</button>
          <div className="flex items-center gap-2"><button type="button" disabled={stillBusy} onClick={()=>void applyStillTreatment("solid")} className="grow rounded border border-slate-600 p-2 text-left">2 frames · still ↔ solid</button><input type="color" aria-label="Solid frame color" className="h-9 w-10" value={stillColor} onChange={e=>setStillColor(e.target.value)}/></div>
          <button type="button" disabled={stillBusy} onClick={()=>void applyStillTreatment("invert")} className="rounded border border-slate-600 p-2 text-left">2 frames · still ↔ inverted colors</button>
        </section>
      </div>}
      {/* Print Export Modal */}
      <ExportPreviewModal
        isOpen={isExportPreviewOpen}
        quickPrintBusy={quickPrintBusy}
        studio={walkaroundStudio}
        onDownloadPrintPair={downloadPrintPair}
        onClose={() => setIsExportPreviewOpen(false)}
        svgContent={svgContent}
        zones={zones}
        zoneSettings={zoneSettings}
        frameSources={frameSources}
        printSpec={printSpec}
        onUpdatePrintSpec={setPrintSpec}
        commonAnchor={commonAnchor}
        projectName={projectName}
        conflicts={maskConflicts}
        showStatus={showStatus}
      />

      {/* Project JSON Validation Error Modal (Non-destructive — never replaces open project!) */}
      {importErrorReport && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0c0c0c] border border-rose-500/50 rounded-lg max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="p-4 bg-rose-950/50 border-b border-rose-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-300 font-mono text-xs font-bold uppercase">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>PROJECT JSON IMPORT REJECTED</span>
              </div>
              <button
                onClick={() => setImportErrorReport(null)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-3 font-mono text-[10.5px]">
              <p className="text-stone-300">
                File <strong className="text-white">{importErrorReport.fileName}</strong> failed v1/v2 schema validation. Your open project{" "}
                <strong className="text-[#00f0ff]">"{projectName}"</strong> was preserved untouched.
              </p>
              <div className="bg-black border border-rose-900/50 rounded p-3 max-h-48 overflow-y-auto flex flex-col gap-1.5 text-rose-300">
                {importErrorReport.errors.map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => setImportErrorReport(null)}
                  className="px-4 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] uppercase cursor-pointer"
                >
                  DISMISS
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workbench Guide Modal */}
      {showWelcome && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0c0c0c] border border-[#262626] w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-5 bg-black border-b border-[#262626]">
              <div className="flex items-center gap-2 mb-2">
                <span className="p-1 px-2 bg-black border border-[#262626] text-[#00f0ff] font-black text-[10px] font-mono tracking-widest">
                  [INTHE]
                </span>
                <span className="text-stone-500 font-mono tracking-widest text-[9px] uppercase font-bold">
                  WORKBENCH V2.0 // PRINTABLE OPTICAL ART
                </span>
              </div>
              <h2 className="text-sm font-bold font-mono tracking-widest text-stone-100 uppercase">
                MULTI-ZONE SCANIMATION WORKBENCH
              </h2>
              <p className="text-stone-400 text-[10px] font-mono mt-1.5 leading-relaxed">
                Compose multi-directional optical zones where horizontal, vertical, and diagonal walks reveal distinct movements, palettes, and moods.
              </p>
            </div>
            <div className="p-5 flex flex-col gap-3 max-h-[55vh] overflow-y-auto bg-[#0a0a0a] text-[10px] font-mono text-stone-400">
              <div>
                <strong className="text-[#00f0ff] uppercase block">1. EDITOR &amp; CONTACT SHEET</strong>
                Assign GIFs or PNG pose sets to any zone, lock parts to a Common Anchor, tune reveal axis/pitch/phase/palette, and manage overlap order &amp; physical mask conflicts.
              </div>
              <div>
                <strong className="text-[#00f0ff] uppercase block">2. VIEWER PATH PREVIEW</strong>
                Drag a live viewing point or draw, save, scrub, and replay routes with true slit-parallax ray geometry (holding still holds the image; reversing retraces in reverse) plus pose/leakage debug overlay.
              </div>
              <div>
                <strong className="text-[#ff007f] uppercase block">3. 3D WALKAROUND &amp; A/B COMPARE</strong>
                Orbit and replay Viewer Paths in 3D, switch to Adjust Grid to move/tilt/twist only the top plate (with collision clamping and side-view corner gap readouts), and compare 8 mm vs 16 mm side by side.
              </div>
              <div>
                <strong className="text-emerald-400 uppercase block">4. ALIGNED PRINT EXPORTS</strong>
                Export Interlaced Bottom-Art SVG (with embedded frames), Bottom-Art-Only Print PNG, and Cut-Ready Top Slit Mask SVG with matching physical millimeter scale, origin, and registration marks.
              </div>
            </div>
            <div className="p-4 bg-black border-t border-[#262626] flex justify-end">
              <button
                onClick={() => setShowWelcome(false)}
                className="p-2 px-5 bg-[#00f0ff] hover:bg-[#00c8d6] text-black font-black text-[10px] font-mono tracking-widest uppercase flex items-center gap-1.5 cursor-pointer rounded"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ENTER WORKBENCH</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
