/**
 * @component AgentCrew (Classic)
 * @description A lead and its sub-agents as one live tree of cards – each card shows what the agent does right now, its context and tools, with handoffs running along the connectors.
 */
import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type CrewStatus = "active" | "idle" | "paused" | "waiting" | "done" | "failed";
export type CrewAction = "message" | "pause" | "resume" | "stop" | "approve" | "decline" | "retry";

export interface CrewTool {
  logo: React.ReactNode;
  name: string;
}

export interface CrewLast {
  from: string;
  text: string;
}

export interface CrewAgent {
  id: string;
  name: string;
  status: CrewStatus;
  activity?: string;
  context?: number;
  contextLimit?: number;
  model?: string;
  modelLogo?: React.ReactNode;
  tools?: CrewTool[];
  last?: CrewLast;
  task?: string;
  started?: number;
  ended?: number;
  cost?: number;
  logo?: React.ReactNode;
  color?: string;
  children?: CrewAgent[];
}

export interface CrewHandoff {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface CrewProject {
  id: string;
  name: string;
  working?: number;
  needsYou?: number;
}

export interface AgentCrewProps {
  /** The lead – its children sit side by side below it, their children hang under them as smaller cards */
  root: CrewAgent;
  /** Each new id runs a light along the connectors and lights up the target card with a Gradient Floor */
  handoffs?: CrewHandoff[];
  /** The header's name, with how many agents work, need you and how many there are */
  title?: string;
  /** Optional list of projects to display in a top-left project switcher */
  projects?: CrewProject[];
  /** Currently selected project id */
  project?: string;
  /** Called when the user selects another project */
  onProjectChange?: (id: string) => void;
  /** Adds steering controls (Message, Pause, Resume, Stop, Approve, Decline, Retry) to card details */
  onSteer?: (agent: CrewAgent, action: CrewAction, message?: string) => void;
  /** Called when a card is clicked or activated with Enter/Space */
  onSelect?: (agent: CrewAgent) => void;
  /** Formats the cost in the details dialog – defaults to dollars ("$0.52", "<$0.01") */
  formatCost?: (amount: number) => string;
  /** Extra class on the root – set color variables on it */
  className?: string;
}

const STYLE_ID = "ui-acr-styles";
const CARD_W = 222;
const INDENT = 24;
const LEVEL_GAP = 8;

const BRANCH_COLORS = [
  "rgba(166, 81, 240, 0.85)",
  "rgba(20, 179, 240, 0.85)",
  "rgba(95, 200, 138, 0.9)",
  "rgba(242, 138, 46, 0.88)",
  "rgba(236, 95, 138, 0.88)",
];

const KNOWN_PATTERNS: Record<string, number[]> = {
  lead: [0, 0, 0, 1, 1, 1, 1, 0, 1],
  editor: [0, 0, 0, 1, 1, 1, 1, 0, 1],
  researcher: [1, 1, 1, 0, 1, 0, 1, 0, 1],
  "web search": [0, 1, 0, 1, 1, 1, 1, 1, 1],
  coder: [1, 0, 1, 1, 0, 1, 0, 1, 0],
  linter: [0, 0, 0, 1, 0, 1, 1, 1, 1],
  monitor: [0, 0, 0, 1, 0, 1, 1, 1, 1],
  "test runner": [1, 0, 1, 1, 1, 1, 0, 1, 0],
  reviewer: [0, 1, 0, 1, 1, 1, 1, 0, 1],
  "docs writer": [1, 1, 1, 0, 1, 0, 1, 1, 1],
  writer: [1, 1, 1, 0, 1, 1, 0, 0, 1],
  "fact checker": [1, 1, 1, 1, 0, 1, 0, 0, 0],
  seo: [1, 0, 1, 1, 1, 1, 1, 0, 1],
  planner: [1, 1, 1, 1, 0, 1, 1, 0, 1],
  migrator: [1, 0, 1, 1, 1, 1, 1, 0, 1],
  backup: [1, 1, 1, 0, 1, 0, 1, 0, 1],
  verifier: [1, 0, 1, 0, 1, 0, 1, 1, 1],
};

const FLOOR_WAVES = [
  {
    color:
      "M926.8 637.0C926.8 637.0 302.1 321.8 291.3 315.8V1222.8H3155.8V464.8L2493.8 520.9H2189.3V520.9L1898.8 355.9H1510.8V355.9L1230.8 637.0H926.8V637.0Z",
    light:
      "M781.039 536.8C781.039 536.8 254.588 271.2 245.486 266.1V1030.49H2659.48V391.7L2101.59 439.0H1844.98V439.0L1600.17 299.9H1273.19V299.9L1037.23 536.8H781.039V536.8Z",
  },
  {
    color:
      "M926.8 492.0C926.8 492.0 302.1 281.1 291.3 275.1V1222.8H3155.8V261.0L2493.8 615.7H2189.3V615.7L1898.8 495.1H1510.8V495.1L1230.8 492.0H926.8V492.0Z",
    light:
      "M781.039 414.7C781.039 414.7 254.588 236.9 245.486 231.9V1030.49H2659.48V220.0L2101.59 518.9H1844.98V518.9L1600.17 417.3H1273.19V417.3L1037.23 414.7H781.039V414.7Z",
  },
  {
    color:
      "M926.8 498.8C926.8 498.8 302.1 378.3 291.3 372.3V1222.8H3155.8V342.5L2493.8 645.6H2189.3V645.6L1898.8 393.3H1510.8V393.3L1230.8 498.8H926.8V498.8Z",
    light:
      "M781.039 420.4C781.039 420.4 254.588 318.8 245.486 313.8V1030.49H2659.48V288.6L2101.59 544.0H1844.98V544.0L1600.17 331.5H1273.19V331.5L1037.23 420.4H781.039V420.4Z",
  },
];

const BEAM_SEGMENTS = [44, 38.5, 33, 27.5, 22, 16.5, 11, 5.5];

const CSS = `
.ui-acr {
  --ui-acr-tray: var(--aui-subtle, #f0f0f0);
  --ui-acr-card: var(--aui-surface, #ffffff);
  --ui-acr-strong: var(--aui-ink, #171717);
  --ui-acr-ink: var(--aui-ink, #171717);
  --ui-acr-text: var(--aui-muted, #6b6b6b);
  --ui-acr-muted: var(--aui-muted, #8a8a8a);
  --ui-acr-line: var(--aui-border, #ececec);
  --ui-acr-fill: var(--aui-subtle, #f5f5f5);
  --ui-acr-tag: #f7f7f7;
  --ui-acr-dot: #ffffff;
  --ui-acr-blue: rgba(0, 96, 226, 0.78);
  --ui-acr-link: #83c7fe;
  --ui-acr-light: var(--aui-blue, #0190fe);
  --ui-acr-brand-bg: #eaf1ff;
  --ui-acr-brand-fg: #2456d6;
  --ui-acr-ok-bg: #e6f6ed;
  --ui-acr-ok-fg: var(--aui-success, #1e8a4f);
  --ui-acr-warn-bg: #fff1e0;
  --ui-acr-warn-fg: var(--aui-warning, #b25e00);
  --ui-acr-danger-bg: #fdecea;
  --ui-acr-danger-fg: var(--aui-danger, #c4320a);
  --ui-acr-orange: var(--aui-orange, #f28a2e);
  --ui-acr-red: var(--aui-red, #f04438);
  --ui-acr-focus: rgba(0, 96, 226, 0.7);
  --ui-acr-floor-veil: rgba(255, 255, 255, 0.4);
  --ui-acr-shadow: 0 0 0 1px var(--ui-acr-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-acr-card-w: 222px;
  --ui-acr-indent: 24px;
  --ui-acr-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  position: relative;
  box-sizing: border-box;
  width: 100%;
  font-family: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 14px;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-acr-text);
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
.ui-acr *, .ui-acr *::before, .ui-acr *::after { box-sizing: border-box; }
.ui-acr p { margin: 0; }
.ui-acr svg { display: block; flex: none; }
.ui-acr__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0 4px 18px;
}
.ui-acr__title {
  flex: 1 1 0;
  min-width: min(160px, 100%);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 600;
  color: var(--ui-acr-ink);
}
.ui-acr__sum {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 12px;
  margin-left: auto;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-acr-muted);
  font-variant-numeric: tabular-nums;
}
.ui-acr__sum-run { color: var(--ui-acr-brand-fg); }
.ui-acr__sum-wait { color: var(--ui-acr-warn-fg); }
.ui-acr__tree {
  position: relative;
  display: grid;
  justify-items: center;
}
.ui-acr__links {
  position: absolute;
  top: 0;
  left: 0;
  overflow: visible;
  pointer-events: none;
}
.ui-acr__link {
  fill: none;
  stroke: color-mix(in srgb, var(--ui-acr-lc, var(--ui-acr-light)) 50%, var(--ui-acr-card));
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-dasharray: 1 1;
  transition: opacity 500ms ease;
  animation: ui-acr-draw 520ms var(--ui-acr-ease) 120ms both;
}
.ui-acr__link[data-rest] { opacity: 0.55; }
.ui-acr__dots { z-index: 2; }
.ui-acr__dot {
  fill: var(--ui-acr-dot);
  stroke: color-mix(in srgb, var(--ui-acr-lc, var(--ui-acr-light)) 50%, var(--ui-acr-card));
  stroke-width: 1.75;
}
.ui-acr__light { z-index: 2; }
.ui-acr__light path {
  fill: none;
  stroke: var(--ui-acr-lc, var(--ui-acr-light));
  filter: drop-shadow(0 0 1.5px color-mix(in srgb, var(--ui-acr-lc, var(--ui-acr-light)) 30%, transparent));
  stroke-width: 1.5;
  stroke-linecap: butt;
  stroke-opacity: 0.22;
}
.ui-acr__root { position: relative; z-index: 1; }
.ui-acr__level {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 40px;
}
.ui-acr__level > .ui-acr__hang {
  flex: none;
  width: calc(var(--ui-acr-card-w) + var(--ui-acr-indent) * var(--ui-acr-col, 1));
}
.ui-acr[data-wide] .ui-acr__root { margin-right: var(--ui-acr-indent); }
.ui-acr__hang { display: grid; align-content: start; gap: 10px; }
.ui-acr__below { display: grid; gap: 10px; padding-left: var(--ui-acr-indent); }
.ui-acr__node {
  width: var(--ui-acr-card-w);
  position: relative;
  display: grid;
  padding: 4px;
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--ui-acr-tray);
  outline: none;
  cursor: pointer;
  animation: ui-acr-in 380ms var(--ui-acr-ease) both;
}
.ui-acr:not([data-wide]) .ui-acr__tree { justify-items: stretch; container-type: inline-size; }
.ui-acr:not([data-wide]) .ui-acr__level {
  display: grid;
  justify-content: stretch;
  gap: 10px;
  margin-top: 10px;
  padding-left: var(--ui-acr-indent);
}
.ui-acr:not([data-wide]) .ui-acr__level > .ui-acr__hang { width: auto; }
.ui-acr:not([data-wide]) .ui-acr__node { width: auto; }
.ui-acr__card {
  position: relative;
  display: grid;
  gap: 6px;
  min-width: 0;
  padding: 9px 10px 10px;
  border-radius: calc(var(--aui-radius-lg, 16px) - 4px);
  background: var(--aui-surface, var(--ui-acr-card));
  box-shadow: var(--aui-shadow-card, var(--ui-acr-shadow));
  transition: box-shadow 200ms ease;
}
.ui-acr__node:focus-visible { outline: 2px solid var(--ui-acr-focus); outline-offset: 2px; }
.ui-acr__node:hover .ui-acr__card,
.ui-acr__node[data-open] .ui-acr__card {
  box-shadow:
    0 0 0 1px var(--aui-border-strong, #e0e0e0),
    0 4px 12px -4px rgba(0, 0, 0, 0.1);
}
.ui-acr__got {
  --ui-acr-floor-1: color-mix(in srgb, color-mix(in srgb, var(--ui-acr-c) 55%, #fff) 55%, transparent);
  --ui-acr-floor-2: color-mix(in srgb, var(--ui-acr-c) 50%, transparent);
  --ui-acr-floor-3: color-mix(in srgb, color-mix(in srgb, var(--ui-acr-c) 85%, #000) 45%, transparent);
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  container-type: size;
  isolation: isolate;
}
.ui-acr__floor {
  position: absolute;
  top: 0;
  left: 0;
  width: 100cqw;
  height: 100cqh;
  container-type: inline-size;
  animation: ui-acr-got 950ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.ui-acr__floor-turn { position: absolute; inset: 0; container-type: inline-size; }
.ui-acr__got[data-side="top"] .ui-acr__floor-turn { transform: rotate(180deg); }
.ui-acr__got[data-side="left"] .ui-acr__floor-turn {
  inset: auto;
  top: 0;
  left: 0;
  width: 100cqh;
  height: 100cqw;
  transform-origin: 0 0;
  transform: translateX(100cqw) rotate(90deg);
}
.ui-acr__floor-rise {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 208px;
  margin-left: -104px;
  container-type: inline-size;
}
.ui-acr__gf { position: absolute; pointer-events: none; }
.ui-acr__floor::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--ui-acr-floor-veil);
}
.ui-acr__gf--color {
  left: calc(-290 * 100cqw / 2200);
  bottom: calc(-484.5 * 100cqw / 2200);
  width: calc(2864.5 * 100cqw / 2200);
  height: calc(931.5 * 100cqw / 2200);
}
.ui-acr__gf--light {
  left: calc(-65 * 100cqw / 2200);
  bottom: calc(-507 * 100cqw / 2200);
  width: calc(2414 * 100cqw / 2200);
  height: calc(785 * 100cqw / 2200);
  mix-blend-mode: plus-lighter;
}
.ui-acr__gf-bleed {
  position: absolute;
  inset: -31.27% -10.17%;
  transform-origin: 50% 70%;
}
.ui-acr__gf-bleed svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.ui-acr__gf--color svg { filter: blur(calc(145.65 * 100cqw / 2200)); }
.ui-acr__gf--light svg { filter: blur(calc(122.74 * 100cqw / 2200)); }
.ui-acr__gf--color .ui-acr__gf-bleed { animation: ui-acr-gf-color 950ms ease-in-out both; }
.ui-acr__gf--light .ui-acr__gf-bleed { animation: ui-acr-gf-light 950ms ease-in-out both; }
.ui-acr__card > :not(.ui-acr__got) { position: relative; z-index: 1; }
.ui-acr__top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ui-acr__avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: var(--ui-acr-card);
  box-shadow: 0 0 0 1px var(--ui-acr-line), 0 1px 2px rgba(0, 0, 0, 0.06);
}
.ui-acr__avatar > svg { width: 14px; height: 14px; }
.ui-acr__mark {
  display: grid;
  grid-template-columns: repeat(3, 3px);
  grid-auto-rows: 3px;
  gap: 1.5px;
  place-content: center;
  width: 16px;
  height: 16px;
}
.ui-acr__mark i {
  border-radius: 0.75px;
  background: var(--ui-acr-c);
  opacity: 0;
}
.ui-acr__mark i[data-on] { opacity: 1; }
.ui-acr__mark[data-busy] i { animation: ui-acr-pixel 1.2s ease-in-out infinite both; }
.ui-acr__mark[data-busy] i:not([data-on]) { opacity: 0.16; }
.ui-acr__who { display: grid; flex: 1; min-width: 0; }
.ui-acr__name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 17px;
  color: var(--ui-acr-ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__model {
  overflow: hidden;
  font-size: 11.5px;
  line-height: 15px;
  color: var(--ui-acr-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__status {
  display: inline-flex;
  flex: none;
  align-self: start;
  align-items: center;
  gap: 3px;
  height: 20px;
  padding: 0 7px 0 5px;
  border-radius: 999px;
  background: var(--ui-acr-fill);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-acr-text);
  white-space: nowrap;
}
.ui-acr__status[data-icon] {
  width: 20px;
  padding: 0;
  justify-content: center;
  align-self: center;
}
.ui-acr__status[data-status="active"] { background: var(--ui-acr-brand-bg); color: var(--ui-acr-brand-fg); }
.ui-acr__status[data-status="waiting"] { background: var(--ui-acr-warn-bg); color: var(--ui-acr-warn-fg); }
.ui-acr__status[data-status="done"] { background: var(--ui-acr-ok-bg); color: var(--ui-acr-ok-fg); }
.ui-acr__status[data-status="failed"] { background: var(--ui-acr-danger-bg); color: var(--ui-acr-danger-fg); }
.ui-acr__status[data-status="paused"] { background: var(--ui-acr-fill); color: var(--ui-acr-text); }
.ui-acr__spin { animation: ui-acr-spin 900ms linear infinite; }
.ui-acr__act {
  overflow: hidden;
  font-size: 12.5px;
  line-height: 17px;
  color: var(--ui-acr-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__node[data-status="waiting"] .ui-acr__act { color: var(--ui-acr-warn-fg); }
.ui-acr__node[data-status="failed"] .ui-acr__act { color: var(--ui-acr-danger-fg); }
.ui-acr__act[data-live] {
  background: linear-gradient(
      90deg,
      var(--ui-acr-text) 0 35%,
      var(--ui-acr-strong) 50%,
      var(--ui-acr-text) 65% 100%
    )
    100% 0 / 260% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-acr-shine 2s linear infinite;
}
.ui-acr__ctx {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  height: 14px;
}
.ui-acr__meter {
  overflow: hidden;
  height: 3px;
  border-radius: 2px;
  background: var(--ui-acr-fill);
}
.ui-acr__meter i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ui-acr-c);
  transition: width 700ms var(--ui-acr-ease), background-color 400ms ease;
}
.ui-acr__ctx[data-tone="orange"] .ui-acr__meter i { background: var(--ui-acr-orange); }
.ui-acr__ctx[data-tone="red"] .ui-acr__meter i { background: var(--ui-acr-red); }
.ui-acr__num {
  font-size: 11.5px;
  line-height: 15px;
  color: var(--ui-acr-muted);
  font-variant-numeric: tabular-nums;
}
.ui-acr__ctx[data-tone] .ui-acr__num { color: var(--ui-acr-warn-fg); }
.ui-acr__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 28px;
  padding: 2px 6px 0 6px;
}
.ui-acr__tools { display: inline-flex; flex: none; }
.ui-acr__tool {
  display: grid;
  flex: none;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 5px;
  background: var(--ui-acr-card);
  box-shadow: 0 0 0 1px var(--ui-acr-line), 0 1px 2px rgba(0, 0, 0, 0.06);
}
.ui-acr__tool + .ui-acr__tool { margin-left: -5px; }
.ui-acr__tool > svg { width: 10px; height: 10px; }
.ui-acr__tool--more {
  width: auto;
  min-width: 16px;
  padding: 0 3px;
  font-size: 9px;
  font-weight: 600;
  line-height: 16px;
  color: var(--ui-acr-muted);
  font-variant-numeric: tabular-nums;
}
.ui-acr__last {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 11.5px;
  line-height: 15px;
  color: var(--ui-acr-muted);
}
.ui-acr__last > svg { width: 11px; height: 11px; color: var(--ui-acr-muted); }
.ui-acr__last b {
  flex: 0 0 auto;
  min-width: 0;
  max-width: 60%;
  overflow: hidden;
  font-weight: 500;
  color: var(--ui-acr-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__last span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__panel {
  position: fixed;
  inset: auto;
  margin: 0;
  border: 0;
  color: var(--ui-acr-text);
  font-family: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  -webkit-font-smoothing: antialiased;
  overflow: visible;
  display: grid;
  gap: 8px;
  padding: 12px;
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--aui-overlay, var(--ui-acr-card));
  box-shadow: var(
    --aui-shadow-popover,
    0 0 0 1px var(--ui-acr-line),
    0 16px 32px -12px rgba(0, 0, 0, 0.2)
  );
  font-size: 12.5px;
  line-height: 17px;
  letter-spacing: -0.006em;
  animation: ui-acr-pop 200ms var(--ui-acr-ease) both;
}
.ui-acr__panel[data-up] { animation-name: ui-acr-pop-up; }
.ui-acr__panel:not(:popover-open):not([data-fallback-open]) { display: none; }
.ui-acr__panel *, .ui-acr__panel *::before, .ui-acr__panel *::after { box-sizing: border-box; }
.ui-acr__panel p { margin: 0; }
.ui-acr__panel-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ui-acr__panel-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--ui-acr-ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__panel-close {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  margin: -2px -3px -2px 0;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: none;
  color: var(--ui-acr-muted);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-acr__panel-close:hover { background: var(--ui-acr-fill); color: var(--ui-acr-ink); }
.ui-acr__panel-close:focus-visible { outline: 2px solid var(--ui-acr-focus); outline-offset: 2px; }
.ui-acr__panel-task {
  display: -webkit-box;
  overflow: hidden;
  color: var(--ui-acr-text);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
.ui-acr__usage {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 8px 0;
  border-block: 1px solid var(--ui-acr-line);
}
.ui-acr__usage > div { display: grid; gap: 1px; min-width: 0; }
.ui-acr__usage dt { font-size: 11px; line-height: 14px; color: var(--ui-acr-muted); }
.ui-acr__usage dd {
  margin: 0;
  overflow: hidden;
  font-weight: 600;
  color: var(--ui-acr-ink);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__panel-last {
  display: flex;
  gap: 5px;
  color: var(--ui-acr-muted);
  overflow-wrap: anywhere;
}
.ui-acr__panel-last > svg { flex: none; width: 11px; height: 11px; margin-top: 2px; }
.ui-acr__panel-last b { font-weight: 500; color: var(--ui-acr-text); }
.ui-acr__panel-tools { display: flex; flex-wrap: wrap; gap: 4px; }
.ui-acr__chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  height: 24px;
  padding: 0 9px 0 7px;
  border-radius: 999px;
  background: var(--ui-acr-tag);
  color: var(--ui-acr-text);
}
.ui-acr__chip > span:last-child {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__chip-logo {
  display: grid;
  flex: none;
  place-items: center;
  width: 12px;
  height: 12px;
}
.ui-acr__chip-logo > svg { width: 12px; height: 12px; }
.ui-acr__acts { display: flex; gap: 6px; padding-top: 2px; }
.ui-acr__btn {
  display: inline-flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  height: 30px;
  margin: 0;
  padding: 0 10px;
  border: 0;
  border-radius: var(--aui-radius, 10px);
  background: var(--aui-surface, var(--ui-acr-card));
  box-shadow: 0 0 0 1px var(--ui-acr-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ui-acr-ink);
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease;
}
.ui-acr__btn:hover { background: var(--ui-acr-fill); }
.ui-acr__btn[data-primary] {
  background: var(--aui-primary, var(--ui-acr-ink));
  box-shadow: none;
  color: var(--aui-on-primary, #fcfcfc);
}
.ui-acr__btn[data-primary]:hover { opacity: 0.88; }
.ui-acr__btn:disabled { opacity: 0.4; cursor: default; }
.ui-acr__btn:focus-visible { outline: 2px solid var(--ui-acr-focus); outline-offset: 2px; }
.ui-acr__btn[data-icon] { flex: none; width: 30px; padding: 0; }
.ui-acr__say { display: flex; gap: 6px; margin: 0; padding-top: 2px; }
.ui-acr__say-input {
  flex: 1;
  min-width: 0;
  height: 30px;
  margin: 0;
  padding: 0 10px;
  border: 0;
  border-radius: var(--aui-radius, 10px);
  background: var(--ui-acr-card);
  box-shadow: inset 0 0 0 1px var(--ui-acr-line);
  font: inherit;
  font-size: 12px;
  color: var(--ui-acr-ink);
  outline: none;
  transition: box-shadow 140ms ease;
}
.ui-acr__say-input::placeholder { color: var(--ui-acr-muted); }
.ui-acr__say-input:focus,
.ui-acr__say-input:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 1px var(--aui-border-strong, #cfcfcf);
}
.ui-acr__proj {
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  margin: 0 auto 0 -8px;
}
.ui-acr__proj-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  height: 30px;
  margin: 0;
  padding: 0 8px 0 9px;
  border: 0;
  border-radius: 999px;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--ui-acr-ink);
  cursor: pointer;
  transition: background-color 140ms ease;
}
.ui-acr__proj-btn:hover,
.ui-acr__proj-btn[aria-expanded="true"] { background: var(--ui-acr-fill); }
.ui-acr__proj-btn:focus-visible { outline: 2px solid var(--ui-acr-focus); outline-offset: 2px; }
.ui-acr__proj-btn > svg:first-child { color: var(--ui-acr-muted); }
.ui-acr__proj-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__chev {
  color: var(--ui-acr-muted);
  transition: transform 200ms var(--ui-acr-ease);
}
.ui-acr__proj-btn[aria-expanded="true"] .ui-acr__chev { transform: rotate(180deg); }
.ui-acr__proj-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 8;
  display: grid;
  gap: 1px;
  width: 310px;
  max-width: calc(100vw - 32px);
  padding: 6px;
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--aui-overlay, var(--ui-acr-card));
  box-shadow: var(
    --aui-shadow-popover,
    0 0 0 1px var(--ui-acr-line),
    0 16px 32px -12px rgba(0, 0, 0, 0.2)
  );
  outline: none;
  animation: ui-acr-pop 180ms var(--ui-acr-ease) both;
}
.ui-acr__proj-menu:focus-visible { outline: 2px solid var(--ui-acr-focus); outline-offset: 2px; }
.ui-acr__proj-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 13.5px;
  color: var(--ui-acr-ink);
  cursor: pointer;
}
.ui-acr__proj-item[data-hi] { background: var(--ui-acr-fill); }
.ui-acr__proj-item > svg:first-child { flex: none; color: var(--ui-acr-muted); }
.ui-acr__proj-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-acr__proj-meta {
  flex: none;
  font-size: 11px;
  color: var(--ui-acr-muted);
  font-variant-numeric: tabular-nums;
}
.ui-acr__proj-meta[data-wait] { color: var(--ui-acr-warn-fg); }
.ui-acr__proj-check {
  display: grid;
  flex: none;
  place-items: center;
  width: 12px;
  color: var(--ui-acr-ink);
}
.ui-acr__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@keyframes ui-acr-in {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
}
@keyframes ui-acr-draw {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@keyframes ui-acr-pop {
  from { opacity: 0; transform: translateY(-4px) scale(0.98); }
}
@keyframes ui-acr-pop-up {
  from { opacity: 0; transform: translateY(4px) scale(0.98); }
}
@keyframes ui-acr-pixel {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.2; }
}
@keyframes ui-acr-shine {
  from { background-position: 100% 0; }
  to { background-position: 0 0; }
}
@keyframes ui-acr-spin {
  to { transform: rotate(360deg); }
}
@keyframes ui-acr-got {
  0%, 30% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes ui-acr-gf-color {
  0% { transform: translate(0, 0) scale(1, 1); }
  100% { transform: translate(calc(-120 * 100cqw / 2200), calc(-860 * 100cqw / 2200)) scale(1.08, 2); }
}
@keyframes ui-acr-gf-light {
  0% { transform: translate(0, 0) scale(1, 1); }
  100% { transform: translate(calc(-100 * 100cqw / 2200), calc(-760 * 100cqw / 2200)) scale(1.04, 1.8); }
}
@media (hover: none) and (pointer: coarse) {
  .ui-acr__btn, .ui-acr__say-input { height: 36px; }
  .ui-acr__btn[data-icon] { width: 36px; }
  .ui-acr__panel-close { width: 32px; height: 32px; margin: -8px -8px -8px 0; }
  .ui-acr__proj-btn { height: 36px; }
  .ui-acr__proj-item { height: 44px; }
}
@media (max-width: 480px) {
  .ui-acr__proj-menu { width: min(320px, calc(100vw - 24px)); }
}
@media (prefers-reduced-motion: reduce) {
  .ui-acr *, .ui-acr *::before, .ui-acr *::after {
    animation: none !important;
    transition: none !important;
  }
  .ui-acr__act[data-live] {
    background: none;
    -webkit-text-fill-color: currentColor;
  }
  .ui-acr__got { display: none; }
}
:where(.dark, [data-theme="dark"]) .ui-acr {
  --ui-acr-tray: var(--aui-subtle, #19191c);
  --ui-acr-card: var(--aui-surface, #232326);
  --ui-acr-dot: #111113;
  --ui-acr-strong: var(--aui-ink, #ededed);
  --ui-acr-ink: var(--aui-ink, #ededed);
  --ui-acr-text: var(--aui-muted, #a1a1a6);
  --ui-acr-muted: var(--aui-muted, #7c7c82);
  --ui-acr-line: var(--aui-border, #2a2a2e);
  --ui-acr-fill: var(--aui-subtle, #26262a);
  --ui-acr-tag: #2a2a2e;
  --ui-acr-blue: rgba(77, 141, 255, 0.85);
  --ui-acr-link: rgba(79, 176, 254, 0.55);
  --ui-acr-light: #4fb0fe;
  --ui-acr-brand-bg: #16243f;
  --ui-acr-brand-fg: #8ab4ff;
  --ui-acr-ok-bg: #123020;
  --ui-acr-ok-fg: #6fd398;
  --ui-acr-warn-bg: #3a2610;
  --ui-acr-warn-fg: #ffb35c;
  --ui-acr-danger-bg: #3b1c14;
  --ui-acr-danger-fg: #ff7a6b;
  --ui-acr-orange: #f2a15c;
  --ui-acr-red: #ff6b61;
  --ui-acr-focus: rgba(77, 141, 255, 0.8);
  --ui-acr-shadow: 0 0 0 1px var(--ui-acr-line), 0 1px 2px rgba(0, 0, 0, 0.3);
  --ui-acr-floor-veil: transparent;
}
:where(.dark, [data-theme="dark"]) .ui-acr__node:hover .ui-acr__card,
:where(.dark, [data-theme="dark"]) .ui-acr__node[data-open] .ui-acr__card {
  box-shadow: 0 0 0 1px var(--aui-border-strong, #34343a), 0 4px 12px -4px rgba(0, 0, 0, 0.5);
}
:where(.dark, [data-theme="dark"]) .ui-acr__gf--light { opacity: 0.2; }
`;

function ensureStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampContext(v: number | undefined): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function formatTokens(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 1000) return String(Math.round(n));
  return `${Math.round(n / 1000)}k`;
}

