"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

export type UseStepKind =
  | "open"
  | "click"
  | "type"
  | "select"
  | "scroll"
  | "wait"
  | "check";

export interface UseStep {
  id: string;
  label: string;
  detail?: string;
  kind?: UseStepKind;
}

export interface UseAgent {
  id?: string;
  name: string;
  color?: string;
}

export interface UseModel {
  name: string;
  logo?: React.ReactNode;
}

export interface UseCursor {
  x: number;
  y: number;
  click?: number;
}

export type UseStatus = "running" | "done" | "failed";
export type UseControl = "agent" | "you";

export interface ComputerUseProps {
  /** The agent – its id sets its pixel mark, its name sits on the cursor; color tints the mark and the pointer */
  agent?: UseAgent;
  /** The model it runs on, next to the agent's name, with its maker's logo in front */
  model?: UseModel;
  /** The page's address in the address bar */
  url?: string;
  /** The steps: id, label, and optionally detail and kind (open, click, type, select, scroll, wait, check) for the icon */
  steps: UseStep[];
  /** Index of the step running now – steps.length when all are done */
  current: number;
  /** Running, finished, or stopped at the current step */
  status?: UseStatus;
  /** Where the pointer is, in % of the page; a new click number presses it in */
  cursor?: UseCursor;
  /** Who has the screen – with you, the cursor fades back and the agent waits */
  control?: UseControl;
  /** Shows Take over while the agent works */
  onTakeOver?: () => void;
  /** Shows Hand back while you have the screen */
  onHandBack?: () => void;
  /** The page – a screenshot, an image or your own markup; it fills the window at 2:1 (16:10 in narrow cards) */
  children?: React.ReactNode;
  /** Read to screen readers as the section's name */
  title?: string;
  /** Extra class on the outer element */
  className?: string;
}

const STYLE_ID = "ui-cpu-styles";
const RING_C = 2 * Math.PI * 5.5;
const DEFAULT_AGENT: UseAgent = { name: "Browser agent" };

