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

const STYLE_ID = "ui-st-styles";

const CSS = `
.ui-st {
  --ui-st-tray: #f0f0f0;
  --ui-st-card: #ffffff;
  --ui-st-wash: #f5f5f5;
  --ui-st-line: #ececec;
  --ui-st-rail: #e2e2e5;
  --ui-st-ink: #171717;
  --ui-st-sub: #525252;
  --ui-st-muted: #737373;
  --ui-st-faint: #a1a1aa;
  --ui-st-badge-bg: #e4e4e5;
  --ui-st-hover: #f3f3f4;
  --ui-st-accent: #0190fe;
  --ui-st-accent-bg: color-mix(in srgb, #0190fe 10%, transparent);
  --ui-st-land-edge: color-mix(in srgb, #0190fe 35%, transparent);
  --ui-st-amber: #d99b00;
  --ui-st-green: #1e8a4f;
  --ui-st-done-fill: #171717;
  --ui-st-check: #ffffff;
  --ui-st-send-bg: #171717;
  --ui-st-send-fg: #ffffff;
  --ui-st-field-focus: #171717;
  --ui-st-card-shadow: 0 0 0 1px var(--ui-st-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-st-ease: cubic-bezier(0.22, 1, 0.36, 1);

  width: 100%;
  max-width: 460px;
  padding: 4px;
  border-radius: 20px;
  background: var(--ui-st-tray);
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-st-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-st *,
.ui-st *::before,
.ui-st *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-st {
  --ui-st-tray: #111113;
  --ui-st-card: #19191b;
  --ui-st-wash: #232326;
  --ui-st-line: #2a2a2e;
  --ui-st-rail: #323237;
  --ui-st-ink: #ededed;
  --ui-st-sub: #a1a1aa;
  --ui-st-muted: #8e8e93;
  --ui-st-faint: #636369;
  --ui-st-badge-bg: #2a2a2e;
  --ui-st-hover: #242428;
  --ui-st-accent: #4fb0fe;
  --ui-st-accent-bg: color-mix(in srgb, #4fb0fe 14%, transparent);
  --ui-st-land-edge: color-mix(in srgb, #4fb0fe 42%, transparent);
  --ui-st-amber: #e6c24d;
  --ui-st-green: #5fc88a;
  --ui-st-done-fill: #ededed;
  --ui-st-check: #19191b;
  --ui-st-send-bg: #ededed;
  --ui-st-send-fg: #111113;
  --ui-st-field-focus: #52525b;
  --ui-st-card-shadow: 0 0 0 1px var(--ui-st-line), 0 1px 2px rgba(0, 0, 0, 0.35);
}

.ui-st__card {
  overflow: hidden;
  border-radius: 16px;
  background: var(--ui-st-card);
  box-shadow: var(--ui-st-card-shadow);
}

.ui-st__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 14px 12px 16px;
}

.ui-st__spark {
  width: 16px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-st-accent);
  transition: color 200ms ease;
}

.ui-st[data-status="paused"] .ui-st__spark {
  color: var(--ui-st-amber);
}

.ui-st[data-status="done"] .ui-st__spark {
  color: var(--ui-st-green);
}

.ui-st__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ui-st__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  letter-spacing: -0.01em;
  color: var(--ui-st-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-st__sub {
  display: flex;
  align-items: center;
  min-width: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-st-muted);
}

.ui-st__agent {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-st__dot {
  margin: 0 6px;
  color: var(--ui-st-faint);
  flex: none;
}

.ui-st__count {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex: none;
}

.ui-st__state {
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--ui-st-wash);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: none;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  color: var(--ui-st-sub);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-st__pulse {
  position: relative;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ui-st-accent);
  flex: none;
}

.ui-st[data-status="running"] .ui-st__pulse::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 999px;
  background: var(--ui-st-accent);
  animation: ui-st-pulse 1600ms ease-out infinite;
}

.ui-st[data-status="paused"] .ui-st__pulse {
  background: var(--ui-st-amber);
}

.ui-st[data-status="done"] .ui-st__pulse {
  background: var(--ui-st-green);
}

.ui-st__icon-btn {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 9px;
  padding: 0;
  flex: none;
  background: var(--ui-st-card);
  box-shadow: inset 0 0 0 1px var(--ui-st-line);
  color: var(--ui-st-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, transform 100ms ease;
}

.ui-st__icon-btn:hover {
  background: var(--ui-st-hover);
  color: var(--ui-st-ink);
}

.ui-st__icon-btn:active {
  transform: scale(0.96);
}

.ui-st__icon-btn:focus-visible {
  outline: 2px solid var(--ui-st-ink);
  outline-offset: 2px;
}

.ui-st__plan {
  margin: 0;
  padding: 10px 16px 14px;
  list-style: none;
  border-top: 1px solid var(--ui-st-line);
}

.ui-st__step {
  position: relative;
  padding: 6px 0;
  transition: opacity 220ms ease;
}

.ui-st__step[data-faded="true"] {
  opacity: 0.4;
}

.ui-st__step:not(:last-child)::after {
  content: "";
  position: absolute;
  left: 7.5px;
  top: 26px;
  bottom: -4px;
  width: 1px;
  background: var(--ui-st-rail);
  pointer-events: none;
}

.ui-st__step-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 20px;
}

.ui-st__step-icon {
  width: 16px;
  height: 16px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
}

.ui-st__step[data-step-status="done"] .ui-st__step-icon {
  color: var(--ui-st-done-fill);
  animation: ui-st-pop 280ms var(--ui-st-ease) both;
}

.ui-st__step[data-step-status="active"] .ui-st__step-icon {
  color: var(--ui-st-accent);
}

.ui-st__step[data-step-status="pending"] .ui-st__step-icon {
  color: var(--ui-st-faint);
}

.ui-st__spin {
  display: block;
  animation: ui-st-spin 900ms linear infinite;
}

.ui-st[data-status="paused"] .ui-st__spin {
  animation-play-state: paused;
}

.ui-st__step-title {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  line-height: 20px;
  overflow-wrap: break-word;
  transition: color 180ms ease;
}

.ui-st__step[data-step-status="done"] .ui-st__step-title {
  color: var(--ui-st-sub);
}

.ui-st__step[data-step-status="pending"] .ui-st__step-title {
  color: var(--ui-st-muted);
}

.ui-st__step[data-step-status="active"] .ui-st__step-title {
  font-weight: 500;
  color: var(--ui-st-ink);
}

.ui-st[data-status="running"] .ui-st__step[data-step-status="active"] .ui-st__step-title {
  background: linear-gradient(
    90deg,
    var(--ui-st-ink) 0%,
    var(--ui-st-ink) 34%,
    var(--ui-st-muted) 50%,
    var(--ui-st-ink) 66%,
    var(--ui-st-ink) 100%
  );
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-st-shimmer 2200ms linear infinite;
}

.ui-st__step-time {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-st-faint);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-st__note {
  margin: 6px 0 2px 28px;
  padding: 6px 10px 6px 8px;
  border-radius: 10px;
  background: var(--ui-st-wash);
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 13px;
  line-height: 18px;
  color: var(--ui-st-ink);
  position: relative;
}

.ui-st__note[data-landed="true"] {
  animation: ui-st-land 1400ms ease both;
}

.ui-st__note-arrow {
  width: 12px;
  height: 18px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-st-muted);
}

.ui-st__note-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.ui-st__note-tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--ui-st-accent);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}

.ui-st__queue-wrap {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 340ms var(--ui-st-ease), opacity 220ms ease;
}

.ui-st__queue-wrap[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}

.ui-st__queue-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-st__queue {
  padding: 12px 8px 0;
}

.ui-st__label {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 4px 8px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--ui-st-muted);
}

.ui-st__label span {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 6px;
  background: var(--ui-st-badge-bg);
  color: var(--ui-st-sub);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.ui-st__chips {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ui-st__chip {
  position: relative;
  min-height: 36px;
  padding: 4px 4px 4px 12px;
  border-radius: 12px;
  background: var(--ui-st-card);
  box-shadow: var(--ui-st-card-shadow);
  display: flex;
  align-items: center;
  gap: 6px;
  animation: ui-st-chip-in 220ms var(--ui-st-ease) both;
}

.ui-st__chip::before {
  content: "";
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--ui-st-accent);
}

.ui-st__chip-text {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 18px;
  color: var(--ui-st-ink);
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.ui-st__chip-btn {
  height: 28px;
  padding: 0 9px 0 7px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-st-sub);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-st__chip-btn:hover {
  background: var(--ui-st-accent-bg);
  color: var(--ui-st-accent);
}

.ui-st__chip-btn:focus-visible {
  outline: 2px solid var(--ui-st-ink);
  outline-offset: -1px;
}

.ui-st__chip-x {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  padding: 0;
  flex: none;
  background: transparent;
  color: var(--ui-st-faint);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-st__chip-x:hover {
  background: var(--ui-st-hover);
  color: var(--ui-st-ink);
}

.ui-st__chip-x:focus-visible {
  outline: 2px solid var(--ui-st-ink);
  outline-offset: -1px;
}

.ui-st__compose {
  padding: 10px 8px 8px;
}

.ui-st__field {
  min-height: 42px;
  padding: 5px 5px 5px 14px;
  border-radius: 14px;
  background: var(--ui-st-card);
  box-shadow: var(--ui-st-card-shadow);
  display: flex;
  align-items: flex-end;
  gap: 8px;
  transition: box-shadow 160ms ease, opacity 180ms ease;
}

.ui-st__field:focus-within {
  box-shadow: 0 0 0 1px var(--ui-st-field-focus), 0 1px 2px rgba(0, 0, 0, 0.06);
}

.ui-st__compose[data-disabled="true"] .ui-st__field {
  opacity: 0.6;
}

.ui-st__textarea {
  flex: 1;
  min-width: 0;
  height: 22px;
  min-height: 22px;
  max-height: 96px;
  margin: 5px 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ui-st-ink);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 20px;
  resize: none;
  outline: none;
  overflow-y: auto;
}

.ui-st__textarea:focus,
.ui-st__textarea:focus-visible {
  outline: none;
  box-shadow: none;
}

.ui-st__textarea::placeholder {
  color: var(--ui-st-muted);
}

.ui-st__textarea:disabled {
  cursor: not-allowed;
}

.ui-st__send {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 10px;
  padding: 0;
  flex: none;
  background: var(--ui-st-send-bg);
  color: var(--ui-st-send-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity 150ms ease, transform 100ms ease;
}

.ui-st__send:disabled {
  opacity: 0.16;
  cursor: default;
}

.ui-st__send:hover:not(:disabled) {
  opacity: 0.88;
}

.ui-st__send:active:not(:disabled) {
  transform: scale(0.95);
}

.ui-st__send:focus-visible {
  outline: 2px solid var(--ui-st-ink);
  outline-offset: 2px;
}

.ui-st__hint {
  margin-top: 8px;
  padding: 0 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-st-muted);
}

.ui-st__hint-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ui-st__hint kbd {
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 5px;
  background: var(--ui-st-card);
  box-shadow: 0 0 0 1px var(--ui-st-line);
  color: var(--ui-st-sub);
  font-family: inherit;
  font-size: 10.5px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-st__sr {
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

@keyframes ui-st-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ui-st-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-st-pulse {
  from {
    opacity: 0.45;
    transform: scale(0.6);
  }
  to {
    opacity: 0;
    transform: scale(1.8);
  }
}

@keyframes ui-st-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@keyframes ui-st-land {
  0%, 30% {
    background-color: var(--ui-st-accent-bg);
    box-shadow: inset 0 0 0 1px var(--ui-st-land-edge);
  }
  100% {
    background-color: var(--ui-st-wash);
    box-shadow: none;
  }
}

@keyframes ui-st-chip-in {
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
  .ui-st__head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    row-gap: 6px;
    padding: 12px;
  }
  .ui-st__state {
    grid-column: 2 / -1;
    grid-row: 2;
    justify-self: start;
  }
  .ui-st__icon-btn {
    grid-column: 3;
    grid-row: 1;
  }
  .ui-st__plan {
    padding-left: 12px;
    padding-right: 12px;
  }
}

@media (pointer: coarse) {
  .ui-st__icon-btn,
  .ui-st__send {
    width: 36px;
    height: 36px;
  }
  .ui-st__chip-btn {
    height: 32px;
  }
  .ui-st__chip-x {
    width: 32px;
    height: 32px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-st *,
  .ui-st *::before,
  .ui-st *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-st[data-status="running"] .ui-st__step[data-step-status="active"] .ui-st__step-title {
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
      <path d="m5.4 8.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--ui-st-check)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StepActiveIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" className="ui-st__spin" aria-hidden="true">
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

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!draft) {
      el.style.height = "22px";
      return;
    }
    el.style.height = "22px";
    el.style.height = `${Math.min(96, Math.max(22, el.scrollHeight))}px`;
  }, [draft]);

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

  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [status]);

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
      className={className ? `ui-st ${className}` : "ui-st"}
      data-status={status}
    >
      <div className="ui-st__card">
        <div className="ui-st__head">
          <span className="ui-st__spark" aria-hidden="true">
            <SparkIcon />
          </span>

          <div className="ui-st__meta">
            <h3 className="ui-st__title">{title}</h3>
            <div className="ui-st__sub">
              {agent && <span className="ui-st__agent">{agent}</span>}
              {agent && <span className="ui-st__dot" aria-hidden="true">·</span>}
              <span className="ui-st__count">{stepCountText}</span>
            </div>
          </div>

          <span className="ui-st__state">
            <span className="ui-st__pulse" aria-hidden="true" />
            <span>{stateLabel}</span>
          </span>

          {showPauseBtn && (
            <button
              type="button"
              className="ui-st__icon-btn"
              aria-label={status === "paused" ? "Resume the run" : "Pause the run"}
              onClick={status === "paused" ? onResume : onPause}
            >
              {status === "paused" ? <ResumeIcon /> : <PauseIcon />}
            </button>
          )}
        </div>

        <ol className="ui-st__plan" aria-label="Plan">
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
                className="ui-st__step"
                data-step-status={stepStatus}
                aria-current={status !== "done" && stepStatus === "active" ? "step" : undefined}
              >
                <div className="ui-st__step-row">
                  <span className="ui-st__step-icon" aria-hidden="true">
                    {stepStatus === "done" ? (
                      <StepDoneIcon />
                    ) : stepStatus === "active" ? (
                      <StepActiveIcon />
                    ) : (
                      <StepPendingIcon />
                    )}
                  </span>
                  <span className="ui-st__step-title">{step.title}</span>
                  {timeLabel && <span className="ui-st__step-time">{timeLabel}</span>}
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
                          className="ui-st__note"
                          data-picked={note.picked ?? "next"}
                          data-landed={landedIds.has(note.id) ? "true" : undefined}
                        >
                          <span className="ui-st__note-arrow" aria-hidden="true">
                            <NoteArrowIcon />
                          </span>
                          <span className="ui-st__note-text">{note.text}</span>
                          <span className="ui-st__note-tag">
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
      </div>

      <div className="ui-st__queue-wrap" data-open={queue.length > 0 ? "true" : "false"}>
        <div className="ui-st__queue-inner">
          <div className="ui-st__queue">
            <div className="ui-st__label">
              Queued for the next step
              <span>{queue.length}</span>
            </div>
            <div className="ui-st__chips">
              {queue.map((note) => (
                <div
                  key={note.id}
                  ref={(el) => {
                    if (el) queueElsRef.current.set(note.id, el);
                    else queueElsRef.current.delete(note.id);
                  }}
                  className="ui-st__chip"
                >
                  <span className="ui-st__chip-text">{note.text}</span>
                  {onInterrupt && status !== "done" && (
                    <button
                      type="button"
                      className="ui-st__chip-btn"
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
                      className="ui-st__chip-x"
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

      <div className="ui-st__compose" data-disabled={status === "done" ? "true" : undefined}>
        <div className="ui-st__field">
          <textarea
            ref={textareaRef}
            rows={1}
            className="ui-st__textarea"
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
            className="ui-st__send"
            aria-label="Queue for the next step"
            disabled={!canSend}
            onClick={handleQueueSubmit}
          >
            <SendUpIcon />
          </button>
        </div>

        <div id={hintId} className="ui-st__hint">
          {status === "done" ? (
            <span>Notes still in the queue were not used</span>
          ) : (
            <>
              <span className="ui-st__hint-item">
                <kbd>↵</kbd>
                <span>next step</span>
              </span>
              {onInterrupt && (
                <span className="ui-st__hint-item">
                  <kbd>{isMac ? "⌘" : "Ctrl"}</kbd>
                  <kbd>↵</kbd>
                  <span>interrupt now</span>
                </span>
              )}
            </>
          )}
        </div>
      </div>

      <div className="ui-st__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AgentSteering;
