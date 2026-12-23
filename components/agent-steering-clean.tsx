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

export type SteerStepStatus = "done" | "active" | "pending";
export type SteerRunStatus = "running" | "paused" | "done";
export type SteerPicked = "next" | "now";

export interface SteerNote {
  id: string;
  text: string;
  picked?: SteerPicked;
}

export interface SteerStep {
  id: string;
  title: string;
  status?: SteerStepStatus;
  duration?: number;
  startedAt?: number | Date;
  notes?: SteerNote[];
}

export interface AgentSteeringProps {
  /** What the agent is working on, shown as the heading */
  title: string;
  /** Name of the agent or model, shown under the title */
  agent?: string;
  /** The plan: `{ id, title, status?, duration?, startedAt?, notes? }`. `status` is `"done"`, `"active"` or `"pending"` */
  steps: SteerStep[];
  /** Notes waiting for the next step: `{ id, text }`. Move one into a step's `notes` (same `id`, `picked` set) and it glides over */
  queue?: SteerNote[];
  /** The run. Clocks tick while running; when done the field closes */
  status?: SteerRunStatus;
  /** When the run started – the header clock ticks from here */
  startedAt?: number | Date;
  /** `↵` in the field: add the note to your queue */
  onQueue?: (text: string) => void;
  /** `⌘↵` (`Ctrl ↵`) in the field, or `"Now"` on a queued note. Shows the shortcut hint and the `Now` buttons */
  onInterrupt?: (text: string, queuedId?: string) => void;
  /** `✕` on a queued note */
  onRemove?: (id: string) => void;
  /** Shows Pause while running */
  onPause?: () => void;
  /** Shows Resume while paused */
  onResume?: () => void;
  /** Controlled field text, e.g. to prefill a suggestion */
  draft?: string;
  /** Called when the field text changes */
  onDraftChange?: (text: string) => void;
  /** Text in the empty field */
  placeholder?: string;
  /** Extra class on the root */
  className?: string;
}

const STYLE_ID = "ui-stc-styles";

