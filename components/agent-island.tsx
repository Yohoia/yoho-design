"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type IslandStepKind =
  | "think"
  | "search"
  | "read"
  | "edit"
  | "run"
  | "write"
  | "tool";

export interface IslandStep {
  id: string;
  /** Picks the step's glyph in the panel – and its color while the agent is on it */
  kind?: IslandStepKind;
  /** What the agent does ("Reading session.ts") */
  label: string;
  /** Short fact on the right in the panel ("212 lines", "+12 −4") */
  detail?: string;
}

export interface IslandAgent {
  id?: string;
  name: string;
  color?: string;
}

export type IslandStatus = "idle" | "working" | "paused" | "done";

export interface AgentIslandProps {
  /** `{ id, kind?, label, detail? }` – the steps so far in order; the last one is the step the agent is on */
  steps: IslandStep[];
  /** The agent – its pixel mark comes from the id (or the name), in its color; blue by default */
  agent: IslandAgent;
  /** Where the run stands – a ring, a pause, a check. "working" by default */
  status?: IslandStatus;
  /** How far the run is, 0 to 1 – fills the ring; without it the ring spins */
  progress?: number;
  /** How long the run has taken, in seconds – shown as 0:42 next to the ring */
  elapsed?: number;
  /** What the pill says once the run is done – "Done" by default */
  summary?: string;
  /** Shown as the panel instead of the pill – controlled */
  open?: boolean;
  /** Starts shown as the panel – uncontrolled */
  defaultOpen?: boolean;
  /** The pill or the panel's head was clicked, Escape was pressed or someone clicked outside */
  onOpenChange?: (open: boolean) => void;
  /** true for Pause, false for Resume – without it there is no Pause button */
  onPauseChange?: (paused: boolean) => void;
  /** Stop was clicked – without it there is no Stop button */
  onStop?: () => void;
  /** The word screen readers put before the agent's name – "Agent" by default */
  label?: string;
  /** An extra class on the root */
  className?: string;
}

const STYLE_ID = "ui-isl-styles";

const RING_CIRCUMFERENCE = 2 * Math.PI * 6; // 37.69911184307752
const MAX_PILL_WIDTH = 360;
const PANEL_WIDTH = 340;
const PILL_HEIGHT = 36;
const PANEL_HEIGHT_BASE = 150;
const PANEL_HEIGHT_WITH_ACTS = 194;

