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

const STYLE_ID = "ui-islc-styles";

const RING_CIRCUMFERENCE = 2 * Math.PI * 6; // 37.69911184307752
const MAX_PILL_WIDTH = 360;
const PANEL_WIDTH = 340;
const PILL_HEIGHT = 36;
const PANEL_HEIGHT_BASE = 150;
const PANEL_HEIGHT_WITH_ACTS = 194;

const CSS = `
.ui-islc {
  --ui-islc-bg: var(--aui-surface, #ffffff);
  --ui-islc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-islc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-islc-muted: rgba(0, 0, 0, 0.45);
  --ui-islc-faint: rgba(0, 0, 0, 0.08);
  --ui-islc-act: rgba(0, 0, 0, 0.04);
  --ui-islc-act-hover: rgba(0, 0, 0, 0.07);
  --ui-islc-agent: rgba(0, 96, 226, 0.78);
  --ui-islc-blue: rgba(0, 96, 226, 0.77);
  --ui-islc-think: var(--aui-purple, #a651f0);
  --ui-islc-search: var(--aui-blue, #0190fe);
  --ui-islc-read: var(--aui-teal, #13b3a0);
  --ui-islc-edit: var(--aui-orange, #f28a2e);
  --ui-islc-run: var(--aui-pink, #ee3e9e);
  --ui-islc-write: var(--aui-amber, #e8b000);
  --ui-islc-tool: var(--aui-cyan, #14b3f0);
  --ui-islc-green: #22a55b;
  --ui-islc-red: #d93025;
  --ui-islc-stop: 9%;
  --ui-islc-stop-hover: 14%;
  --ui-islc-shim: rgba(0, 0, 0, 0.22);
  --ui-islc-focus: rgba(0, 96, 226, 0.7);
  --ui-islc-shadow:
    0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.06)),
    0 1px 1px -1px rgba(0, 0, 0, 0.1),
    0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-islc-shadow-open:
    0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.06)),
    0 1px 1px -1px rgba(0, 0, 0, 0.1),
    0 4px 10px -4px rgba(0, 0, 0, 0.08);
  --ui-islc-morph: cubic-bezier(0.34, 1.26, 0.64, 1);
  --ui-islc-ease: cubic-bezier(0.32, 0.72, 0, 1);

  position: relative;
  display: block;
  width: var(--ui-islc-room, 360px);
  max-width: 100%;
  height: 36px;
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  line-height: 20px;
  letter-spacing: -0.15px;
  color: var(--ui-islc-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-islc *,
.ui-islc *::before,
.ui-islc *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-islc {
  --ui-islc-bg: #000000;
  --ui-islc-ink: rgba(255, 255, 255, 0.94);
  --ui-islc-text: rgba(255, 255, 255, 0.62);
  --ui-islc-muted: rgba(255, 255, 255, 0.42);
  --ui-islc-faint: rgba(255, 255, 255, 0.14);
  --ui-islc-act: rgba(255, 255, 255, 0.1);
  --ui-islc-act-hover: rgba(255, 255, 255, 0.16);
  --ui-islc-agent: rgba(96, 156, 255, 1);
  --ui-islc-blue: rgba(77, 141, 255, 0.9);
  --ui-islc-think: #b98af0;
  --ui-islc-search: #4fb0fe;
  --ui-islc-read: #3cc9b6;
  --ui-islc-edit: #f2a15c;
  --ui-islc-run: #f06db5;
  --ui-islc-write: #e6c24d;
  --ui-islc-tool: #4fc8f5;
  --ui-islc-green: #7dcf9f;
  --ui-islc-red: #ff8a80;
  --ui-islc-stop: 15%;
  --ui-islc-stop-hover: 21%;
  --ui-islc-shim: rgba(255, 255, 255, 0.4);
  --ui-islc-focus: rgba(77, 141, 255, 0.8);
  --ui-islc-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.1),
    0 8px 20px -10px rgba(0, 0, 0, 0.8);
  --ui-islc-shadow-open:
    0 0 0 1px rgba(255, 255, 255, 0.1),
    0 24px 48px -16px rgba(0, 0, 0, 0.9);
}

.ui-islc__shell {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  max-width: 100%;
  background: var(--ui-islc-bg);
  border-radius: 18px;
  box-shadow: var(--ui-islc-shadow);
  overflow: hidden;
  z-index: 1;
  transition:
    width 560ms var(--ui-islc-morph),
    height 560ms var(--ui-islc-morph),
    border-radius 560ms var(--ui-islc-ease),
    box-shadow 400ms ease;
}

.ui-islc[data-open] .ui-islc__shell {
  border-radius: 26px;
  box-shadow: var(--ui-islc-shadow-open);
  z-index: 20;
}

.ui-islc__body {
  width: 100%;
  height: 100%;
}

/* Closed pill */
.ui-islc__pill {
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
  animation: ui-islc-in 360ms var(--ui-islc-ease) both;
}

.ui-islc__pill:focus-visible,
.ui-islc__head:focus-visible,
.ui-islc__act:focus-visible {
  outline: 2px solid var(--ui-islc-focus);
  outline-offset: -2px;
}

.ui-islc__say {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  height: 20px;
  overflow: hidden;
  color: var(--ui-islc-ink);
}

.ui-islc__now,
.ui-islc__gone {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 20px;
}

.ui-islc__now[data-in] {
  animation: ui-islc-say 360ms var(--ui-islc-ease) both;
}

.ui-islc__gone {
  position: absolute;
  inset: 0;
  pointer-events: none;
  animation: ui-islc-unsay 300ms var(--ui-islc-ease) forwards;
}

.ui-islc__time,
.ui-islc__status {
  flex: 0 0 auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-islc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Hidden sizer for exact spring pill width */
.ui-islc__sizer {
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
.ui-islc__mark {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: grid;
  grid-template-columns: repeat(3, 3px);
  grid-template-rows: repeat(3, 3px);
  gap: 1.5px;
  place-content: center;
}

.ui-islc__mark i {
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 0.75px;
  background: transparent;
}

.ui-islc__mark i[data-on] {
  background: var(--ui-islc-agent);
}

.ui-islc__mark[data-working] i[data-on] {
  animation: ui-islc-pixel 1.2s ease-in-out infinite both;
}

/* Status indicator (ring / pause / check) */
.ui-islc__state {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: block;
  color: var(--ui-islc-muted);
}

.ui-islc__state[data-ring] {
  color: var(--ui-islc-blue);
}

.ui-islc__state[data-spin] {
  animation: ui-islc-spin 900ms linear infinite;
}

.ui-islc__state[data-done] {
  color: var(--ui-islc-green);
}

.ui-islc__state[data-done] path {
  animation: ui-islc-tick 420ms var(--ui-islc-ease) 120ms both;
}

.ui-islc__arc {
  transition: stroke-dasharray 400ms var(--ui-islc-ease);
}

/* Open panel */
.ui-islc__panel {
  width: var(--ui-islc-panel, 340px);
  max-width: 100%;
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  animation: ui-islc-in 420ms var(--ui-islc-ease) 60ms both;
}

.ui-islc__head {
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

.ui-islc__name {
  font-weight: 500;
  color: var(--ui-islc-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-islc__word {
  color: var(--ui-islc-muted);
  white-space: nowrap;
  margin-inline-end: auto;
}

/* Steps list */
.ui-islc__steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.ui-islc__step {
  height: 28px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--ui-islc-text);
  animation: ui-islc-row 420ms var(--ui-islc-ease) both;
}

.ui-islc__step[data-empty] {
  color: var(--ui-islc-muted);
  animation: none;
}

.ui-islc__glyph {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  display: block;
  color: var(--ui-islc-muted);
  transition: color 300ms ease;
}

.ui-islc__step[data-now][data-kind="think"] .ui-islc__glyph { color: var(--ui-islc-think); }
.ui-islc__step[data-now][data-kind="search"] .ui-islc__glyph { color: var(--ui-islc-search); }
.ui-islc__step[data-now][data-kind="read"] .ui-islc__glyph { color: var(--ui-islc-read); }
.ui-islc__step[data-now][data-kind="edit"] .ui-islc__glyph { color: var(--ui-islc-edit); }
.ui-islc__step[data-now][data-kind="run"] .ui-islc__glyph { color: var(--ui-islc-run); }
.ui-islc__step[data-now][data-kind="write"] .ui-islc__glyph { color: var(--ui-islc-write); }
.ui-islc__step[data-now][data-kind="tool"] .ui-islc__glyph { color: var(--ui-islc-tool); }

.ui-islc__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-islc__step[data-now] .ui-islc__label {
  color: var(--ui-islc-ink);
}

.ui-islc__step[data-live] .ui-islc__label {
  background: linear-gradient(
    90deg,
    var(--ui-islc-ink) 35%,
    var(--ui-islc-shim) 50%,
    var(--ui-islc-ink) 65%
  ) 100% 0 / 260% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-islc-shimmer 2.2s linear infinite;
}

.ui-islc__detail {
  flex: 0 0 auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-islc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Action buttons */
.ui-islc__acts {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ui-islc__act {
  appearance: none;
  border: 0;
  margin: 0;
  flex: 1 1 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 16px;
  background: var(--ui-islc-act);
  color: var(--ui-islc-ink);
  font: inherit;
  font-weight: 500;
  letter-spacing: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 160ms ease, transform 120ms ease;
}

.ui-islc__act:hover {
  background: var(--ui-islc-act-hover);
}

.ui-islc__act:active {
  transform: scale(0.985);
}

.ui-islc__act[data-stop] {
  background: color-mix(in srgb, var(--ui-islc-red) var(--ui-islc-stop), transparent);
  color: var(--ui-islc-red);
}

.ui-islc__act[data-stop]:hover {
  background: color-mix(in srgb, var(--ui-islc-red) var(--ui-islc-stop-hover), transparent);
}

.ui-islc__sr {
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

@keyframes ui-islc-pixel {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.2; }
}

@keyframes ui-islc-shimmer {
  from { background-position: 100% 0; }
  to { background-position: 0 0; }
}

@keyframes ui-islc-in {
  from {
    opacity: 0;
    filter: blur(6px);
    scale: 0.96;
  }
}

@keyframes ui-islc-say {
  from {
    opacity: 0;
    filter: blur(4px);
    translate: 0 7px;
  }
}

@keyframes ui-islc-unsay {
  to {
    opacity: 0;
    filter: blur(4px);
    translate: 0 -7px;
  }
}

@keyframes ui-islc-row {
  from {
    opacity: 0;
    translate: 0 6px;
  }
}

@keyframes ui-islc-tick {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}

@keyframes ui-islc-spin {
  to { rotate: 360deg; }
}

@media (prefers-reduced-motion: reduce) {
  .ui-islc,
  .ui-islc * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .ui-islc__gone {
    display: none !important;
  }
  .ui-islc__step[data-live] .ui-islc__label {
    background: none !important;
    color: var(--ui-islc-ink) !important;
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
      className="ui-islc__mark"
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
        className="ui-islc__state"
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
        className="ui-islc__state"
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
      className="ui-islc__state"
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
        className="ui-islc__arc"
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
      <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="6" cy="12" r="1.6" fill="currentColor" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
          <circle cx="18" cy="12" r="1.6" fill="currentColor" />
        </svg>
      );
    case "search":
      return (
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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
        <svg className="ui-islc__glyph" viewBox="0 0 24 24" aria-hidden="true">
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

  // Restore focus to pill button after closing via Escape or head click
  useEffect(() => {
    if (!isOpen && restoreFocusToPillRef.current) {
      restoreFocusToPillRef.current = false;
      pillRef.current?.focus();
    }
  }, [isOpen]);

  // Close on Escape and outside pointerdown when open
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

  // Track pill label transitions for upward blur-out / blur-in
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

  // Measure room width and pill sizer width for exact spring morph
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

  // Always show exactly 3 rows in the panel
  const visibleSteps = steps.slice(-3);
  const rows: Array<IslandStep | null> = [
    visibleSteps[0] ?? null,
    visibleSteps[1] ?? null,
    visibleSteps[2] ?? null,
  ];

  // Polite live announcement
  const announcement =
    status === "done"
      ? `${label} ${agent.name}: ${summary}`
      : currentStep
        ? `${label} ${agent.name}: ${currentStep.label}`
        : "";

  const rootStyle: React.CSSProperties = {
    ["--ui-islc-room" as string]: `${MAX_PILL_WIDTH}px`,
    ["--ui-islc-panel" as string]: `${panelWidth}px`,
    ...(agent.color ? { ["--ui-islc-agent" as string]: agent.color } : {}),
  };

  const agentSeed = agent.id || agent.name;

  return (
    <div
      ref={rootRef}
      className={className ? `ui-islc ${className}` : "ui-islc"}
      data-status={status}
      data-open={isOpen ? "" : undefined}
      style={rootStyle}
    >
      {/* Hidden pill sizer */}
      <span ref={sizerRef} className="ui-islc__sizer" aria-hidden="true">
        <PixelMark seed={agentSeed} working={false} />
        <span>{pillText}</span>
        {showTime && <span className="ui-islc__time">{timeText}</span>}
        {status !== "idle" && <span className="ui-islc__state" />}
      </span>

      <div
        className="ui-islc__shell"
        style={{ width: `${shellWidth}px`, height: `${shellHeight}px` }}
      >
        {!isOpen ? (
          <div className="ui-islc__body">
            <button
              ref={pillRef}
              type="button"
              className="ui-islc__pill"
              aria-expanded={false}
              aria-controls={panelId}
              aria-label={`${label} ${agent.name}: ${pillText}. Show details`}
              onClick={() => setOpen(true)}
            >
              <PixelMark seed={agentSeed} working={status === "working"} />
              <span className="ui-islc__say" dir="auto">
                <span
                  key={sayState.key}
                  className="ui-islc__now"
                  data-in={sayState.animated ? "" : undefined}
                >
                  {sayState.now}
                </span>
                {sayState.gone !== null && (
                  <span
                    key={`g-${sayState.key}`}
                    className="ui-islc__gone"
                    aria-hidden="true"
                  >
                    {sayState.gone}
                  </span>
                )}
              </span>
              {showTime && (
                <span className="ui-islc__time" dir="ltr">
                  {timeText}
                </span>
              )}
              <StateGlyph status={status} progress={progress} />
            </button>
          </div>
        ) : (
          <div
            className="ui-islc__body ui-islc__panel"
            id={panelId}
            role="group"
            aria-label={`${label} ${agent.name}`}
          >
            <button
              ref={headRef}
              type="button"
              className="ui-islc__head"
              aria-expanded={true}
              aria-controls={panelId}
              onClick={() => setOpen(false, true)}
            >
              <PixelMark seed={agentSeed} working={status === "working"} />
              <span className="ui-islc__name" dir="auto">
                {agent.name}
              </span>
              <span className="ui-islc__word">{statusWord}</span>
              {showTime && (
                <span className="ui-islc__status" dir="ltr">
                  {timeText}
                </span>
              )}
              <StateGlyph status={status} progress={progress} />
            </button>

            <ol className="ui-islc__steps">
              {rows.map((step, index) => {
                if (!step) {
                  return (
                    <li
                      key={`empty-${index}`}
                      className="ui-islc__step"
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
                    className="ui-islc__step"
                    data-kind={step.kind}
                    data-now={isNow ? "" : undefined}
                    data-live={isLive ? "" : undefined}
                  >
                    <StepGlyph kind={step.kind} done={isFinished} />
                    <span className="ui-islc__label" dir="auto">
                      {step.label}
                    </span>
                    {step.detail && (
                      <span className="ui-islc__detail" dir="ltr">
                        {step.detail}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>

            {showActions && (
              <div className="ui-islc__acts">
                {onPauseChange && (
                  <button
                    type="button"
                    className="ui-islc__act"
                    onClick={() => onPauseChange(status !== "paused")}
                  >
                    {status === "paused" ? "Resume" : "Pause"}
                  </button>
                )}
                {onStop && (
                  <button
                    type="button"
                    className="ui-islc__act"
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

      <span className="ui-islc__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}

export default AgentIsland;