const CSS = `
.ui-stc {
  --ui-stc-card: var(--aui-surface, #ffffff);
  --ui-stc-wash: rgba(0, 0, 0, 0.03);
  --ui-stc-ink: rgba(0, 0, 0, 0.88);
  --ui-stc-strong: #000000;
  --ui-stc-sub: rgba(0, 0, 0, 0.61);
  --ui-stc-muted: rgba(0, 0, 0, 0.45);
  --ui-stc-faint: rgba(0, 0, 0, 0.27);
  --ui-stc-line: rgba(0, 0, 0, 0.06);
  --ui-stc-rail: rgba(0, 0, 0, 0.15);
  --ui-stc-badge-bg: rgba(0, 0, 0, 0.06);
  --ui-stc-hover: rgba(0, 0, 0, 0.045);
  --ui-stc-accent: rgba(0, 96, 226, 0.765);
  --ui-stc-accent-bg: color-mix(in srgb, rgba(0, 96, 226, 0.765) 10%, transparent);
  --ui-stc-land-edge: color-mix(in srgb, rgba(0, 96, 226, 0.765) 35%, transparent);
  --ui-stc-amber: #e8b000;
  --ui-stc-green: #1e8a4f;
  --ui-stc-check: #ffffff;
  --ui-stc-send-bg: rgba(0, 0, 0, 0.88);
  --ui-stc-send-fg: #fcfcfc;
  --ui-stc-field-focus: rgba(0, 0, 0, 0.15);
  --ui-stc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-stc-ease: cubic-bezier(0.22, 1, 0.36, 1);

  width: 100%;
  max-width: 460px;
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-stc-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-stc *,
.ui-stc *::before,
.ui-stc *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-stc {
  --ui-stc-card: #1c1c1f;
  --ui-stc-wash: rgba(255, 255, 255, 0.04);
  --ui-stc-ink: rgba(255, 255, 255, 0.88);
  --ui-stc-strong: #ffffff;
  --ui-stc-sub: rgba(255, 255, 255, 0.62);
  --ui-stc-muted: rgba(255, 255, 255, 0.45);
  --ui-stc-faint: rgba(255, 255, 255, 0.28);
  --ui-stc-line: rgba(255, 255, 255, 0.08);
  --ui-stc-rail: rgba(255, 255, 255, 0.16);
  --ui-stc-badge-bg: rgba(255, 255, 255, 0.08);
  --ui-stc-hover: rgba(255, 255, 255, 0.07);
  --ui-stc-accent: #4fb0fe;
  --ui-stc-accent-bg: color-mix(in srgb, #4fb0fe 14%, transparent);
  --ui-stc-land-edge: color-mix(in srgb, #4fb0fe 42%, transparent);
  --ui-stc-amber: #e6c24d;
  --ui-stc-green: #5fc88a;
  --ui-stc-check: #1c1c1f;
  --ui-stc-send-bg: rgba(255, 255, 255, 0.92);
  --ui-stc-send-fg: #141416;
  --ui-stc-field-focus: rgba(255, 255, 255, 0.2);
  --ui-stc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
}

.ui-stc__card {
  overflow: hidden;
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--ui-stc-card);
  box-shadow: var(--ui-stc-shadow);
}

.ui-stc__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 12px 12px 14px;
}

.ui-stc__spark {
  width: 16px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-stc-accent);
  transition: color 200ms ease;
}

.ui-stc[data-status="paused"] .ui-stc__spark {
  color: var(--ui-stc-amber);
}

.ui-stc[data-status="done"] .ui-stc__spark {
  color: var(--ui-stc-green);
}

.ui-stc__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ui-stc__title {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-stc-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-stc__sub {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-stc-muted);
}

.ui-stc__agent {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-stc__dot {
  margin: 0 6px;
  color: var(--ui-stc-faint);
  flex: none;
}

.ui-stc__count {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex: none;
}

.ui-stc__state {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-stc-sub);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-stc__pulse {
  position: relative;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ui-stc-accent);
  flex: none;
}

.ui-stc[data-status="running"] .ui-stc__pulse::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 999px;
  background: var(--ui-stc-accent);
  animation: ui-stc-pulse 1600ms ease-out infinite;
}

.ui-stc[data-status="paused"] .ui-stc__pulse {
  background: var(--ui-stc-amber);
}

.ui-stc[data-status="done"] .ui-stc__pulse {
  background: var(--ui-stc-green);
}

.ui-stc__icon-btn {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  padding: 0;
  flex: none;
  background: var(--ui-stc-card);
  box-shadow: var(--ui-stc-shadow);
  color: var(--ui-stc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, transform 100ms ease;
}

.ui-stc__icon-btn:hover {
  background: var(--ui-stc-hover);
  color: var(--ui-stc-ink);
}

.ui-stc__icon-btn:active {
  transform: scale(0.96);
}

.ui-stc__icon-btn:focus-visible {
  outline: 2px solid var(--ui-stc-accent);
  outline-offset: 2px;
}

.ui-stc__plan {
  margin: 0;
  padding: 10px 14px 12px;
  list-style: none;
  border-top: 0.5px solid var(--ui-stc-line);
}

.ui-stc__step {
  position: relative;
  padding: 5px 0;
  transition: opacity 220ms ease;
}

.ui-stc__step[data-faded="true"] {
  opacity: 0.4;
}

.ui-stc__step:not(:last-child)::after {
  content: "";
  position: absolute;
  left: 7.5px;
  top: 25px;
  bottom: -3px;
  width: 0.5px;
  background: var(--ui-stc-rail);
  pointer-events: none;
}

.ui-stc__step-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 20px;
}

.ui-stc__step-icon {
  width: 16px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.ui-stc__step[data-step-status="done"] .ui-stc__step-icon {
  color: var(--ui-stc-accent);
  animation: ui-stc-pop 280ms var(--ui-stc-ease) both;
}

.ui-stc__step[data-step-status="active"] .ui-stc__step-icon {
  color: var(--ui-stc-accent);
}

.ui-stc__step[data-step-status="pending"] .ui-stc__step-icon {
  color: var(--ui-stc-faint);
}

.ui-stc__spin {
  display: block;
  animation: ui-stc-spin 900ms linear infinite;
}

.ui-stc[data-status="paused"] .ui-stc__spin {
  animation-play-state: paused;
}

.ui-stc__step-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
  overflow-wrap: break-word;
  transition: color 180ms ease;
}

.ui-stc__step[data-step-status="done"] .ui-stc__step-title {
  color: var(--ui-stc-sub);
}

.ui-stc__step[data-step-status="pending"] .ui-stc__step-title {
  color: var(--ui-stc-muted);
}

.ui-stc__step[data-step-status="active"] .ui-stc__step-title {
  font-weight: 500;
  color: var(--ui-stc-strong);
}

.ui-stc[data-status="running"] .ui-stc__step[data-step-status="active"] .ui-stc__step-title {
  background: linear-gradient(
    90deg,
    var(--ui-stc-strong) 0%,
    var(--ui-stc-strong) 34%,
    var(--ui-stc-muted) 50%,
    var(--ui-stc-strong) 66%,
    var(--ui-stc-strong) 100%
  );
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-stc-shimmer 2200ms linear infinite;
}

.ui-stc__step-time {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-stc-faint);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-stc__note {
  margin: 4px 0 2px 26px;
  padding: 4px 8px 4px 6px;
  border-radius: 6px;
  background: var(--ui-stc-wash);
  box-shadow: inset 0 0 0 0.5px var(--ui-stc-line);
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-stc-ink);
  position: relative;
}

.ui-stc__note[data-landed="true"] {
  animation: ui-stc-land 1400ms ease both;
}

.ui-stc__note-arrow {
  width: 12px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-stc-muted);
}

.ui-stc__note-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.ui-stc__note-tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--ui-stc-accent);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
}

.ui-stc__queue-wrap {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 340ms var(--ui-stc-ease), opacity 220ms ease;
}

.ui-stc__queue-wrap[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}

.ui-stc__queue-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-stc__queue {
  padding: 10px 12px 2px 14px;
  border-top: 0.5px solid var(--ui-stc-line);
}

.ui-stc__label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ui-stc-muted);
}

.ui-stc__label span {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--ui-stc-badge-bg);
  color: var(--ui-stc-sub);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
}

.ui-stc__chips {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ui-stc__chip {
  position: relative;
  min-height: 32px;
  padding: 4px 4px 4px 10px;
  border-radius: 8px;
  background: var(--ui-stc-card);
  box-shadow: var(--ui-stc-shadow);
  display: flex;
  align-items: center;
  gap: 6px;
  animation: ui-stc-chip-in 220ms var(--ui-stc-ease) both;
}

.ui-stc__chip::before {
  content: "";
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: 0;
  width: 2px;
  border-radius: 0 2px 2px 0;
  background: var(--ui-stc-accent);
}

.ui-stc__chip-text {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-stc-ink);
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.ui-stc__chip-btn {
  height: 24px;
  padding: 0 8px 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-stc-sub);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-stc__chip-btn:hover {
  background: var(--ui-stc-accent-bg);
  color: var(--ui-stc-accent);
}

.ui-stc__chip-btn:focus-visible {
  outline: 2px solid var(--ui-stc-accent);
  outline-offset: -1px;
}

.ui-stc__chip-x {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  padding: 0;
  flex: none;
  background: transparent;
  color: var(--ui-stc-faint);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-stc__chip-x:hover {
  background: var(--ui-stc-hover);
  color: var(--ui-stc-ink);
}

.ui-stc__chip-x:focus-visible {
  outline: 2px solid var(--ui-stc-accent);
  outline-offset: -1px;
}

.ui-stc__compose {
  padding: 10px 12px 10px 14px;
  border-top: 0.5px solid var(--ui-stc-line);
  transition: border-color 220ms ease;
}

.ui-stc__queue-wrap[data-open="true"] + .ui-stc__compose {
  border-top-color: transparent;
}

.ui-stc__field {
  min-height: 36px;
  padding: 4px 4px 4px 10px;
  border-radius: 8px;
  background: var(--ui-stc-wash);
  box-shadow: inset 0 0 0 0.5px var(--ui-stc-line);
  display: flex;
  align-items: flex-end;
  gap: 8px;
  transition: background-color 160ms ease, box-shadow 160ms ease, opacity 180ms ease;
}

.ui-stc__field:focus-within {
  background: var(--ui-stc-card);
  box-shadow: inset 0 0 0 0.5px var(--ui-stc-field-focus);
}

.ui-stc__compose[data-disabled="true"] .ui-stc__field {
  opacity: 0.6;
}

.ui-stc__textarea {
  flex: 1;
  min-width: 0;
  height: 20px;
  min-height: 20px;
  max-height: 96px;
  margin: 4px 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ui-stc-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  resize: none;
  outline: none;
  overflow-y: auto;
}

.ui-stc__textarea:focus,
.ui-stc__textarea:focus-visible {
  outline: none;
  box-shadow: none;
}

.ui-stc__textarea::placeholder {
  color: var(--ui-stc-muted);
}

.ui-stc__textarea:disabled {
  cursor: not-allowed;
}

.ui-stc__send {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  padding: 0;
  flex: none;
  background: var(--ui-stc-send-bg);
  color: var(--ui-stc-send-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity 150ms ease, transform 100ms ease;
}

.ui-stc__send:disabled {
  opacity: 0.18;
  cursor: default;
}

.ui-stc__send:hover:not(:disabled) {
  opacity: 0.88;
}

.ui-stc__send:active:not(:disabled) {
  transform: scale(0.95);
}

.ui-stc__send:focus-visible {
  outline: 2px solid var(--ui-stc-accent);
  outline-offset: 2px;
}

.ui-stc__hint {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-stc-muted);
}

.ui-stc__hint-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ui-stc__hint kbd {
  min-width: 16px;
  height: 16px;
  padding: 0 3px;
  border-radius: 4px;
  background: var(--ui-stc-card);
  box-shadow: var(--ui-stc-shadow);
  color: var(--ui-stc-sub);
  font-family: inherit;
  font-size: 10px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-stc__sr {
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

@keyframes ui-stc-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ui-stc-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-stc-pulse {
  from {
    opacity: 0.45;
    transform: scale(0.6);
  }
  to {
    opacity: 0;
    transform: scale(1.8);
  }
}

@keyframes ui-stc-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@keyframes ui-stc-land {
  0%, 30% {
    background-color: var(--ui-stc-accent-bg);
    box-shadow: inset 0 0 0 0.5px var(--ui-stc-land-edge);
  }
  100% {
    background-color: var(--ui-stc-wash);
    box-shadow: inset 0 0 0 0.5px var(--ui-stc-line);
  }
}

@keyframes ui-stc-chip-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@container (max-width: 380px) {
  .ui-stc__head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    row-gap: 6px;
    padding: 12px;
  }
  .ui-stc__state {
    grid-column: 2 / -1;
    grid-row: 2;
  }
  .ui-stc__icon-btn {
    grid-column: 3;
    grid-row: 1;
  }
  .ui-stc__plan,
  .ui-stc__queue,
  .ui-stc__compose {
    padding-left: 12px;
    padding-right: 12px;
  }
}

@media (pointer: coarse) {
  .ui-stc__icon-btn,
  .ui-stc__send {
    width: 34px;
    height: 34px;
  }
  .ui-stc__chip-btn {
    height: 30px;
  }
  .ui-stc__chip-x {
    width: 30px;
    height: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-stc *,
  .ui-stc *::before,
  .ui-stc *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-stc[data-status="running"] .ui-stc__step[data-step-status="active"] .ui-stc__step-title {
    background: none;
    -webkit-text-fill-color: currentColor;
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

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function toMs(value?: number | Date): number | null {
  if (value === undefined) return null;
  return typeof value === "number" ? value : value.getTime();
}

function formatRunElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function formatStepDuration(ms: number): string {
  const clamped = Math.max(0, ms);
  const secs = clamped / 1000;
  if (secs < 60) return `${secs.toFixed(1)}s`;
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 14 14" width={14} height={14} fill="none" aria-hidden="true">
      <path d="M7 1.2c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8C6.6 7.9 5.1 6.4 2.2 6 5.1 5.6 6.6 4.1 7 1.2Z" fill="currentColor" />
      <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-hidden="true">
      <rect x="4.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" />
      <rect x="9.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" />
    </svg>
  );
}

function ResumeIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-hidden="true">
      <path d="M5 3.6v8.8c0 .6.6.9 1.1.6l6.6-4.4a.7.7 0 0 0 0-1.2L6.1 3c-.5-.3-1.1 0-1.1.6Z" fill="currentColor" />
    </svg>
  );
}

function StepDoneIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="currentColor" />
      <path d="m5.4 8.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--ui-stc-check)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StepActiveIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" className="ui-stc__spin" aria-hidden="true">
      <circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.6" />
      <path d="M8 2.2a5.8 5.8 0 0 1 5.8 5.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function StepPendingIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.2" />
    </svg>
  );
}

function NoteArrowIcon() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} fill="none" aria-hidden="true">
      <path d="M3 2.4v3.4c0 .9.7 1.6 1.6 1.6h4.6M7.6 5.6l1.8 1.8-1.8 1.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NoteCheckIcon() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} fill="none" aria-hidden="true">
      <path d="m2.8 6.2 2 2 4.4-4.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} fill="none" aria-hidden="true">
      <path d="M6.9 1 2.6 6.6h3l-.5 4.4 4.3-5.6h-3L6.9 1Z" fill="currentColor" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} fill="none" aria-hidden="true">
      <path d="m3.4 3.4 5.2 5.2M8.6 3.4 3.4 8.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SendUpIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-hidden="true">
      <path d="M8 12.6V3.6M4.2 7.2 8 3.4l3.8 3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AgentSteering({
  title,
  agent,
  steps,
  queue = [],
  status = "running",
  startedAt,
  onQueue,
  onInterrupt,
  onRemove,
  onPause,
  onResume,
  draft: controlledDraft,
  onDraftChange,
  placeholder = "Steer the agent…",
  className,
}: AgentSteeringProps) {
  ensureStyles();

  const reactId = useId();
  const hintId = `${reactId}-hint`;

  const isControlledDraft = controlledDraft !== undefined;
  const [internalDraft, setInternalDraft] = useState("");
  const draft = isControlledDraft ? controlledDraft : internalDraft;

  const setDraftValue = useCallback(
    (value: string) => {
      if (!isControlledDraft) setInternalDraft(value);
      onDraftChange?.(value);
    },
    [isControlledDraft, onDraftChange],
  );

  const [announcement, setAnnouncement] = useState("");
  const [landedIds, setLandedIds] = useState<Set<string>>(() => new Set());
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [isMac, setIsMac] = useState(true);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const justSubmittedRef = useRef(false);
  const queueElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const queueRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const noteElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const seenNoteIdsRef = useRef<Set<string>>(new Set());
  const autoStepStartRef = useRef<Map<string, number>>(new Map());
  const pausedAtRef = useRef<number | null>(null);
  const pausedTotalRef = useRef<number>(0);
  const doneAtRef = useRef<number | null>(null);
  const prevStatusRef = useRef<SteerRunStatus>(status);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setIsMac(/Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent));
    }
  }, []);

  // Auto-resize textarea cleanly with its content
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!draft) {
      el.style.height = "20px";
      return;
    }
    el.style.height = "20px";
    el.style.height = `${Math.min(96, Math.max(20, el.scrollHeight))}px`;
  }, [draft]);

  // Pause-aware clock bookkeeping
  useEffect(() => {
    const prev = prevStatusRef.current;
    const now = Date.now();
    if (status === "paused" && prev !== "paused") {
      pausedAtRef.current = now;
      setAnnouncement("Run paused");
    } else if (status === "running" && prev === "paused") {
      if (pausedAtRef.current !== null) {
        pausedTotalRef.current += now - pausedAtRef.current;
        pausedAtRef.current = null;
      }
      setNowTick(now);
      setAnnouncement("Run resumed");
    } else if (status === "done" && prev !== "done") {
      doneAtRef.current = now;
      setAnnouncement("Run finished");
    } else if (status === "running" && prev === "done") {
      doneAtRef.current = null;
      pausedAtRef.current = null;
      pausedTotalRef.current = 0;
      setNowTick(now);
    }
    prevStatusRef.current = status;
  }, [status]);

  // Live 100ms clock tick while running
  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [status]);

  // Auto-start tracking for active steps without explicit startedAt
  useEffect(() => {
    const now = Date.now();
    for (const s of steps) {
      if (s.status === "active" && s.startedAt === undefined && !autoStepStartRef.current.has(s.id)) {
        autoStepStartRef.current.set(s.id, now);
      } else if (s.status !== "active") {
        autoStepStartRef.current.delete(s.id);
      }
    }
  }, [steps]);

  // FLIP glide when a note moves from queue into a step's notes (620ms) + landing highlight
  useLayoutEffect(() => {
    const newlyLanded: string[] = [];
    const currentStepNotes = new Map<string, SteerNote>();

    for (const step of steps) {
      for (const note of step.notes ?? []) {
        currentStepNotes.set(note.id, note);
        if (!seenNoteIdsRef.current.has(note.id)) {
          seenNoteIdsRef.current.add(note.id);
          newlyLanded.push(note.id);

          const fromRect = queueRectsRef.current.get(note.id);
          const toEl = noteElsRef.current.get(note.id);
          if (fromRect && toEl && !prefersReducedMotion()) {
            const toRect = toEl.getBoundingClientRect();
            const dx = fromRect.left - toRect.left;
            const dy = fromRect.top - toRect.top;
            const sx = toRect.width > 0 ? fromRect.width / toRect.width : 1;
            const sy = toRect.height > 0 ? fromRect.height / toRect.height : 1;

            toEl.style.transition = "none";
            toEl.style.transformOrigin = "top left";
            toEl.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
            toEl.style.zIndex = "6";
            void toEl.getBoundingClientRect();
            toEl.style.transition = "transform 620ms cubic-bezier(0.22, 1, 0.36, 1)";
            toEl.style.transform = "";

            const cleanup = () => {
              toEl.style.transition = "";
              toEl.style.transformOrigin = "";
              toEl.style.transform = "";
              toEl.style.zIndex = "";
              toEl.removeEventListener("transitionend", cleanup);
            };
            toEl.addEventListener("transitionend", cleanup);
            window.setTimeout(cleanup, 660);
          }
        }
      }
    }

    if (newlyLanded.length > 0) {
      const latestNote = currentStepNotes.get(newlyLanded[newlyLanded.length - 1]);
      if (latestNote) {
        setAnnouncement(
          latestNote.picked === "now"
            ? `Interrupted with: ${latestNote.text}`
            : `Picked up note: ${latestNote.text}`,
        );
      }

      setLandedIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyLanded) next.add(id);
        return next;
      });
      window.setTimeout(() => {
        setLandedIds((prev) => {
          const next = new Set(prev);
          for (const id of newlyLanded) next.delete(id);
          return next;
        });
      }, 1500);
    }

    // Snapshot current queued chip positions for the next transition
    const nextRects = new Map<string, DOMRect>();
    queueElsRef.current.forEach((el, id) => {
      nextRects.set(id, el.getBoundingClientRect());
    });
    queueRectsRef.current = nextRects;
  }, [steps, queue]);

  const effectiveNow =
    status === "paused" && pausedAtRef.current !== null
      ? pausedAtRef.current
      : status === "done" && doneAtRef.current !== null
        ? doneAtRef.current
        : nowTick;

  const startedAtMs = toMs(startedAt);
  const headerElapsedMs =
    startedAtMs !== null
      ? Math.max(0, effectiveNow - startedAtMs - pausedTotalRef.current)
      : null;

  const activeIndex = useMemo(
    () => steps.findIndex((s) => s.status === "active"),
    [steps],
  );

  const stepCountText = useMemo(() => {
    if (status === "done") {
      return `${steps.length} ${steps.length === 1 ? "step" : "steps"}`;
    }
    const idx =
      activeIndex !== -1
        ? activeIndex + 1
        : Math.min(
            steps.length,
            steps.filter((s) => s.status === "done").length + 1,
          );
    return `Step ${idx} of ${steps.length}`;
  }, [status, steps, activeIndex]);

  const stateLabel = useMemo(() => {
    if (status === "paused") return "Paused";
    if (status === "done") {
      return headerElapsedMs !== null
        ? `Done in ${formatRunElapsed(headerElapsedMs)}`
        : "Done";
    }
    return headerElapsedMs !== null
      ? `Running · ${formatRunElapsed(headerElapsedMs)}`
      : "Running";
  }, [status, headerElapsedMs]);

  const handleQueueSubmit = useCallback(() => {
    if (status === "done") return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    justSubmittedRef.current = true;
    window.setTimeout(() => {
      justSubmittedRef.current = false;
    }, 50);
    onQueue?.(trimmed);
    setDraftValue("");
    setAnnouncement(`Queued for the next step: ${trimmed}`);
  }, [status, draft, onQueue, setDraftValue]);

  const handleInterruptSubmit = useCallback(() => {
    if (status === "done" || !onInterrupt) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    justSubmittedRef.current = true;
    window.setTimeout(() => {
      justSubmittedRef.current = false;
    }, 50);
    onInterrupt(trimmed);
    setDraftValue("");
    setAnnouncement(`Interrupted with: ${trimmed}`);
  }, [status, draft, onInterrupt, setDraftValue]);

  const canSend = status !== "done" && draft.trim().length > 0;
  const showPauseBtn =
    (status === "running" && Boolean(onPause)) ||
    (status === "paused" && Boolean(onResume));

  return (
    <div
      className={className ? `ui-stc ${className}` : "ui-stc"}
      data-status={status}
    >
      <div className="ui-stc__card">
        <div className="ui-stc__head">
          <span className="ui-stc__spark" aria-hidden="true">
            <SparkIcon />
          </span>

          <div className="ui-stc__meta">
            <h3 className="ui-stc__title">{title}</h3>
            <div className="ui-stc__sub">
              {agent && <span className="ui-stc__agent">{agent}</span>}
              {agent && <span className="ui-stc__dot" aria-hidden="true">·</span>}
              <span className="ui-stc__count">{stepCountText}</span>
            </div>
          </div>

          <span className="ui-stc__state">
            <span className="ui-stc__pulse" aria-hidden="true" />
            <span>{stateLabel}</span>
          </span>

          {showPauseBtn && (
            <button
              type="button"
              className="ui-stc__icon-btn"
              aria-label={status === "paused" ? "Resume the run" : "Pause the run"}
              onClick={status === "paused" ? onResume : onPause}
            >
              {status === "paused" ? <ResumeIcon /> : <PauseIcon />}
            </button>
          )}
        </div>

        <ol className="ui-stc__plan" aria-label="Plan">
          {steps.map((step) => {
            const stepStatus: SteerStepStatus = step.status ?? "pending";
            const stepStartMs = toMs(step.startedAt) ?? autoStepStartRef.current.get(step.id) ?? null;

            let timeLabel: string | null = null;
            if (stepStatus === "done" && step.duration !== undefined) {
              timeLabel = formatStepDuration(step.duration);
            } else if (stepStatus === "active") {
              if (step.duration !== undefined) {
                timeLabel = formatStepDuration(step.duration);
              } else if (stepStartMs !== null) {
                timeLabel = formatStepDuration(Math.max(0, effectiveNow - stepStartMs));
              }
            }

            return (
              <li
                key={step.id}
                className="ui-stc__step"
                data-step-status={stepStatus}
                aria-current={status !== "done" && stepStatus === "active" ? "step" : undefined}
              >
                <div className="ui-stc__step-row">
                  <span className="ui-stc__step-icon" aria-hidden="true">
                    {stepStatus === "done" ? (
                      <StepDoneIcon />
                    ) : stepStatus === "active" ? (
                      <StepActiveIcon />
                    ) : (
                      <StepPendingIcon />
                    )}
                  </span>
                  <span className="ui-stc__step-title">{step.title}</span>
                  {timeLabel && <span className="ui-stc__step-time">{timeLabel}</span>}
                </div>

                {step.notes && step.notes.length > 0 && (
                  <>
                    {step.notes.map((note) => {
                      const isNow = note.picked === "now";
                      return (
                        <div
                          key={note.id}
                          ref={(el) => {
                            if (el) noteElsRef.current.set(note.id, el);
                            else noteElsRef.current.delete(note.id);
                          }}
                          className="ui-stc__note"
                          data-picked={note.picked ?? "next"}
                          data-landed={landedIds.has(note.id) ? "true" : undefined}
                        >
                          <span className="ui-stc__note-arrow" aria-hidden="true">
                            <NoteArrowIcon />
                          </span>
                          <span className="ui-stc__note-text">{note.text}</span>
                          <span className="ui-stc__note-tag">
                            <NoteCheckIcon />
                            <span>{isNow ? "Interrupted" : "Picked up"}</span>
                          </span>
                        </div>
                      );
                    })}
                  </>
                )}
              </li>
            );
          })}
        </ol>

        <div className="ui-stc__queue-wrap" data-open={queue.length > 0 ? "true" : "false"}>
          <div className="ui-stc__queue-inner">
            <div className="ui-stc__queue">
              <div className="ui-stc__label">
                Queued for the next step
                <span>{queue.length}</span>
              </div>
              <div className="ui-stc__chips">
                {queue.map((note) => (
                  <div
                    key={note.id}
                    ref={(el) => {
                      if (el) queueElsRef.current.set(note.id, el);
                      else queueElsRef.current.delete(note.id);
                    }}
                    className="ui-stc__chip"
                  >
                    <span className="ui-stc__chip-text">{note.text}</span>
                    {onInterrupt && status !== "done" && (
                      <button
                        type="button"
                        className="ui-stc__chip-btn"
                        onClick={() => {
                          onInterrupt(note.text, note.id);
                          setAnnouncement(`Interrupted with: ${note.text}`);
                        }}
                      >
                        <BoltIcon />
                        <span>Now</span>
                      </button>
                    )}
                    {onRemove && (
                      <button
                        type="button"
                        className="ui-stc__chip-x"
                        aria-label={`Remove "${note.text}"`}
                        onClick={() => {
                          onRemove(note.id);
                          setAnnouncement(`Removed queued note: ${note.text}`);
                        }}
                      >
                        <CloseIcon />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="ui-stc__compose" data-disabled={status === "done" ? "true" : undefined}>
          <div className="ui-stc__field">
            <textarea
              ref={textareaRef}
              rows={1}
              className="ui-stc__textarea"
              aria-label="Steer the agent"
              aria-describedby={hintId}
              placeholder={status === "done" ? "The run has finished" : placeholder}
              disabled={status === "done"}
              value={draft}
              onChange={(e) => {
                if (justSubmittedRef.current && (e.target.value === "\n" || e.target.value === "\r\n")) {
                  justSubmittedRef.current = false;
                  setDraftValue("");
                  return;
                }
                justSubmittedRef.current = false;
                setDraftValue(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  if (draft.length > 0) {
                    e.preventDefault();
                    setDraftValue("");
                  }
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (e.metaKey || e.ctrlKey) {
                    handleInterruptSubmit();
                  } else {
                    handleQueueSubmit();
                  }
                }
              }}
            />
            <button
              type="button"
              className="ui-stc__send"
              aria-label="Queue for the next step"
              disabled={!canSend}
              onClick={handleQueueSubmit}
            >
              <SendUpIcon />
            </button>
          </div>

          <div id={hintId} className="ui-stc__hint">
            {status === "done" ? (
              <span>Notes still in the queue were not used</span>
            ) : (
              <>
                <span className="ui-stc__hint-item">
                  <kbd>↵</kbd>
                  <span>next step</span>
                </span>
                {onInterrupt && (
                  <span className="ui-stc__hint-item">
                    <kbd>{isMac ? "⌘" : "Ctrl"}</kbd>
                    <kbd>↵</kbd>
                    <span>interrupt now</span>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="ui-stc__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AgentSteering;