const CSS = `
.ui-isl {
  --ui-isl-bg: var(--aui-surface, #ffffff);
  --ui-isl-ink: var(--aui-ink, #171717);
  --ui-isl-text: var(--aui-muted, #6b6b6b);
  --ui-isl-muted: #8a8a8a;
  --ui-isl-faint: #ececec;
  --ui-isl-act: #f4f4f5;
  --ui-isl-act-hover: #ebebed;
  --ui-isl-line: var(--aui-border, #ececec);
  --ui-isl-agent: rgba(0, 96, 226, 0.78);
  --ui-isl-blue: rgba(0, 96, 226, 0.77);
  --ui-isl-think: var(--aui-purple, #a651f0);
  --ui-isl-search: var(--aui-blue, #0190fe);
  --ui-isl-read: var(--aui-teal, #13b3a0);
  --ui-isl-edit: var(--aui-orange, #f28a2e);
  --ui-isl-run: var(--aui-pink, #ee3e9e);
  --ui-isl-write: var(--aui-amber, #e8b000);
  --ui-isl-tool: var(--aui-cyan, #14b3f0);
  --ui-isl-green: #22a55b;
  --ui-isl-red: #d93025;
  --ui-isl-stop: 9%;
  --ui-isl-stop-hover: 14%;
  --ui-isl-shim: rgba(0, 0, 0, 0.22);
  --ui-isl-focus: rgba(0, 96, 226, 0.7);
  --ui-isl-shadow:
    0 0 0 1px var(--ui-isl-line),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 6px 16px -10px rgba(0, 0, 0, 0.14);
  --ui-isl-shadow-open:
    0 0 0 1px var(--ui-isl-line),
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 16px 36px -16px rgba(0, 0, 0, 0.2);
  --ui-isl-morph: cubic-bezier(0.34, 1.26, 0.64, 1);
  --ui-isl-ease: cubic-bezier(0.32, 0.72, 0, 1);

  position: relative;
  display: block;
  width: var(--ui-isl-room, 360px);
  max-width: 100%;
  height: 36px;
  font-family: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-isl-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-isl *,
.ui-isl *::before,
.ui-isl *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-isl {
  --ui-isl-bg: var(--aui-surface, #000000);
  --ui-isl-ink: var(--aui-ink, #ededed);
  --ui-isl-text: var(--aui-muted, #a1a1a6);
  --ui-isl-muted: #7c7c82;
  --ui-isl-faint: #2a2a2e;
  --ui-isl-act: #1c1c1f;
  --ui-isl-act-hover: #26262a;
  --ui-isl-line: var(--aui-border, #2a2a2e);
  --ui-isl-agent: rgba(96, 156, 255, 1);
  --ui-isl-blue: rgba(77, 141, 255, 0.9);
  --ui-isl-think: #b98af0;
  --ui-isl-search: #4fb0fe;
  --ui-isl-read: #3cc9b6;
  --ui-isl-edit: #f2a15c;
  --ui-isl-run: #f06db5;
  --ui-isl-write: #e6c24d;
  --ui-isl-tool: #4fc8f5;
  --ui-isl-green: #7dcf9f;
  --ui-isl-red: #ff8a80;
  --ui-isl-stop: 15%;
  --ui-isl-stop-hover: 21%;
  --ui-isl-shim: rgba(255, 255, 255, 0.4);
  --ui-isl-focus: rgba(77, 141, 255, 0.8);
  --ui-isl-shadow:
    0 0 0 1px var(--ui-isl-line),
    0 8px 20px -10px rgba(0, 0, 0, 0.8);
  --ui-isl-shadow-open:
    0 0 0 1px var(--ui-isl-line),
    0 24px 48px -16px rgba(0, 0, 0, 0.9);
}

.ui-isl__shell {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  max-width: 100%;
  background: var(--ui-isl-bg);
  border-radius: 18px;
  box-shadow: var(--ui-isl-shadow);
  overflow: hidden;
  z-index: 1;
  transition:
    width 560ms var(--ui-isl-morph),
    height 560ms var(--ui-isl-morph),
    border-radius 560ms var(--ui-isl-ease),
    box-shadow 400ms ease;
}

.ui-isl[data-open] .ui-isl__shell {
  border-radius: 26px;
  box-shadow: var(--ui-isl-shadow-open);
  z-index: 20;
}

.ui-isl__body {
  width: 100%;
  height: 100%;
}

/* Closed pill */
.ui-isl__pill {
  appearance: none;
  border: 0;
  margin: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  width: 100%;
  height: 36px;
  padding: 0 11px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  border-radius: 18px;
  text-align: start;
  animation: ui-isl-in 360ms var(--ui-isl-ease) both;
}

.ui-isl__pill:focus-visible,
.ui-isl__head:focus-visible,
.ui-isl__act:focus-visible {
  outline: 2px solid var(--ui-isl-focus);
  outline-offset: -2px;
}

.ui-isl__say {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  height: 20px;
  overflow: hidden;
  color: var(--ui-isl-ink);
}

.ui-isl__now,
.ui-isl__gone {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 20px;
}

.ui-isl__now[data-in] {
  animation: ui-isl-say 360ms var(--ui-isl-ease) both;
}

.ui-isl__gone {
  position: absolute;
  inset: 0;
  pointer-events: none;
  animation: ui-isl-unsay 300ms var(--ui-isl-ease) forwards;
}

.ui-isl__time,
.ui-isl__status {
  flex: 0 0 auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-isl-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Hidden sizer */
.ui-isl__sizer {
  position: absolute;
  top: 0;
  left: 0;
  height: 36px;
  padding: 0 11px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  visibility: hidden;
  pointer-events: none;
  font: inherit;
  letter-spacing: inherit;
}

/* 3x3 pixel mark */
.ui-isl__mark {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: grid;
  grid-template-columns: repeat(3, 3px);
  grid-template-rows: repeat(3, 3px);
  gap: 1.5px;
  place-content: center;
}

.ui-isl__mark i {
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 0.75px;
  background: transparent;
}

.ui-isl__mark i[data-on] {
  background: var(--ui-isl-agent);
}

.ui-isl__mark[data-working] i[data-on] {
  animation: ui-isl-pixel 1.2s ease-in-out infinite both;
}

/* Status indicator */
.ui-isl__state {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: block;
  color: var(--ui-isl-muted);
}

.ui-isl__state[data-ring] {
  color: var(--ui-isl-blue);
}

.ui-isl__state[data-spin] {
  animation: ui-isl-spin 900ms linear infinite;
}

.ui-isl__state[data-done] {
  color: var(--ui-isl-green);
}

.ui-isl__state[data-done] path {
  animation: ui-isl-tick 420ms var(--ui-isl-ease) 120ms both;
}

.ui-isl__arc {
  transition: stroke-dasharray 400ms var(--ui-isl-ease);
}

/* Open panel */
.ui-isl__panel {
  width: var(--ui-isl-panel, 340px);
  max-width: 100%;
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  animation: ui-isl-in 420ms var(--ui-isl-ease) 60ms both;
}

.ui-isl__head {
  appearance: none;
  border: 0;
  margin: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  width: 100%;
  height: 24px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  border-radius: 8px;
  text-align: start;
}

.ui-isl__name {
  font-weight: 600;
  color: var(--ui-isl-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-isl__word {
  color: var(--ui-isl-muted);
  white-space: nowrap;
  margin-inline-end: auto;
}

/* Steps list */
.ui-isl__steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.ui-isl__step {
  height: 28px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--ui-isl-text);
  animation: ui-isl-row 420ms var(--ui-isl-ease) both;
}

.ui-isl__step[data-empty] {
  color: var(--ui-isl-muted);
  animation: none;
}

.ui-isl__glyph {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: block;
  color: var(--ui-isl-muted);
  transition: color 300ms ease;
}

.ui-isl__step[data-now][data-kind="think"] .ui-isl__glyph { color: var(--ui-isl-think); }
.ui-isl__step[data-now][data-kind="search"] .ui-isl__glyph { color: var(--ui-isl-search); }
.ui-isl__step[data-now][data-kind="read"] .ui-isl__glyph { color: var(--ui-isl-read); }
.ui-isl__step[data-now][data-kind="edit"] .ui-isl__glyph { color: var(--ui-isl-edit); }
.ui-isl__step[data-now][data-kind="run"] .ui-isl__glyph { color: var(--ui-isl-run); }
.ui-isl__step[data-now][data-kind="write"] .ui-isl__glyph { color: var(--ui-isl-write); }
.ui-isl__step[data-now][data-kind="tool"] .ui-isl__glyph { color: var(--ui-isl-tool); }

.ui-isl__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-isl__step[data-now] .ui-isl__label {
  font-weight: 500;
  color: var(--ui-isl-ink);
}

.ui-isl__step[data-live] .ui-isl__label {
  background: linear-gradient(
    90deg,
    var(--ui-isl-ink) 35%,
    var(--ui-isl-shim) 50%,
    var(--ui-isl-ink) 65%
  ) 100% 0 / 260% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-isl-shimmer 2.2s linear infinite;
}

.ui-isl__detail {
  flex: 0 0 auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-isl-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Action buttons */
.ui-isl__acts {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ui-isl__act {
  appearance: none;
  border: 0;
  margin: 0;
  flex: 1 1 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 16px;
  background: var(--ui-isl-act);
  color: var(--ui-isl-ink);
  font: inherit;
  font-weight: 600;
  letter-spacing: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 160ms ease, transform 120ms ease;
}

.ui-isl__act:hover {
  background: var(--ui-isl-act-hover);
}

.ui-isl__act:active {
  transform: scale(0.985);
}

.ui-isl__act[data-stop] {
  background: color-mix(in srgb, var(--ui-isl-red) var(--ui-isl-stop), transparent);
  color: var(--ui-isl-red);
}

.ui-isl__act[data-stop]:hover {
  background: color-mix(in srgb, var(--ui-isl-red) var(--ui-isl-stop-hover), transparent);
}

.ui-isl__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@keyframes ui-isl-pixel {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.2; }
}

@keyframes ui-isl-shimmer {
  from { background-position: 100% 0; }
  to { background-position: 0 0; }
}

@keyframes ui-isl-in {
  from {
    opacity: 0;
    filter: blur(6px);
    scale: 0.96;
  }
}

@keyframes ui-isl-say {
  from {
    opacity: 0;
    filter: blur(4px);
    translate: 0 7px;
  }
}

@keyframes ui-isl-unsay {
  to {
    opacity: 0;
    filter: blur(4px);
    translate: 0 -7px;
  }
}

@keyframes ui-isl-row {
  from {
    opacity: 0;
    translate: 0 6px;
  }
}

@keyframes ui-isl-tick {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}

@keyframes ui-isl-spin {
  to { rotate: 360deg; }
}

@media (prefers-reduced-motion: reduce) {
  .ui-isl,
  .ui-isl * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .ui-isl__gone {
    display: none !important;
  }
  .ui-isl__step[data-live] .ui-isl__label {
    background: none !important;
    color: var(--ui-isl-ink) !important;
    -webkit-background-clip: border-box !important;
    background-clip: border-box !important;
  }
}
`;

function ensureStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function getPixelMask(seed: string): boolean[] {
  const normalized = seed.trim().toLowerCase();
  if (normalized === "lumen") {
    return [
      true, false, true,
      true, true, true,
      false, true, false,
    ];
  }
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid = new Array<boolean>(9).fill(false);
  let lit = 0;
  for (let row = 0; row < 3; row++) {
    const outer = ((hash >>> (row * 2)) & 1) === 1;
    const center = ((hash >>> (row * 2 + 1)) & 1) === 1;
    grid[row * 3] = outer;
    grid[row * 3 + 2] = outer;
    grid[row * 3 + 1] = center;
    lit += (outer ? 2 : 0) + (center ? 1 : 0);
  }
  if (lit < 4) {
    grid[4] = true;
    grid[0] = true;
    grid[2] = true;
    grid[7] = true;
  } else if (lit === 9) {
    grid[6] = false;
    grid[8] = false;
  }
  return grid;
}

function PixelMark({
  seed,
  working,
}: {
  seed: string;
  working: boolean;
}) {
  const cells = useMemo(() => getPixelMask(seed), [seed]);
  return (
    <span
      className="ui-isl__mark"
      data-working={working ? "" : undefined}
      aria-hidden="true"
    >
      {cells.map((on, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return (
          <i
            key={idx}
            data-on={on ? "" : undefined}
            style={
              on && working
                ? { animationDelay: `${(row + col) * 120}ms` }
                : undefined
            }
          />
        );
      })}
    </span>
  );
}