const CSS = `
.ui-cpu {
  --ui-cpu-card: #ffffff;
  --ui-cpu-strong: #171717;
  --ui-cpu-ink: #171717;
  --ui-cpu-text: #6b6b6b;
  --ui-cpu-muted: #8a8a8a;
  --ui-cpu-faint: #b0b0b0;
  --ui-cpu-shim-hi: rgba(23, 23, 23, 0.22);
  --ui-cpu-well: #f5f5f5;
  --ui-cpu-chrome: #f5f5f5;
  --ui-cpu-line: #e8e8e8;
  --ui-cpu-agent: #0190fe;
  --ui-cpu-ptr: #171717;
  --ui-cpu-flag: #171717;
  --ui-cpu-flag-ink: #ffffff;
  --ui-cpu-edge: linear-gradient(90deg, #f06db5, #b98af0 55%, #4fb0fe);
  --ui-cpu-blue: #0190fe;
  --ui-cpu-blue-ink: #0067c9;
  --ui-cpu-green: #5fc88a;
  --ui-cpu-green-ink: #1e8a4f;
  --ui-cpu-red: #f04438;
  --ui-cpu-red-ink: #c4320a;
  --ui-cpu-btn: #171717;
  --ui-cpu-btn-ink: #ffffff;
  --ui-cpu-focus: #171717;
  --ui-cpu-shadow: 0 0 0 1px #ececec, 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-cpu-win-shadow: 0 0 0 1px var(--ui-cpu-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-cpu-ease: cubic-bezier(0.32, 0.72, 0.24, 1);

  container: ui-cpu / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  width: 100%;
  padding: 16px;
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--ui-cpu-card);
  box-shadow: var(--ui-cpu-shadow);
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: -0.006em;
  font-variant-numeric: tabular-nums;
  color: var(--ui-cpu-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-cpu *,
.ui-cpu *::before,
.ui-cpu *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-cpu {
  --ui-cpu-card: #19191b;
  --ui-cpu-strong: #f5f5f5;
  --ui-cpu-ink: #f5f5f5;
  --ui-cpu-text: #a3a3a3;
  --ui-cpu-muted: #8a8a8a;
  --ui-cpu-faint: #5c5c5c;
  --ui-cpu-shim-hi: rgba(255, 255, 255, 0.32);
  --ui-cpu-well: #232323;
  --ui-cpu-chrome: #232323;
  --ui-cpu-line: #2e2e2e;
  --ui-cpu-agent: #4fb0fe;
  --ui-cpu-ptr: #f5f5f5;
  --ui-cpu-flag: #f4f4f5;
  --ui-cpu-flag-ink: #141416;
  --ui-cpu-green: #7dcf9f;
  --ui-cpu-green-ink: #7dcf9f;
  --ui-cpu-blue-ink: #6cbcff;
  --ui-cpu-red-ink: #ff8a7a;
  --ui-cpu-btn: #f5f5f5;
  --ui-cpu-btn-ink: #141416;
  --ui-cpu-focus: #f5f5f5;
  --ui-cpu-shadow: 0 0 0 1px #2a2a2a, 0 1px 2px rgba(0, 0, 0, 0.4);
  --ui-cpu-win-shadow: 0 0 0 1px var(--ui-cpu-line), 0 2px 8px rgba(0, 0, 0, 0.4);
}

.ui-cpu__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 22px;
}

.ui-cpu__tile {
  width: 18px;
  height: 22px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpu__mark {
  display: grid;
  grid-template-columns: repeat(3, 3px);
  grid-template-rows: repeat(3, 3px);
  place-content: center;
  gap: 1.5px;
  width: 16px;
  height: 16px;
}

.ui-cpu__mark i {
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 0.75px;
  background: transparent;
}

.ui-cpu__mark i[data-on="true"] {
  background: var(--ui-cpu-agent);
}

.ui-cpu__mark[data-busy="true"] i[data-on="true"] {
  animation: ui-cpu-pixel 1.2s ease-in-out infinite both;
}

.ui-cpu__who {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ui-cpu__name {
  font-size: 14.5px;
  font-weight: 600;
  line-height: 20px;
  color: var(--ui-cpu-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpu__model {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-cpu-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-cpu__logo {
  width: 12px;
  height: 12px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpu__logo svg {
  width: 12px;
  height: 12px;
  display: block;
}

.ui-cpu__state {
  height: 22px;
  padding: 0 9px 0 7px;
  border-radius: 999px;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  background: color-mix(in srgb, var(--ui-cpu-blue) 12%, transparent);
  color: var(--ui-cpu-blue-ink);
  transition: background-color 220ms ease, color 220ms ease;
}

.ui-cpu__state[data-state="you"] {
  background: var(--ui-cpu-well);
  color: var(--ui-cpu-ink);
}

.ui-cpu__state[data-state="you"] svg {
  color: var(--ui-cpu-muted);
}

.ui-cpu__state[data-state="done"] {
  background: color-mix(in srgb, var(--ui-cpu-green) 16%, transparent);
  color: var(--ui-cpu-green-ink);
}

.ui-cpu__state[data-state="done"] svg {
  animation: ui-cpu-pop 360ms var(--ui-cpu-ease) both;
}

.ui-cpu__state[data-state="failed"] {
  background: color-mix(in srgb, var(--ui-cpu-red) 12%, transparent);
  color: var(--ui-cpu-red-ink);
}

.ui-cpu__spin {
  display: block;
  animation: ui-cpu-spin 900ms linear infinite;
}

.ui-cpu__window {
  position: relative;
  border-radius: 8px;
  background: var(--ui-cpu-card);
  box-shadow: var(--ui-cpu-win-shadow);
  overflow: visible;
}

.ui-cpu__bar {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
  height: 22px;
  padding: 0 8px;
  border-radius: 8px 8px 0 0;
  background: var(--ui-cpu-chrome);
  border-bottom: 1px solid var(--ui-cpu-line);
}

.ui-cpu__dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ui-cpu__dots i {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ui-cpu-line);
}

.ui-cpu__url {
  height: 15px;
  padding: 0 8px;
  border-radius: 5px;
  background: var(--ui-cpu-card);
  box-shadow: 0 0 0 1px var(--ui-cpu-line);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  font-size: 10px;
  line-height: 15px;
  color: var(--ui-cpu-muted);
}

.ui-cpu__url svg {
  width: 9px;
  height: 9px;
  flex: none;
  color: var(--ui-cpu-faint);
}

.ui-cpu__url span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpu__page {
  position: relative;
  aspect-ratio: 2 / 1;
  container-type: inline-size;
  overflow: visible;
}

.ui-cpu__content {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 0 0 8px 8px;
  container-type: inline-size;
  transition: opacity 300ms ease;
}

.ui-cpu__cursor {
  position: absolute;
  width: 0;
  height: 0;
  z-index: 2;
  pointer-events: none;
  transition: left 720ms var(--ui-cpu-ease), top 720ms var(--ui-cpu-ease), opacity 300ms ease;
}

.ui-cpu[data-control="you"] .ui-cpu__cursor {
  opacity: 0.45;
}

.ui-cpu__cursor[data-gone="true"] {
  opacity: 0 !important;
  transition: left 720ms var(--ui-cpu-ease), top 720ms var(--ui-cpu-ease), opacity 480ms ease;
}

.ui-cpu__ptr {
  position: absolute;
  top: -0.5px;
  left: -1.9px;
  width: 15px;
  height: 18px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.22));
  transform-origin: 2px 1px;
}

.ui-cpu__ptr path {
  fill: var(--ui-cpu-ptr);
  stroke: #ffffff;
  stroke-width: 1.4;
  paint-order: stroke;
}

:where(.dark, [data-theme="dark"]) .ui-cpu__ptr path {
  stroke: #141416;
}

.ui-cpu__ptr[data-click="true"] {
  animation: ui-cpu-press 300ms ease;
}

.ui-cpu__flag {
  position: absolute;
  top: 17px;
  left: 12px;
  width: max-content;
  max-width: clamp(64px, calc((1 - var(--ui-cpu-x, 0)) * 100cqw + 2px), 200px);
  padding: 4px 9px;
  border-bottom: 1px solid transparent;
  border-radius: 9px;
  background: linear-gradient(var(--ui-cpu-flag), var(--ui-cpu-flag)) padding-box, var(--ui-cpu-edge) border-box;
  color: var(--ui-cpu-flag-ink);
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 3px 14px -1px rgba(240, 109, 181, 0.34), 0 5px 18px -2px rgba(79, 176, 254, 0.3), 0 1px 3px rgba(0, 0, 0, 0.2);
}

.ui-cpu__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding: 4px 5px 4px 12px;
  border-radius: 12px;
  background: var(--ui-cpu-well);
  font-size: 13px;
  line-height: 18px;
}

.ui-cpu__foot-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ui-cpu__progress {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-weight: 600;
  color: var(--ui-cpu-text);
}

.ui-cpu__ringp {
  width: 14px;
  height: 14px;
  display: block;
  color: var(--ui-cpu-blue);
}

.ui-cpu[data-status="done"] .ui-cpu__ringp {
  color: var(--ui-cpu-green);
}

.ui-cpu[data-status="failed"] .ui-cpu__ringp {
  color: var(--ui-cpu-red);
}

.ui-cpu__ring-arc {
  transition: stroke-dasharray 400ms var(--ui-cpu-ease);
}

.ui-cpu__now {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  animation: ui-cpu-in 320ms var(--ui-cpu-ease) both;
}

.ui-cpu__kind {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--ui-cpu-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpu__label {
  color: var(--ui-cpu-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpu__now[data-state="done"] .ui-cpu__label {
  color: var(--ui-cpu-muted);
}

.ui-cpu__detail {
  font-size: 12px;
  color: var(--ui-cpu-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpu__now[data-state="now"] .ui-cpu__label,
.ui-cpu__now[data-state="now"] .ui-cpu__detail {
  background: linear-gradient(
    90deg,
    currentColor 0%,
    currentColor 38%,
    var(--ui-cpu-shim-hi) 50%,
    currentColor 62%,
    currentColor 100%
  );
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-cpu-shimmer 2.2s linear infinite;
}

.ui-cpu__btn {
  height: 30px;
  padding: 0 12px 0 10px;
  border: 0;
  border-radius: 999px;
  flex: none;
  background: var(--ui-cpu-card);
  box-shadow: var(--ui-cpu-shadow);
  color: var(--ui-cpu-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease, transform 100ms ease;
}

.ui-cpu__btn:hover {
  opacity: 0.9;
}

.ui-cpu__btn:active {
  transform: scale(0.97);
}

.ui-cpu__btn[data-primary="true"] {
  background: var(--ui-cpu-btn);
  color: var(--ui-cpu-btn-ink);
  box-shadow: none;
}

.ui-cpu__btn:focus-visible {
  outline: 2px solid var(--ui-cpu-focus);
  outline-offset: 2px;
}

.ui-cpu__sr {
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

@keyframes ui-cpu-pixel {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.28;
    transform: scale(0.76);
  }
}

@keyframes ui-cpu-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ui-cpu-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-cpu-press {
  0%, 100% {
    transform: scale(1);
  }
  40% {
    transform: scale(0.8);
  }
}

@keyframes ui-cpu-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-cpu-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@container ui-cpu (max-width: 420px) {
  .ui-cpu__page {
    aspect-ratio: 16 / 10;
  }
  .ui-cpu__detail {
    display: none;
  }
  .ui-cpu__bar {
    grid-template-columns: 16px minmax(0, 1fr) 16px;
  }
  .ui-cpu__dots i:nth-child(n + 2) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-cpu *,
  .ui-cpu *::before,
  .ui-cpu *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-cpu__now[data-state="now"] .ui-cpu__label,
  .ui-cpu__now[data-state="now"] .ui-cpu__detail {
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

function buildSymmetricPixels(seed: string): boolean[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const patterns: boolean[][] = [
    [false, true, false, true, true, true, false, true, false],
    [true, false, true, false, true, false, true, false, true],
    [true, false, true, true, true, true, false, true, false],
    [false, true, false, true, false, true, true, true, true],
    [true, true, true, false, true, false, false, true, false],
  ];
  return patterns[Math.abs(h) % patterns.length];
}

function SpinnerIcon() {
  return (
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" className="ui-cpu__spin" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.75" />
      <path d="M8 2.5a5.5 5.5 0 0 1 5.5 5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function DoneCheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

function FailedIcon() {
  return (
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4.2v4.3M8 11.4h.01" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width={9} height={9} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" aria-hidden="true">
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function HandIcon({ size = 13 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5.5 8V3.8a1 1 0 0 1 2 0V7.5M7.5 7V2.8a1 1 0 0 1 2 0V7.5M9.5 7.2V3.8a1 1 0 0 1 2 0v5.4c0 2.7-1.8 4.8-4.3 4.8-1.5 0-2.4-.6-3.3-1.7L2.3 10a1 1 0 0 1 1.5-1.3L5.5 10" />
    </svg>
  );
}

function HandBackIcon() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4L2.5 7.5 6 11M3 7.5h6.5a4 4 0 0 1 0 8" />
    </svg>
  );
}

function StepKindIcon({ kind = "click" }: { kind?: UseStepKind }) {
  if (kind === "open") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="8" cy="8" r="6" />
        <path d="M2 8h12M8 2c1.7 1.7 2.5 3.7 2.5 6S9.7 12.3 8 14M8 2C6.3 3.7 5.5 5.7 5.5 8s.8 4.3 2.5 6" />
      </svg>
    );
  }
  if (kind === "type") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="1.5" y="4" width="13" height="8" rx="2" />
        <path d="M4.5 7h.01M7 7h.01M9.5 7h.01M12 7h.01M5.5 9.5h5" />
      </svg>
    );
  }
  if (kind === "select") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="3" width="12" height="10" rx="2" />
        <path d="M5 6.5h4M5 9.5h3M11 7l1 1 1-1" />
      </svg>
    );
  }
  if (kind === "scroll") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 2.5v11M5.5 5 8 2.5 10.5 5M5.5 11 8 13.5 10.5 11" />
      </svg>
    );
  }
  if (kind === "wait") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="8" cy="8" r="5.8" />
        <path d="M8 5v3.2l2 1.2" />
      </svg>
    );
  }
  if (kind === "check") {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="8" cy="8" r="5.8" />
        <path d="m5.5 8.2 1.7 1.7 3.3-3.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 2.5l8.5 4-3.7 1.1L7 11.5z" />
      <path d="M8.5 8.5l3.5 3.5" />
    </svg>
  );
}

export function ComputerUse({
  agent = DEFAULT_AGENT,
  model,
  url,
  steps,
  current,
  status = "running",
  cursor,
  control = "agent",
  onTakeOver,
  onHandBack,
  children,
  title = "Computer use",
  className,
}: ComputerUseProps) {
  ensureStyles();

  const uniqueSteps = useMemo(() => {
    const seen = new Set<string>();
    const out: UseStep[] = [];
    for (const step of steps) {
      if (seen.has(step.id)) continue;
      seen.add(step.id);
      out.push(step);
    }
    return out;
  }, [steps]);

  const total = uniqueSteps.length;
  const clampedCurrent = Math.max(0, Math.min(total, current));
  const isDone = status === "done" || (total > 0 && clampedCurrent >= total);
  const isFailed = status === "failed" && !isDone;
  const isWorking = status === "running" && !isDone && control === "agent";
  const completedCount = isDone ? total : clampedCurrent;

  const badgeState: "working" | "you" | "done" | "failed" = isDone
    ? "done"
    : isFailed
      ? "failed"
      : control === "you"
        ? "you"
        : "working";

  const badgeLabel =
    badgeState === "done"
      ? "Done"
      : badgeState === "failed"
        ? "Stopped"
        : badgeState === "you"
          ? "You're in control"
          : "Working";

  const activeStep = !isDone && total > 0 ? uniqueSteps[Math.min(clampedCurrent, total - 1)] : null;
  const pixels = useMemo(() => buildSymmetricPixels(agent.id ?? agent.name), [agent.id, agent.name]);

  const [clicking, setClicking] = useState(false);
  const prevClickRef = useRef<number | undefined>(cursor?.click);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    if (control === "you") {
      node.removeAttribute("inert");
    } else {
      node.setAttribute("inert", "");
    }
  }, [control]);

  useEffect(() => {
    if (cursor?.click !== undefined && cursor.click !== prevClickRef.current) {
      prevClickRef.current = cursor.click;
      setClicking(true);
      const timer = window.setTimeout(() => setClicking(false), 320);
      return () => window.clearTimeout(timer);
    }
  }, [cursor?.click]);

  const clampedX = cursor ? Math.max(0, Math.min(100, cursor.x)) : 50;
  const clampedY = cursor ? Math.max(0, Math.min(100, cursor.y)) : 50;
  const progressDash = total > 0 ? (completedCount / total) * RING_C : 0;

  const rootStyle = agent.color
    ? ({
        "--ui-cpu-agent": agent.color,
        "--ui-cpu-ptr": agent.color,
      } as React.CSSProperties)
    : undefined;

  const delays = [120, 120, 240, 360, 360];
  let onIdx = 0;

  return (
    <section
      className={className ? `ui-cpu ${className}` : "ui-cpu"}
      aria-label={title}
      data-status={isDone ? "done" : status}
      data-control={control}
      style={rootStyle}
    >
      <div className="ui-cpu__head">
        <span className="ui-cpu__tile" aria-hidden="true">
          <span className="ui-cpu__mark" data-busy={isWorking ? "true" : undefined}>
            {pixels.map((on, i) => {
              const delay = on ? delays[onIdx++ % delays.length] : 0;
              return (
                <i
                  key={i}
                  data-on={on ? "true" : undefined}
                  style={on ? { animationDelay: `${delay}ms` } : undefined}
                />
              );
            })}
          </span>
        </span>

        <div className="ui-cpu__who">
          <span className="ui-cpu__name">{agent.name}</span>
          {model && (
            <span className="ui-cpu__model">
              {model.logo && <span className="ui-cpu__logo">{model.logo}</span>}
              <span>{model.name}</span>
            </span>
          )}
        </div>

        <span
          className="ui-cpu__state"
          role="status"
          aria-live="polite"
          data-state={badgeState}
        >
          {badgeState === "working" && <SpinnerIcon />}
          {badgeState === "you" && <HandIcon size={11} />}
          {badgeState === "done" && <DoneCheckIcon />}
          {badgeState === "failed" && <FailedIcon />}
          <span>{badgeLabel}</span>
        </span>
      </div>

      <div className="ui-cpu__window">
        <div className="ui-cpu__bar">
          <span className="ui-cpu__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className="ui-cpu__url">
            {url && (
              <>
                <LockIcon />
                <span>{url}</span>
              </>
            )}
          </div>
          <span className="ui-cpu__dots" data-spacer="" aria-hidden="true" />
        </div>

        <div className="ui-cpu__page">
          <div ref={contentRef} className="ui-cpu__content">{children}</div>

          {cursor && (
            <div
              className="ui-cpu__cursor"
              aria-hidden="true"
              data-gone={isDone ? "true" : undefined}
              style={
                {
                  left: `${clampedX}%`,
                  top: `${clampedY}%`,
                  "--ui-cpu-x": clampedX / 100,
                } as React.CSSProperties
              }
            >
              <svg
                className="ui-cpu__ptr"
                data-click={clicking ? "true" : undefined}
                viewBox="-2.186 -0.256 18.514 22.277"
                width={15}
                height={18}
              >
                <path
                  transform="rotate(21.37)"
                  d="M13.92 4.07c1.69.66 3.03 1.18 3.94 1.68.46.25.87.53 1.16.86.31.35.51.79.48 1.29-.03.51-.27.92-.62 1.23-.33.3-.77.53-1.25.74-.96.4-2.36.78-4.12 1.26-.56.15-.98.27-1.26.37-.26.1-.38.18-.47.27-.09.09-.17.21-.27.47-.1.28-.22.7-.37 1.26-.48 1.76-.86 3.16-1.26 4.12-.2.49-.44.93-.74 1.25-.32.35-.72.6-1.23.62-.51.03-.94-.17-1.29-.48-.33-.29-.61-.7-.86-1.16-.5-.91-1.02-2.25-1.68-3.94L1.66 7.76C.96 5.99.41 4.59.16 3.51-.09 2.44-.12 1.39.63.63 1.39-.12 2.44-.09 3.51.16c1.08.25 2.48.8 4.25 1.5l6.16 2.41Z"
                />
              </svg>
              <span className="ui-cpu__flag">{agent.name}</span>
            </div>
          )}
        </div>
      </div>

      <div className="ui-cpu__foot">
        <div className="ui-cpu__foot-main">
          {total > 0 && (
            <span className="ui-cpu__progress" aria-hidden="true">
              <svg viewBox="0 0 16 16" width={14} height={14} fill="none" className="ui-cpu__ringp">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2" />
                <circle
                  className="ui-cpu__ring-arc"
                  cx="8"
                  cy="8"
                  r="5.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  transform="rotate(-90 8 8)"
                  strokeDasharray={`${progressDash} ${RING_C}`}
                />
              </svg>
              <span>
                {completedCount}/{total}
              </span>
            </span>
          )}

          {isDone ? (
            <div key="done" className="ui-cpu__now" data-state="done">
              <span className="ui-cpu__label">All steps done</span>
            </div>
          ) : activeStep ? (
            <div
              key={activeStep.id}
              className="ui-cpu__now"
              data-state={isFailed ? "failed" : control === "you" ? "paused" : "now"}
            >
              <span className="ui-cpu__kind">
                <StepKindIcon kind={activeStep.kind} />
              </span>
              <span className="ui-cpu__label">{activeStep.label}</span>
              {activeStep.detail && (
                <span className="ui-cpu__detail">{activeStep.detail}</span>
              )}
              {control === "you" && !isFailed && (
                <span className="ui-cpu__detail">paused</span>
              )}
              {isFailed && <span className="ui-cpu__detail">stopped</span>}
            </div>
          ) : null}
        </div>

        {!isDone && !isFailed && control === "agent" && onTakeOver && (
          <button type="button" className="ui-cpu__btn" onClick={onTakeOver}>
            <HandIcon size={13} />
            <span>Take over</span>
          </button>
        )}

        {!isDone && !isFailed && control === "you" && onHandBack && (
          <button
            type="button"
            className="ui-cpu__btn"
            data-primary="true"
            onClick={onHandBack}
          >
            <HandBackIcon />
            <span>Hand back</span>
          </button>
        )}
      </div>

      <ol className="ui-cpu__sr" aria-label="Steps">
        {uniqueSteps.map((s, idx) => {
          const stepState = isDone || idx < clampedCurrent
            ? "done"
            : idx === clampedCurrent
              ? isFailed
                ? "stopped"
                : control === "you"
                  ? "paused"
                  : "in progress"
              : "upcoming";
          return (
            <li key={s.id}>
              {s.label}
              {s.detail ? ` (${s.detail})` : ""} — {stepState}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default ComputerUse;
