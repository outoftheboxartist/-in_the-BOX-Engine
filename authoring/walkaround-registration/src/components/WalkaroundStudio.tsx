import { Eye, Square, ScanLine, Route, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import "./WalkaroundStudio.css";

const tabs = [
  { id: "view", label: "View", icon: Eye, signal: "cyan" },
  { id: "frame", label: "Frame", icon: Square, signal: "amber" },
  { id: "zone", label: "Zone", icon: ScanLine, signal: "pink" },
  { id: "paths", label: "Paths", icon: Route, signal: "violet" },
] as const;

export type WalkaroundStudioTab = typeof tabs[number]["id"] | null;

interface WalkaroundStudioProps {
  children?: ReactNode;
  view?: ReactNode;
  frame?: ReactNode;
  zone?: ReactNode;
  paths?: ReactNode;
  transport?: ReactNode;
  quick?: ReactNode;
  walk?: ReactNode;
  saved?: ReactNode;
  camera?: ReactNode;
  className?: string;
  selectedTab?: WalkaroundStudioTab;
  onTabChange?: (tab: WalkaroundStudioTab) => void;
}

/** Non-modal studio controls: orbit and zoom remain available while inspectors are open. */
export function WalkaroundStudio({
  children, view, frame, zone, paths, transport, quick, walk, saved, camera, className,
  selectedTab, onTabChange,
}: WalkaroundStudioProps) {
  const [localTab, setLocalTab] = useState<WalkaroundStudioTab>(null);
  const tab = selectedTab === undefined ? localTab : selectedTab;
  const panels = { view, frame, zone, paths };
  const active = tabs.find(item => item.id === tab);
  const title = active?.label;
  const panelId = useId();
  function select(next: WalkaroundStudioTab) {
    if (selectedTab === undefined) setLocalTab(next);
    onTabChange?.(next);
  }
  return (
    <div className={`walk-studio ${tab ? "walk-studio--inspecting" : ""} ${children == null ? "walk-studio--overlay" : ""} ${className ?? ""}`}>
      <div className="walk-studio__stage">
        {children}
        {saved && <div className="walk-studio__saved-wrap">{saved}</div>}
        {(quick||camera) && <div className="walk-studio__quick">
          {quick}
          {camera && <div className="walk-studio__camera">{camera}</div>}
        </div>}
      </div>
      <div className="walk-studio__tools">
        {walk && <div className="walk-studio__walk">{walk}</div>}
        <nav aria-label="Walkaround tools" className="walk-studio__tabs">
          {tabs.map(({ id, label, icon: Icon, signal }) => (
            <button key={id} data-signal={signal} type="button" aria-expanded={tab === id} aria-controls={panelId}
              disabled={panels[id] == null} onClick={() => select(tab === id ? null : id)}>
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <section id={panelId} aria-label={title ? `${title} controls` : "Walkaround controls"} hidden={!tab} className="walk-studio__sheet">
          {tab && <>
            <header className="walk-studio__sheet-heading" data-signal={active?.signal}><span>{title}</span>
              <button type="button" aria-label={`Close ${title} controls`} onClick={() => select(null)}><X size={16} aria-hidden="true" /></button>
            </header>
            {panels[tab]}
          </>}
        </section>
      </div>
      {transport && <div aria-label="Walkaround playback" className="walk-studio__transport">{transport}</div>}
    </div>
  );
}

export default WalkaroundStudio;