function StateGlyph({
  status,
  progress,
}: {
  status: IslandStatus;
  progress?: number;
}) {
  if (status === "idle") return null;

  if (status === "done") {
    return (
      <svg
        className="ui-isl__state"
        data-done=""
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="8" fill="currentColor" fillOpacity="0.2" />
        <path
          d="M5 8.3l2 2 4-4.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
        />
      </svg>
    );
  }

  if (status === "paused") {
    return (
      <svg
        className="ui-isl__state"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <rect x="4.5" y="4" width="2.4" height="8" rx="0.8" fill="currentColor" />
        <rect x="9.1" y="4" width="2.4" height="8" rx="0.8" fill="currentColor" />
      </svg>
    );
  }

  const hasProgress = typeof progress === "number" && Number.isFinite(progress);
  const ratio = hasProgress
    ? Math.max(0.06, Math.min(1, progress))
    : 0.28;
  const dash = `${ratio * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;

  return (
    <svg
      className="ui-isl__state"
      data-ring=""
      data-spin={hasProgress ? undefined : ""}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="2"
      />
      <circle
        className="ui-isl__arc"
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={dash}
        transform="rotate(-90 8 8)"
      />
    </svg>
  );
}

function StepGlyph({
  kind,
  done,
}: {
  kind?: IslandStepKind;
  done: boolean;
}) {
  if (done) {
    return (
      <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  switch (kind) {
    case "think":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="6" cy="12" r="1.6" fill="currentColor" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
          <circle cx="18" cy="12" r="1.6" fill="currentColor" />
        </svg>
      );
    case "search":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M17.5 17.5L21 21M19.5 11a8.5 8.5 0 1 0-17 0 8.5 8.5 0 0 0 17 0Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "read":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M14 2.5H8.5A3.5 3.5 0 0 0 5 6v12a3.5 3.5 0 0 0 3.5 3.5h7A3.5 3.5 0 0 0 19 18V7.5l-5-5ZM14 2.5V6a1.5 1.5 0 0 0 1.5 1.5H19M9 13h6M9 17h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "edit":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M14.5 5.5l4 4M4 20l1-4.3L16.2 4.5a2.6 2.6 0 0 1 3.7 3.7L8.6 19.4 4 20Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "run":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M7.5 9l3 3-3 3M13 15h3.5M2.5 12c0-4.5 0-6.7 1.4-8.1S7.5 2.5 12 2.5s6.7 0 8.1 1.4 1.4 3.6 1.4 8.1 0 6.7-1.4 8.1-3.6 1.4-8.1 1.4-6.7 0-8.1-1.4S2.5 16.5 2.5 12Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "write":
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 6.5h16M4 12h12M4 17.5h8.5M17.5 14l2.5 2.5-4.2 4.2-2.8.3.3-2.8L17.5 14Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "tool":
    default:
      return (
        <svg className="ui-isl__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l2.8-2.8a5.2 5.2 0 0 1-7 7l-6.6 6.6a1.8 1.8 0 0 1-2.6-2.6l6.6-6.6a5.2 5.2 0 0 1 7-7l-3.2 2.4Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function AgentIsland({
  steps,
  agent,
  status = "working",
  progress,
  elapsed,
  summary = "Done",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onPauseChange,
  onStop,
  label = "Agent",
  className,
}: AgentIslandProps) {
  ensureStyles();

  const uid = useId();
  const panelId = `${uid}-p`;
  const rootRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const headRef = useRef<HTMLButtonElement>(null);
  const sizerRef = useRef<HTMLSpanElement>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const isOpen = isControlled ? openProp : uncontrolledOpen;

  const restoreFocusToPillRef = useRef(false);

  const setOpen = useCallback(
    (next: boolean, restorePillFocus = false) => {
      if (!next && restorePillFocus) {
        restoreFocusToPillRef.current = true;
      }
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  useEffect(() => {
    if (!isOpen && restoreFocusToPillRef.current) {
      restoreFocusToPillRef.current = false;
      pillRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false, true);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      if (!root.contains(e.target as Node)) {
        setOpen(false, false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, setOpen]);

  const currentStep = steps.length > 0 ? steps[steps.length - 1] : undefined;
  const pillText =
    status === "done"
      ? summary
      : status === "idle"
        ? "Ready"
        : currentStep?.label ?? (status === "paused" ? "Paused" : "Working");

  const statusWord =
    status === "working"
      ? "Working"
      : status === "paused"
        ? "Paused"
        : status === "done"
          ? "Done"
          : "Ready";

  const showTime = status !== "idle" && typeof elapsed === "number";
  const timeText = showTime ? formatElapsed(elapsed) : "";

  const [sayState, setSayState] = useState<{
    now: string;
    gone: string | null;
    key: number;
    animated: boolean;
  }>({
    now: pillText,
    gone: null,
    key: 0,
    animated: false,
  });

  useEffect(() => {
    setSayState((prev) => {
      if (prev.now === pillText) return prev;
      return {
        now: pillText,
        gone: prev.now,
        key: prev.key + 1,
        animated: true,
      };
    });
  }, [pillText]);

  useEffect(() => {
    if (!sayState.gone) return;
    const t = window.setTimeout(() => {
      setSayState((prev) => ({ ...prev, gone: null }));
    }, 320);
    return () => window.clearTimeout(t);
  }, [sayState.key, sayState.gone]);

  const [roomWidth, setRoomWidth] = useState(MAX_PILL_WIDTH);
  const [pillWidth, setPillWidth] = useState(220);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const measureRoom = () => {
      const w = root.clientWidth;
      if (w > 0) {
        setRoomWidth(Math.min(MAX_PILL_WIDTH, w));
      }
    };

    measureRoom();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measureRoom);
      ro.observe(root);
      return () => ro.disconnect();
    }
  }, []);

  useLayoutEffect(() => {
    const sizer = sizerRef.current;
    if (!sizer) return;
    const natural = Math.ceil(sizer.getBoundingClientRect().width);
    if (natural > 0) {
      setPillWidth(Math.min(roomWidth, natural));
    }
  }, [pillText, timeText, status, roomWidth]);

  const showActions =
    (status === "working" || status === "paused") &&
    Boolean(onPauseChange || onStop);

  const panelWidth = Math.min(PANEL_WIDTH, roomWidth);
  const shellWidth = isOpen ? panelWidth : pillWidth;
  const shellHeight = isOpen
    ? showActions
      ? PANEL_HEIGHT_WITH_ACTS
      : PANEL_HEIGHT_BASE
    : PILL_HEIGHT;

  const visibleSteps = steps.slice(-3);
  const rows: Array<IslandStep | null> = [
    visibleSteps[0] ?? null,
    visibleSteps[1] ?? null,
    visibleSteps[2] ?? null,
  ];

  const announcement =
    status === "done"
      ? `${label} ${agent.name}: ${summary}`
      : currentStep
        ? `${label} ${agent.name}: ${currentStep.label}`
        : "";

  const rootStyle: React.CSSProperties = {
    ["--ui-isl-room" as string]: `${MAX_PILL_WIDTH}px`,
    ["--ui-isl-panel" as string]: `${panelWidth}px`,
    ...(agent.color ? { ["--ui-isl-agent" as string]: agent.color } : {}),
  };

  const agentSeed = agent.id || agent.name;

  return (
    <div
      ref={rootRef}
      className={className ? `ui-isl ${className}` : "ui-isl"}
      data-status={status}
      data-open={isOpen ? "" : undefined}
      style={rootStyle}
    >
      <span ref={sizerRef} className="ui-isl__sizer" aria-hidden="true">
        <PixelMark seed={agentSeed} working={false} />
        <span>{pillText}</span>
        {showTime && <span className="ui-isl__time">{timeText}</span>}
        {status !== "idle" && <span className="ui-isl__state" />}
      </span>

      <div
        className="ui-isl__shell"
        style={{ width: `${shellWidth}px`, height: `${shellHeight}px` }}
      >
        {!isOpen ? (
          <div className="ui-isl__body">
            <button
              ref={pillRef}
              type="button"
              className="ui-isl__pill"
              aria-expanded={false}
              aria-controls={panelId}
              aria-label={`${label} ${agent.name}: ${pillText}. Show details`}
              onClick={() => setOpen(true)}
            >
              <PixelMark seed={agentSeed} working={status === "working"} />
              <span className="ui-isl__say" dir="auto">
                <span
                  key={sayState.key}
                  className="ui-isl__now"
                  data-in={sayState.animated ? "" : undefined}
                >
                  {sayState.now}
                </span>
                {sayState.gone !== null && (
                  <span
                    key={`g-${sayState.key}`}
                    className="ui-isl__gone"
                    aria-hidden="true"
                  >
                    {sayState.gone}
                  </span>
                )}
              </span>
              {showTime && (
                <span className="ui-isl__time" dir="ltr">
                  {timeText}
                </span>
              )}
              <StateGlyph status={status} progress={progress} />
            </button>
          </div>
        ) : (
          <div
            className="ui-isl__body ui-isl__panel"
            id={panelId}
            role="group"
            aria-label={`${label} ${agent.name}`}
          >
            <button
              ref={headRef}
              type="button"
              className="ui-isl__head"
              aria-expanded={true}
              aria-controls={panelId}
              onClick={() => setOpen(false, true)}
            >
              <PixelMark seed={agentSeed} working={status === "working"} />
              <span className="ui-isl__name" dir="auto">
                {agent.name}
              </span>
              <span className="ui-isl__word">{statusWord}</span>
              {showTime && (
                <span className="ui-isl__status" dir="ltr">
                  {timeText}
                </span>
              )}
              <StateGlyph status={status} progress={progress} />
            </button>

            <ol className="ui-isl__steps">
              {rows.map((step, index) => {
                if (!step) {
                  return (
                    <li
                      key={`empty-${index}`}
                      className="ui-isl__step"
                      data-empty=""
                    >
                      {index === 0 && steps.length === 0 ? "No steps yet" : ""}
                    </li>
                  );
                }

                const isLastVisible = index === visibleSteps.length - 1;
                const isNow =
                  isLastVisible &&
                  (status === "working" || status === "paused");
                const isLive = isNow && status === "working";
                const isFinished = !isNow;

                return (
                  <li
                    key={step.id}
                    className="ui-isl__step"
                    data-kind={step.kind}
                    data-now={isNow ? "" : undefined}
                    data-live={isLive ? "" : undefined}
                  >
                    <StepGlyph kind={step.kind} done={isFinished} />
                    <span className="ui-isl__label" dir="auto">
                      {step.label}
                    </span>
                    {step.detail && (
                      <span className="ui-isl__detail" dir="ltr">
                        {step.detail}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>

            {showActions && (
              <div className="ui-isl__acts">
                {onPauseChange && (
                  <button
                    type="button"
                    className="ui-isl__act"
                    onClick={() => onPauseChange(status !== "paused")}
                  >
                    {status === "paused" ? "Resume" : "Pause"}
                  </button>
                )}
                {onStop && (
                  <button
                    type="button"
                    className="ui-isl__act"
                    data-stop=""
                    onClick={onStop}
                  >
                    Stop
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <span className="ui-isl__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}

export default AgentIsland;