function formatContextText(ctx: number | undefined, limit: number | undefined): string {
  const pct = clampContext(ctx);
  if (typeof limit === "number" && Number.isFinite(limit) && limit > 0) {
    const used = Math.round(pct * limit);
    return `${formatTokens(used)} / ${formatTokens(limit)}`;
  }
  return `${Math.round(pct * 100)}%`;
}

function formatElapsed(started: number | undefined, ended: number | undefined, now: number): string | null {
  if (typeof started !== "number" || !Number.isFinite(started)) return null;
  const end = typeof ended === "number" && Number.isFinite(ended) ? ended : now;
  const diffSec = Math.max(0, Math.floor((end - started) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return `${hours}h ${remMins}m`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return `${days}d ${remHours}h`;
}

function defaultFormatCost(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  if (amount > 0 && amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}

function statusLabel(status: CrewStatus): string {
  switch (status) {
    case "active":
      return "Working";
    case "waiting":
      return "Needs you";
    case "done":
      return "Done";
    case "failed":
      return "Failed";
    case "paused":
      return "Paused";
    default:
      return "Idle";
  }
}

function getPixelPattern(name: string): number[] {
  const key = name.trim().toLowerCase();
  if (KNOWN_PATTERNS[key]) return KNOWN_PATTERNS[key];
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bits = Array.from({ length: 9 }, (_, i) => ((hash >>> i) & 1));
  const ones = bits.reduce((a, b) => a + b, 0);
  if (ones < 4) {
    bits[1] = 1;
    bits[4] = 1;
    bits[7] = 1;
    bits[3] = 1;
  }
  return bits;
}

interface FlatNode {
  agent: CrewAgent;
  parentId: string | null;
  depth: number;
  branchIndex: number;
  color: string;
}

function flattenTree(root: CrewAgent): FlatNode[] {
  const out: FlatNode[] = [];
  const rootColor = root.color ?? "var(--ui-acr-blue)";
  const walk = (agent: CrewAgent, parentId: string | null, depth: number, branchIndex: number, inheritedColor: string) => {
    const color =
      agent.color ??
      (depth === 0
        ? rootColor
        : depth === 1
          ? BRANCH_COLORS[branchIndex % BRANCH_COLORS.length]
          : inheritedColor);
    out.push({ agent, parentId, depth, branchIndex, color });
    if (agent.children) {
      agent.children.forEach((child, idx) => {
        walk(child, agent.id, depth + 1, depth === 0 ? idx : branchIndex, color);
      });
    }
  };
  walk(root, null, 0, 0, rootColor);
  return out;
}

function findPath(nodes: FlatNode[], fromId: string, toId: string): string[] {
  if (fromId === toId) return [fromId];
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    if (!adj.has(n.agent.id)) adj.set(n.agent.id, []);
    if (n.parentId) {
      if (!adj.has(n.parentId)) adj.set(n.parentId, []);
      adj.get(n.agent.id)!.push(n.parentId);
      adj.get(n.parentId)!.push(n.agent.id);
    }
  }
  const queue: string[][] = [[fromId]];
  const visited = new Set<string>([fromId]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === toId) return path;
    for (const next of adj.get(last) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [];
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" width={14} height={14} fill="none" aria-hidden="true">
      <path
        d="M2.5 7.5C2.5 6.12 3.62 5 5 5H8.9C9.5 5 10.07 5.27 10.45 5.74L11.6 7.2C11.98 7.67 12.55 7.94 13.15 7.94H19C20.38 7.94 21.5 9.06 21.5 10.44V16.5C21.5 17.88 20.38 19 19 19H5C3.62 19 2.5 17.88 2.5 16.5V7.5Z"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path
        d="M18 9C18 9 13.58 15 12 15C10.42 15 6 9 6 9"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
      />
    </svg>
  );
}

function CheckIcon({ strokeWidth = 2.4 }: { strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path
        d="M5 14L8.5 17.5L19 6.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
      />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg className="ui-acr__spin" viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <circle cx={12} cy={12} r={8.5} stroke="currentColor" strokeOpacity={0.25} strokeWidth={2.5} />
      <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" stroke="currentColor" strokeLinecap="round" strokeWidth={2.5} />
    </svg>
  );
}

function IdleDotIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <circle cx={12} cy={12} r={3.5} fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path d="M9 6.5V17.5M15 6.5V17.5" stroke="currentColor" strokeLinecap="round" strokeWidth={2.4} />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        stroke="currentColor"
        strokeWidth={2}
      />
      <path
        d="M12 7.5V12L14.5 14.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
      />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <circle cx={12} cy={12} r={9.5} stroke="currentColor" strokeWidth={2} />
      <path d="M12 8V12.5" stroke="currentColor" strokeLinecap="round" strokeWidth={2.2} />
      <circle cx={12} cy={16} r={1.2} fill="currentColor" />
    </svg>
  );
}

function HandoffArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path
        d="M5 5V10.5C5 12.433 6.567 14 8.5 14H19M19 14L15 10M19 14L15 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeLinecap="round" strokeWidth={2} />
    </svg>
  );
}

function SendUpIcon() {
  return (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" aria-hidden="true">
      <path
        d="M12 19V5M12 5L6 11M12 5L18 11"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.2}
      />
    </svg>
  );
}

function StatusIcon({ status }: { status: CrewStatus }) {
  switch (status) {
    case "active":
      return <SpinnerIcon />;
    case "done":
      return <CheckIcon />;
    case "waiting":
      return <ClockIcon />;
    case "failed":
      return <AlertIcon />;
    case "paused":
      return <PauseIcon />;
    default:
      return <IdleDotIcon />;
  }
}

function PixelMark({ name, busy }: { name: string; busy: boolean }) {
  const pattern = useMemo(() => getPixelPattern(name), [name]);
  return (
    <span className="ui-acr__mark" data-busy={busy ? "" : undefined} aria-hidden="true">
      {pattern.map((on, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <i
            key={idx}
            data-on={on ? "" : undefined}
            style={{ animationDelay: `${(row + col) * 120}ms` }}
          />
        );
      })}
    </span>
  );
}

function GradientFloor({ side, waveIndex }: { side: "top" | "bottom" | "left"; waveIndex: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const wave = FLOOR_WAVES[waveIndex % FLOOR_WAVES.length];
  const gradId = `ui-acr-gf-${uid}`;
  return (
    <span className="ui-acr__got" data-side={side} aria-hidden="true">
      <span className="ui-acr__floor">
        <span className="ui-acr__floor-turn">
          <span className="ui-acr__floor-rise">
            <span className="ui-acr__gf ui-acr__gf--color">
              <span className="ui-acr__gf-bleed">
                <svg viewBox="0 0 3447.1 1514.1" preserveAspectRatio="none">
                  <defs>
                    <linearGradient
                      id={gradId}
                      x1={1723.8}
                      y1={423.3}
                      x2={1723.8}
                      y2={894.3}
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop style={{ stopColor: "var(--ui-acr-floor-1)" }} />
                      <stop offset={0.302885} style={{ stopColor: "var(--ui-acr-floor-2)" }} />
                      <stop offset={0.673077} style={{ stopColor: "var(--ui-acr-floor-3)" }} />
                    </linearGradient>
                  </defs>
                  <path d={wave.color} fill={`url(#${gradId})`} />
                </svg>
              </span>
            </span>
            <span className="ui-acr__gf ui-acr__gf--light">
              <span className="ui-acr__gf-bleed">
                <svg viewBox="0 0 2904.96 1275.97" preserveAspectRatio="none">
                  <path d={wave.light} fill="#fff" fillOpacity={0.8} />
                </svg>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

interface LinkGeom {
  key: string;
  parentId: string;
  childId: string;
  d: string;
  reverseD: string;
  color: string;
  rest: boolean;
  entrySideForward: "top" | "left";
  entrySideReverse: "bottom";
}

interface DotGeom {
  key: string;
  cx: number;
  cy: number;
  color: string;
}

interface ActiveBeam {
  key: string;
  d: string;
  color: string;
}

interface ActiveHit {
  key: string;
  side: "top" | "bottom" | "left";
  waveIndex: number;
}

function BeamLayer({ beam, duration }: { beam: ActiveBeam; duration: number }) {
  const groupRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    const paths = Array.from(g.querySelectorAll("path"));
    if (paths.length === 0) return;
    const totalLen = paths[0].getTotalLength();
    if (!totalLen || !Number.isFinite(totalLen)) return;

    const anims: Animation[] = [];
    paths.forEach((p, idx) => {
      const seg = BEAM_SEGMENTS[idx] ?? 10;
      p.style.strokeDasharray = `${seg} ${Math.max(totalLen + seg, 1000)}`;
      const anim = p.animate(
        [
          { strokeDashoffset: `${seg}`, opacity: 0 },
          { strokeDashoffset: `${seg - totalLen * 0.15}`, opacity: 1, offset: 0.15 },
          { strokeDashoffset: `${-totalLen * 0.85}`, opacity: 1, offset: 0.85 },
          { strokeDashoffset: `${-totalLen}`, opacity: 0 },
        ],
        { duration, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
      );
      anims.push(anim);
    });
    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [beam, duration]);

  return (
    <g ref={groupRef} style={{ ["--ui-acr-lc" as string]: beam.color }}>
      {BEAM_SEGMENTS.map((_, i) => (
        <path key={i} d={beam.d} />
      ))}
    </g>
  );
}

export function AgentCrew({
  root,
  handoffs,
  title,
  projects,
  project,
  onProjectChange,
  onSteer,
  onSelect,
  formatCost = defaultFormatCost,
  className,
}: AgentCrewProps) {
  ensureStyles();

  const rootRef = useRef<HTMLElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const nodeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const panelRef = useRef<HTMLDivElement>(null);
  const sayInputRef = useRef<HTMLInputElement>(null);
  const projBtnRef = useRef<HTMLButtonElement>(null);
  const projMenuRef = useRef<HTMLDivElement>(null);

  const [wide, setWide] = useState(true);
  const [treeSize, setTreeSize] = useState({ w: 0, h: 0 });
  const [links, setLinks] = useState<LinkGeom[]>([]);
  const [dots, setDots] = useState<DotGeom[]>([]);
  const [focusedId, setFocusedId] = useState<string>(root.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saying, setSaying] = useState(false);
  const [sayText, setSayText] = useState("");
  const [panelStyle, setPanelStyle] = useState<{ left: number; top: number; width: number; up: boolean }>({
    left: 0,
    top: 0,
    width: CARD_W,
    up: false,
  });
  const [fallbackPopover, setFallbackPopover] = useState(false);
  const [projOpen, setProjOpen] = useState(false);
  const [projHi, setProjHi] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [beams, setBeams] = useState<ActiveBeam[]>([]);
  const [hits, setHits] = useState<Record<string, ActiveHit>>({});

  const seenHandoffsRef = useRef<Set<string> | null>(null);
  const waveCounterRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const linksRef = useRef<LinkGeom[]>([]);
  linksRef.current = links;

  const flatNodes = useMemo(() => flattenTree(root), [root]);
  const nodeMap = useMemo(() => {
    const map = new Map<string, FlatNode>();
    for (const n of flatNodes) map.set(n.agent.id, n);
    return map;
  }, [flatNodes]);

  const treeStructureKey = useMemo(
    () => flatNodes.map((n) => `${n.agent.id}:${n.parentId ?? ""}:${n.depth}`).join("|"),
    [flatNodes],
  );

  const prevRootKeyRef = useRef<string>(treeStructureKey);
  useEffect(() => {
    if (prevRootKeyRef.current !== treeStructureKey) {
      prevRootKeyRef.current = treeStructureKey;
      setFocusedId(root.id);
      setSelectedId(null);
      setSaying(false);
      setSayText("");
      setBeams([]);
      setHits({});
      seenHandoffsRef.current = new Set((handoffs ?? []).map((h) => h.id));
    }
  }, [treeStructureKey, root.id, handoffs]);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  const level1Children = root.children ?? [];
  const neededWideWidth = useMemo(() => {
    if (level1Children.length <= 1) return CARD_W + INDENT;
    let sum = 0;
    for (const ch of level1Children) {
      const col = ch.children && ch.children.length > 0 ? 1 : 0;
      sum += CARD_W + INDENT * col;
    }
    return sum + Math.max(0, level1Children.length - 1) * LEVEL_GAP;
  }, [level1Children]);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const check = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setWide(w >= neededWideWidth);
    };
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [neededWideWidth]);

  const measureLinks = useCallback(() => {
    const tree = treeRef.current;
    if (!tree) return;
    const treeRect = tree.getBoundingClientRect();
    if (treeRect.width === 0 && treeRect.height === 0) return;

    const nextLinks: LinkGeom[] = [];
    const dotMap = new Map<string, DotGeom>();

    for (const node of flatNodes) {
      if (!node.parentId) continue;
      const parentNode = nodeMap.get(node.parentId);
      const pEl = nodeElsRef.current.get(node.parentId);
      const cEl = nodeElsRef.current.get(node.agent.id);
      if (!parentNode || !pEl || !cEl) continue;

      const pRect = pEl.getBoundingClientRect();
      const cRect = cEl.getBoundingClientRect();
      const pLeft = pRect.left - treeRect.left;
      const pTop = pRect.top - treeRect.top;
      const pBottom = pTop + pRect.height;
      const cLeft = cRect.left - treeRect.left;
      const cTop = cRect.top - treeRect.top;

      const isResting =
        (parentNode.agent.status === "idle" ||
          parentNode.agent.status === "done" ||
          parentNode.agent.status === "paused") &&
        (node.agent.status === "idle" ||
          node.agent.status === "done" ||
          node.agent.status === "paused");

      if (wide && node.depth === 1) {
        const x1 = Math.round((pLeft + pRect.width / 2) * 2) / 2;
        const y1 = Math.round(pBottom * 2) / 2;
        const x2 = Math.round((cLeft + cRect.width / 2) * 2) / 2;
        const y2 = Math.round(cTop * 2) / 2;
        const midY = Math.round(((y1 + y2) / 2) * 2) / 2;
        const dx = x2 - x1;
        let d: string;
        let reverseD: string;
        if (Math.abs(dx) < 1) {
          d = `M${x1} ${y1}V${y2}`;
          reverseD = `M${x2} ${y2}V${y1}`;
        } else {
          const r = Math.min(8, Math.abs(dx) / 2, Math.max(0, (y2 - y1) / 2));
          const sx = dx > 0 ? 1 : -1;
          d = `M${x1} ${y1}V${midY - r}Q${x1} ${midY} ${x1 + sx * r} ${midY}H${x2 - sx * r}Q${x2} ${midY} ${x2} ${midY + r}V${y2}`;
          reverseD = `M${x2} ${y2}V${midY + r}Q${x2} ${midY} ${x2 - sx * r} ${midY}H${x1 + sx * r}Q${x1} ${midY} ${x1} ${midY - r}V${y1}`;
        }
        nextLinks.push({
          key: `${node.parentId}->${node.agent.id}`,
          parentId: node.parentId,
          childId: node.agent.id,
          d,
          reverseD,
          color: parentNode.color,
          rest: isResting,
          entrySideForward: "top",
          entrySideReverse: "bottom",
        });
        const dotKey = `${node.parentId}:bottom-mid`;
        if (!dotMap.has(dotKey)) {
          dotMap.set(dotKey, { key: dotKey, cx: x1, cy: y1, color: parentNode.color });
        }
      } else {
        const x1 = Math.round((pLeft + INDENT / 2) * 2) / 2;
        const y1 = Math.round(pBottom * 2) / 2;
        const x2 = Math.round(cLeft * 2) / 2;
        const y2 = Math.round((cTop + cRect.height / 2) * 2) / 2;
        const r = Math.min(8, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
        const d = `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
        const reverseD = `M${x2} ${y2}H${x1 + r}Q${x1} ${y2} ${x1} ${y2 - r}V${y1}`;
        nextLinks.push({
          key: `${node.parentId}->${node.agent.id}`,
          parentId: node.parentId,
          childId: node.agent.id,
          d,
          reverseD,
          color: parentNode.color,
          rest: isResting,
          entrySideForward: "left",
          entrySideReverse: "bottom",
        });
        const dotKey = `${node.parentId}:bottom-left`;
        if (!dotMap.has(dotKey)) {
          dotMap.set(dotKey, { key: dotKey, cx: x1, cy: y1, color: parentNode.color });
        }
      }
    }

    setTreeSize({ w: Math.round(treeRect.width), h: Math.round(treeRect.height) });
    setLinks(nextLinks);
    setDots(Array.from(dotMap.values()));
  }, [flatNodes, nodeMap, wide]);

  useLayoutEffect(() => {
    measureLinks();
    const tree = treeRef.current;
    if (!tree || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureLinks());
    ro.observe(tree);
    return () => ro.disconnect();
  }, [measureLinks, treeStructureKey, wide]);

  useEffect(() => {
    const list = handoffs ?? [];
    if (seenHandoffsRef.current === null) {
      seenHandoffsRef.current = new Set(list.map((h) => h.id));
      return;
    }

    const fresh = list.filter((h) => !seenHandoffsRef.current!.has(h.id));
    if (fresh.length === 0) return;

    for (const h of fresh) {
      seenHandoffsRef.current.add(h.id);
      const fromAgent = nodeMap.get(h.from)?.agent;
      const toAgent = nodeMap.get(h.to)?.agent;
      if (fromAgent && toAgent) {
        setAnnouncement(
          `${fromAgent.name} handed to ${toAgent.name}${h.label ? `: ${h.label}` : ""}`,
        );
      }

      if (prefersReducedMotion()) continue;

      const path = findPath(flatNodes, h.from, h.to);
      if (path.length < 2) continue;

      const hopDuration = 380;
      const hops = path.slice(0, -1).map((u, idx) => ({ u, v: path[idx + 1] }));

      hops.forEach((hop, hopIdx) => {
        const startAt = hopIdx * hopDuration;
        const t1 = window.setTimeout(() => {
          const currentLinks = linksRef.current;
          const forward = currentLinks.find((l) => l.parentId === hop.u && l.childId === hop.v);
          const reverse = !forward
            ? currentLinks.find((l) => l.parentId === hop.v && l.childId === hop.u)
            : undefined;
          const edge = forward ?? reverse;
          if (!edge) return;

          const beamKey = `${h.id}-${hopIdx}-${Date.now()}`;
          const beamD = forward ? edge.d : edge.reverseD;
          setBeams((prev) => [...prev, { key: beamKey, d: beamD, color: edge.color }]);

          const t2 = window.setTimeout(() => {
            setBeams((prev) => prev.filter((b) => b.key !== beamKey));
            if (hopIdx === hops.length - 1) {
              const side = forward ? edge.entrySideForward : edge.entrySideReverse;
              const hitKey = `${h.id}-${Date.now()}`;
              const waveIndex = waveCounterRef.current++;
              setHits((prev) => ({ ...prev, [h.to]: { key: hitKey, side, waveIndex } }));
              const t3 = window.setTimeout(() => {
                setHits((prev) => {
                  if (prev[h.to]?.key !== hitKey) return prev;
                  const copy = { ...prev };
                  delete copy[h.to];
                  return copy;
                });
              }, 980);
              timersRef.current.push(t3);
            }
          }, hopDuration);
          timersRef.current.push(t2);
        }, startAt);
        timersRef.current.push(t1);
      });
    }
  }, [handoffs, flatNodes, nodeMap]);

  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const selectedAgent = selectedNode?.agent ?? null;

  useEffect(() => {
    if (!selectedAgent || selectedAgent.status !== "active" || typeof selectedAgent.started !== "number") {
      return;
    }
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [selectedAgent]);

  const updatePanelPos = useCallback(() => {
    if (!selectedId) return;
    const cardEl = nodeElsRef.current.get(selectedId);
    const panelEl = panelRef.current;
    if (!cardEl) return;

    const cardRect = cardEl.getBoundingClientRect();
    const width = Math.max(cardRect.width, 180);
    const panelH = panelEl && panelEl.offsetHeight > 0 ? panelEl.offsetHeight : 250;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1440;

    const spaceBelow = vh - cardRect.bottom - 12;
    const spaceAbove = cardRect.top - 12;
    const up = spaceBelow < panelH && spaceAbove > spaceBelow;
    const top = up
      ? Math.max(8, cardRect.top - panelH - 6)
      : Math.min(vh - panelH - 8, cardRect.bottom + 6);
    const left = Math.max(8, Math.min(vw - width - 8, cardRect.left));

    setPanelStyle({ left, top, width, up });
  }, [selectedId]);

  useLayoutEffect(() => {
    const panelEl = panelRef.current;
    if (!panelEl) return;

    if (selectedAgent) {
      if (typeof panelEl.showPopover === "function") {
        try {
          if (!panelEl.matches(":popover-open")) {
            panelEl.showPopover();
          }
        } catch {
          setFallbackPopover(true);
        }
      } else {
        setFallbackPopover(true);
      }
      updatePanelPos();
      const raf = requestAnimationFrame(updatePanelPos);
      return () => cancelAnimationFrame(raf);
    } else {
      setFallbackPopover(false);
      if (typeof panelEl.hidePopover === "function") {
        try {
          if (panelEl.matches(":popover-open")) {
            panelEl.hidePopover();
          }
        } catch {
          // ignore
        }
      }
    }
  }, [selectedAgent, saying, updatePanelPos]);

  useEffect(() => {
    if (!selectedId) return;
    const onMove = () => updatePanelPos();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target)) return;
      const cardEl = nodeElsRef.current.get(selectedId);
      if (cardEl?.contains(target)) return;
      for (const el of nodeElsRef.current.values()) {
        if (el.contains(target)) return;
      }
      setSelectedId(null);
      setSaying(false);
      setSayText("");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (saying) {
          setSaying(false);
          setSayText("");
        } else {
          const prevId = selectedId;
          setSelectedId(null);
          requestAnimationFrame(() => nodeElsRef.current.get(prevId)?.focus());
        }
      }
    };
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedId, saying, updatePanelPos]);

  useEffect(() => {
    if (saying) {
      requestAnimationFrame(() => sayInputRef.current?.focus());
    }
  }, [saying]);

  useEffect(() => {
    if (!projOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (projBtnRef.current?.contains(t) || projMenuRef.current?.contains(t)) return;
      setProjOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [projOpen]);

  useEffect(() => {
    if (projOpen) {
      requestAnimationFrame(() => projMenuRef.current?.focus());
    }
  }, [projOpen]);

  const handleCardToggle = useCallback(
    (agent: CrewAgent) => {
      setFocusedId(agent.id);
      setSaying(false);
      setSayText("");
      setSelectedId((prev) => (prev === agent.id ? null : agent.id));
      onSelect?.(agent);
    },
    [onSelect],
  );

  const handleCardKeyDown = useCallback(
    (e: React.KeyboardEvent, agent: CrewAgent) => {
      const ids = flatNodes.map((n) => n.agent.id);
      const idx = ids.indexOf(agent.id);
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        const nextId = ids[(idx + 1) % ids.length];
        setFocusedId(nextId);
        nodeElsRef.current.get(nextId)?.focus();
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        const prevId = ids[(idx - 1 + ids.length) % ids.length];
        setFocusedId(prevId);
        nodeElsRef.current.get(prevId)?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        const firstId = ids[0];
        setFocusedId(firstId);
        nodeElsRef.current.get(firstId)?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        const lastId = ids[ids.length - 1];
        setFocusedId(lastId);
        nodeElsRef.current.get(lastId)?.focus();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleCardToggle(agent);
      }
    },
    [flatNodes, handleCardToggle],
  );

  const handleSteerAction = useCallback(
    (agent: CrewAgent, action: CrewAction, msg?: string) => {
      onSteer?.(agent, action, msg);
      const verb =
        action === "pause"
          ? "Paused"
          : action === "resume"
            ? "Resumed"
            : action === "stop"
              ? "Stopped"
              : action === "approve"
                ? "Approved"
                : action === "decline"
                  ? "Declined"
                  : action === "retry"
                    ? "Retrying"
                    : "Sent message to";
      setAnnouncement(`${verb} ${agent.name}`);
    },
    [onSteer],
  );

  const workingCount = flatNodes.filter((n) => n.agent.status === "active").length;
  const waitingCount = flatNodes.filter((n) => n.agent.status === "waiting").length;
  const totalCount = flatNodes.length;

  const activeProject = projects?.find((p) => p.id === project) ?? projects?.[0];
  const headerName = activeProject?.name ?? title ?? root.name;

  const renderNode = (node: FlatNode, small: boolean) => {
    const { agent, color } = node;
    const isBusy = agent.status === "active";
    const isOpen = selectedId === agent.id;
    const ctx = clampContext(agent.context);
    const pct = Math.round(ctx * 100);
    const tone = ctx >= 0.95 ? "red" : ctx >= 0.8 ? "orange" : undefined;
    const ctxText = formatContextText(agent.context, agent.contextLimit);
    const labelStatus = statusLabel(agent.status);
    const ariaLabel = `${agent.name}: ${labelStatus}${agent.activity ? `, ${agent.activity}` : ""}, context ${pct}%`;
    const hit = hits[agent.id];

    const tools = agent.tools ?? [];
    const visibleTools = tools.length > 4 ? tools.slice(0, 3) : tools;
    const extraTools = tools.length > 4 ? tools.length - 3 : 0;

    return (
      <div
        ref={(el) => {
          if (el) nodeElsRef.current.set(agent.id, el);
          else nodeElsRef.current.delete(agent.id);
        }}
        className="ui-acr__node"
        data-status={agent.status}
        data-small={small ? "" : undefined}
        data-open={isOpen ? "" : undefined}
        tabIndex={focusedId === agent.id ? 0 : -1}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        style={{ ["--ui-acr-c" as string]: color }}
        onClick={() => handleCardToggle(agent)}
        onKeyDown={(e) => handleCardKeyDown(e, agent)}
      >
        <div className="ui-acr__card">
          {hit && <GradientFloor key={hit.key} side={hit.side} waveIndex={hit.waveIndex} />}

          <div className="ui-acr__top">
            <span className="ui-acr__avatar">
              {agent.logo ? agent.logo : <PixelMark name={agent.name} busy={isBusy} />}
            </span>
            <span className="ui-acr__who">
              <span className="ui-acr__name" title={agent.name}>
                {agent.name}
              </span>
              {!small && agent.model && (
                <span className="ui-acr__model" title={agent.model}>
                  {agent.model}
                </span>
              )}
            </span>
            <span
              className="ui-acr__status"
              data-status={agent.status}
              data-icon={small ? "" : undefined}
              title={small ? labelStatus : undefined}
            >
              <StatusIcon status={agent.status} />
              {!small && <span>{labelStatus}</span>}
            </span>
          </div>

          <p
            className="ui-acr__act"
            data-live={isBusy ? "" : undefined}
            title={agent.activity ?? labelStatus}
          >
            {agent.activity ?? labelStatus}
          </p>

          <div className="ui-acr__ctx" data-tone={tone}>
            <span className="ui-acr__meter">
              <i style={{ width: `${pct}%` }} />
            </span>
            <span className="ui-acr__num">{ctxText}</span>
          </div>
        </div>

        {!small && (tools.length > 0 || agent.last) && (
          <div className="ui-acr__foot">
            {tools.length > 0 && (
              <span className="ui-acr__tools">
                {visibleTools.map((t, i) => (
                  <span key={`${t.name}-${i}`} className="ui-acr__tool" title={t.name}>
                    {t.logo}
                  </span>
                ))}
                {extraTools > 0 && (
                  <span className="ui-acr__tool ui-acr__tool--more">+{extraTools}</span>
                )}
              </span>
            )}
            {agent.last && (
              <span
                className="ui-acr__last"
                title={`${agent.last.from}: ${agent.last.text}`}
              >
                <HandoffArrowIcon />
                <b>{agent.last.from}</b>
                <span>{agent.last.text}</span>
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderNested = (children: CrewAgent[]) => (
    <div className="ui-acr__below" role="group">
      {children.map((ch) => {
        const chNode = nodeMap.get(ch.id);
        if (!chNode) return null;
        return (
          <div key={ch.id} className="ui-acr__hang" role="treeitem">
            {renderNode(chNode, true)}
            {ch.children && ch.children.length > 0 && renderNested(ch.children)}
          </div>
        );
      })}
    </div>
  );

  const rootNode = nodeMap.get(root.id)!;

  const elapsedStr = selectedAgent
    ? formatElapsed(selectedAgent.started, selectedAgent.ended, now)
    : null;
  const costStr =
    selectedAgent && typeof selectedAgent.cost === "number" && Number.isFinite(selectedAgent.cost)
      ? formatCost(selectedAgent.cost)
      : null;
  const tokensStr =
    selectedAgent && typeof selectedAgent.contextLimit === "number" && Number.isFinite(selectedAgent.contextLimit)
      ? formatTokens(Math.round(clampContext(selectedAgent.context) * selectedAgent.contextLimit))
      : selectedAgent
        ? `${Math.round(clampContext(selectedAgent.context) * 100)}%`
        : null;

  return (
    <section
      ref={rootRef}
      className={className ? `ui-acr ${className}` : "ui-acr"}
      data-wide={wide ? "" : undefined}
      aria-label={headerName}
    >
      <header className="ui-acr__bar">
        {projects && projects.length > 0 ? (
          <div className="ui-acr__proj">
            <button
              ref={projBtnRef}
              type="button"
              className="ui-acr__proj-btn"
              aria-haspopup="listbox"
              aria-expanded={projOpen}
              onClick={() => {
                const curIdx = Math.max(0, projects.findIndex((p) => p.id === activeProject?.id));
                setProjHi(curIdx);
                setProjOpen((o) => !o);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const curIdx = Math.max(0, projects.findIndex((p) => p.id === activeProject?.id));
                  setProjHi(curIdx);
                  setProjOpen(true);
                }
              }}
            >
              <FolderIcon />
              <span className="ui-acr__proj-name">{headerName}</span>
              <ChevronDownIcon className="ui-acr__chev" />
            </button>

            {projOpen && (
              <div
                ref={projMenuRef}
                className="ui-acr__proj-menu"
                role="listbox"
                tabIndex={0}
                aria-label="Projects"
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setProjHi((i) => (i + 1) % projects.length);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setProjHi((i) => (i - 1 + projects.length) % projects.length);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    setProjHi(0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    setProjHi(projects.length - 1);
                  } else if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const picked = projects[projHi];
                    if (picked) onProjectChange?.(picked.id);
                    setProjOpen(false);
                    requestAnimationFrame(() => projBtnRef.current?.focus());
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setProjOpen(false);
                    requestAnimationFrame(() => projBtnRef.current?.focus());
                  }
                }}
              >
                {projects.map((p, idx) => {
                  const selected = p.id === activeProject?.id;
                  const metaWait = (p.needsYou ?? 0) > 0;
                  const metaText = metaWait
                    ? `${p.needsYou} needs you`
                    : (p.working ?? 0) > 0
                      ? `${p.working} working`
                      : "idle";
                  return (
                    <div
                      key={p.id}
                      className="ui-acr__proj-item"
                      role="option"
                      aria-selected={selected}
                      data-hi={projHi === idx ? "" : undefined}
                      onMouseEnter={() => setProjHi(idx)}
                      onClick={() => {
                        onProjectChange?.(p.id);
                        setProjOpen(false);
                        requestAnimationFrame(() => projBtnRef.current?.focus());
                      }}
                    >
                      <FolderIcon />
                      <span className="ui-acr__proj-label">{p.name}</span>
                      <span className="ui-acr__proj-meta" data-wait={metaWait ? "" : undefined}>
                        {metaText}
                      </span>
                      <span className="ui-acr__proj-check">
                        {selected && <CheckIcon strokeWidth={2.2} />}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          title && <span className="ui-acr__title">{title}</span>
        )}

        <span className="ui-acr__sum">
          {workingCount > 0 && <span className="ui-acr__sum-run">{workingCount} working</span>}
          {waitingCount > 0 && <span className="ui-acr__sum-wait">{waitingCount} needs you</span>}
          <span>
            {totalCount} {totalCount === 1 ? "agent" : "agents"}
          </span>
        </span>
      </header>

      <div key={treeStructureKey} ref={treeRef} className="ui-acr__tree" role="tree">
        {treeSize.w > 0 && (
          <>
            <svg
              className="ui-acr__links"
              width={treeSize.w}
              height={treeSize.h}
              aria-hidden="true"
            >
              {links.map((l) => (
                <path
                  key={l.key}
                  className="ui-acr__link"
                  d={l.d}
                  pathLength={1}
                  data-rest={l.rest ? "" : undefined}
                  style={{ ["--ui-acr-lc" as string]: l.color }}
                />
              ))}
            </svg>

            <svg
              className="ui-acr__links ui-acr__dots"
              width={treeSize.w}
              height={treeSize.h}
              aria-hidden="true"
            >
              {dots.map((d) => (
                <circle
                  key={d.key}
                  className="ui-acr__dot"
                  cx={d.cx}
                  cy={d.cy}
                  r={3}
                  style={{ ["--ui-acr-lc" as string]: d.color }}
                />
              ))}
            </svg>

            {beams.length > 0 && (
              <svg
                className="ui-acr__links ui-acr__light"
                width={treeSize.w}
                height={treeSize.h}
                aria-hidden="true"
              >
                {beams.map((b) => (
                  <BeamLayer key={b.key} beam={b} duration={380} />
                ))}
              </svg>
            )}
          </>
        )}

        <div className="ui-acr__root" role="treeitem">
          {renderNode(rootNode, false)}
        </div>

        {level1Children.length > 0 && (
          <div className="ui-acr__level" role="group">
            {level1Children.map((ch) => {
              const chNode = nodeMap.get(ch.id);
              if (!chNode) return null;
              const col = ch.children && ch.children.length > 0 ? 1 : 0;
              return (
                <div
                  key={ch.id}
                  className="ui-acr__hang"
                  role="treeitem"
                  style={{ ["--ui-acr-col" as string]: col }}
                >
                  {renderNode(chNode, false)}
                  {ch.children && ch.children.length > 0 && renderNested(ch.children)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        ref={panelRef}
        className="ui-acr__panel"
        popover="manual"
        role="dialog"
        aria-label={selectedAgent ? selectedAgent.name : undefined}
        data-up={panelStyle.up ? "" : undefined}
        data-fallback-open={fallbackPopover && selectedAgent ? "" : undefined}
        style={{
          left: panelStyle.left,
          top: panelStyle.top,
          width: panelStyle.width,
        }}
      >
        {selectedAgent && (
          <>
            <div className="ui-acr__panel-head">
              <span className="ui-acr__panel-name">{selectedAgent.name}</span>
              <button
                type="button"
                className="ui-acr__panel-close"
                aria-label="Close"
                onClick={() => {
                  const prevId = selectedAgent.id;
                  setSelectedId(null);
                  setSaying(false);
                  setSayText("");
                  requestAnimationFrame(() => nodeElsRef.current.get(prevId)?.focus());
                }}
              >
                <CloseIcon />
              </button>
            </div>

            {selectedAgent.task && (
              <p className="ui-acr__panel-task" title={selectedAgent.task}>
                {selectedAgent.task}
              </p>
            )}

            {selectedAgent.model && (
              <div className="ui-acr__panel-tools">
                <span className="ui-acr__chip">
                  {selectedAgent.modelLogo && (
                    <span className="ui-acr__chip-logo">{selectedAgent.modelLogo}</span>
                  )}
                  <span>{selectedAgent.model}</span>
                </span>
              </div>
            )}

            {(elapsedStr || costStr || tokensStr) && (
              <dl className="ui-acr__usage">
                {elapsedStr && (
                  <div>
                    <dt>{selectedAgent.status === "active" ? "Running" : "Time"}</dt>
                    <dd>{elapsedStr}</dd>
                  </div>
                )}
                {costStr && (
                  <div>
                    <dt>Cost</dt>
                    <dd>{costStr}</dd>
                  </div>
                )}
                {tokensStr && (
                  <div>
                    <dt>Tokens</dt>
                    <dd>{tokensStr}</dd>
                  </div>
                )}
              </dl>
            )}

            {selectedAgent.tools && selectedAgent.tools.length > 0 && (
              <div className="ui-acr__panel-tools">
                {selectedAgent.tools.map((t, i) => (
                  <span key={`${t.name}-${i}`} className="ui-acr__chip">
                    <span className="ui-acr__chip-logo">{t.logo}</span>
                    <span>{t.name}</span>
                  </span>
                ))}
              </div>
            )}

            {selectedAgent.last && (
              <p
                className="ui-acr__panel-last"
                title={`${selectedAgent.last.from}: ${selectedAgent.last.text}`}
              >
                <HandoffArrowIcon />
                <span>
                  <b>{selectedAgent.last.from}</b> {selectedAgent.last.text}
                </span>
              </p>
            )}

            {onSteer &&
              (saying ? (
                <form
                  className="ui-acr__say"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = sayText.trim();
                    if (!trimmed) return;
                    handleSteerAction(selectedAgent, "message", trimmed);
                    setSayText("");
                    setSaying(false);
                  }}
                >
                  <input
                    ref={sayInputRef}
                    type="text"
                    className="ui-acr__say-input"
                    placeholder={`Tell ${selectedAgent.name}…`}
                    value={sayText}
                    onChange={(e) => setSayText(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="ui-acr__btn"
                    data-primary=""
                    data-icon=""
                    aria-label="Send"
                    disabled={!sayText.trim()}
                  >
                    <SendUpIcon />
                  </button>
                </form>
              ) : (
                <div className="ui-acr__acts">
                  <button
                    type="button"
                    className="ui-acr__btn"
                    onClick={() => setSaying(true)}
                  >
                    Message
                  </button>
                  {selectedAgent.status === "active" && (
                    <>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        onClick={() => handleSteerAction(selectedAgent, "pause")}
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        onClick={() => handleSteerAction(selectedAgent, "stop")}
                      >
                        Stop
                      </button>
                    </>
                  )}
                  {selectedAgent.status === "paused" && (
                    <>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        onClick={() => handleSteerAction(selectedAgent, "stop")}
                      >
                        Stop
                      </button>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        data-primary=""
                        onClick={() => handleSteerAction(selectedAgent, "resume")}
                      >
                        Resume
                      </button>
                    </>
                  )}
                  {selectedAgent.status === "waiting" && (
                    <>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        onClick={() => handleSteerAction(selectedAgent, "decline")}
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        className="ui-acr__btn"
                        data-primary=""
                        onClick={() => handleSteerAction(selectedAgent, "approve")}
                      >
                        Approve
                      </button>
                    </>
                  )}
                  {selectedAgent.status === "failed" && (
                    <button
                      type="button"
                      className="ui-acr__btn"
                      data-primary=""
                      onClick={() => handleSteerAction(selectedAgent, "retry")}
                    >
                      Retry
                    </button>
                  )}
                </div>
              ))}
          </>
        )}
      </div>

      <div className="ui-acr__sr" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </section>
  );
}

export default AgentCrew;
