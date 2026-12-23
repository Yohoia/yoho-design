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

const STYLE_ID = "ui-cpuc-styles";
const RING_C = 2 * Math.PI * 5.5; // 34.55751918948772
const DEFAULT_AGENT: UseAgent = { name: "Browser agent" };

const CSS = `
.ui-cpuc {
  --ui-cpuc-card: var(--aui-surface, #ffffff);
  --ui-cpuc-strong: #000000;
  --ui-cpuc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-cpuc-text: rgba(0, 0, 0, 0.61);
  --ui-cpuc-muted: rgba(0, 0, 0, 0.45);
  --ui-cpuc-faint: rgba(0, 0, 0, 0.27);
  --ui-cpuc-shim-hi: rgba(0, 0, 0, 0.22);
  --ui-cpuc-well: rgba(0, 0, 0, 0.04);
  --ui-cpuc-chrome: #f6f6f7;
  --ui-cpuc-line: rgba(0, 0, 0, 0.08);
  --ui-cpuc-agent: rgba(0, 96, 226, 0.78);
  --ui-cpuc-ptr: #000000;
  --ui-cpuc-flag: #141416;
  --ui-cpuc-flag-ink: #ffffff;
  --ui-cpuc-edge: linear-gradient(90deg, #f06db5, #b98af0 55%, #4fb0fe);
  --ui-cpuc-blue: #0190fe;
  --ui-cpuc-blue-ink: #0067c9;
  --ui-cpuc-green: #5fc88a;
  --ui-cpuc-green-ink: #1e8a4f;
  --ui-cpuc-red: #f04438;
  --ui-cpuc-red-ink: #c4320a;
  --ui-cpuc-btn: #000000;
  --ui-cpuc-btn-ink: #ffffff;
  --ui-cpuc-focus: rgba(0, 96, 226, 0.7);
  --ui-cpuc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-cpuc-win-shadow: 0 0 0 0.5px var(--ui-cpuc-line), 0 1px 2px rgba(0, 0, 0, 0.05), 0 4px 14px -6px rgba(0, 0, 0, 0.1);
  --ui-cpuc-ease: cubic-bezier(0.32, 0.72, 0.24, 1);

  container: ui-cpuc / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  width: 100%;
  padding: 14px;
  border-radius: calc(var(--aui-radius-lg, 10px) + 4px);
  background: var(--ui-cpuc-card);
  box-shadow: var(--ui-cpuc-shadow);
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-cpuc-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-cpuc *,
.ui-cpuc *::before,
.ui-cpuc *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-cpuc {
  --ui-cpuc-card: #1c1c1e;
  --ui-cpuc-strong: #ffffff;
  --ui-cpuc-ink: rgba(255, 255, 255, 0.9);
  --ui-cpuc-text: rgba(255, 255, 255, 0.62);
  --ui-cpuc-muted: rgba(255, 255, 255, 0.46);
  --ui-cpuc-faint: rgba(255, 255, 255, 0.28);
  --ui-cpuc-shim-hi: rgba(255, 255, 255, 0.32);
  --ui-cpuc-well: rgba(255, 255, 255, 0.06);
  --ui-cpuc-chrome: #242427;
  --ui-cpuc-line: rgba(255, 255, 255, 0.1);
  --ui-cpuc-agent: rgba(77, 141, 255, 0.85);
  --ui-cpuc-ptr: #ffffff;
  --ui-cpuc-flag: #f4f4f5;
  --ui-cpuc-flag-ink: #141416;
  --ui-cpuc-green: #7dcf9f;
  --ui-cpuc-green-ink: #7dcf9f;
  --ui-cpuc-blue-ink: #6cbcff;
  --ui-cpuc-red-ink: #ff8a7a;
  --ui-cpuc-btn: #ffffff;
  --ui-cpuc-btn-ink: #000000;
  --ui-cpuc-focus: rgba(77, 141, 255, 0.8);
  --ui-cpuc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.08), 0 1px 2px rgba(0, 0, 0, 0.4);
  --ui-cpuc-win-shadow: 0 0 0 0.5px var(--ui-cpuc-line), 0 2px 10px rgba(0, 0, 0, 0.45);
}

.ui-cpuc__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 20px;
}

.ui-cpuc__tile {
  width: 18px;
  height: 20px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpuc__mark {
  display: grid;
  grid-template-columns: repeat(3, 3px);
  grid-template-rows: repeat(3, 3px);
  place-content: center;
  gap: 1.5px;
  width: 16px;
  height: 16px;
}

.ui-cpuc__mark i {
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 0.75px;
  background: transparent;
}

.ui-cpuc__mark i[data-on="true"] {
  background: var(--ui-cpuc-agent);
}

.ui-cpuc__mark[data-busy="true"] i[data-on="true"] {
  animation: ui-cpuc-pixel 1.2s ease-in-out infinite both;
}

.ui-cpuc__who {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ui-cpuc__name {
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-cpuc-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpuc__model {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpuc-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-cpuc__logo {
  width: 12px;
  height: 12px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpuc__logo svg {
  width: 12px;
  height: 12px;
  display: block;
}

.ui-cpuc__state {
  height: 20px;
  padding: 0 7px 0 6px;
  border-radius: 6px;
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  background: color-mix(in srgb, var(--ui-cpuc-blue) 12%, transparent);
  color: var(--ui-cpuc-blue-ink);
  transition: background-color 220ms ease, color 220ms ease;
}

.ui-cpuc__state[data-state="you"] {
  background: var(--ui-cpuc-well);
  color: var(--ui-cpuc-ink);
}

.ui-cpuc__state[data-state="you"] svg {
  color: var(--ui-cpuc-muted);
}

.ui-cpuc__state[data-state="done"] {
  background: color-mix(in srgb, var(--ui-cpuc-green) 16%, transparent);
  color: var(--ui-cpuc-green-ink);
}

.ui-cpuc__state[data-state="done"] svg {
  animation: ui-cpuc-pop 360ms var(--ui-cpuc-ease) both;
}

.ui-cpuc__state[data-state="failed"] {
  background: color-mix(in srgb, var(--ui-cpuc-red) 12%, transparent);
  color: var(--ui-cpuc-red-ink);
}

.ui-cpuc__spin {
  display: block;
  animation: ui-cpuc-spin 900ms linear infinite;
}

.ui-cpuc__window {
  position: relative;
  border-radius: 6px;
  background: var(--ui-cpuc-card);
  box-shadow: var(--ui-cpuc-win-shadow);
  overflow: visible;
}

.ui-cpuc__bar {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px 6px 0 0;
  background: var(--ui-cpuc-chrome);
  border-bottom: 0.5px solid var(--ui-cpuc-line);
}

.ui-cpuc__dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ui-cpuc__dots i {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ui-cpuc-line);
}

.ui-cpuc__url {
  height: 15px;
  padding: 0 8px;
  border-radius: 4px;
  background: var(--ui-cpuc-card);
  box-shadow: 0 0 0 0.5px var(--ui-cpuc-line);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  font-size: 10px;
  line-height: 15px;
  color: var(--ui-cpuc-muted);
}

.ui-cpuc__url svg {
  width: 9px;
  height: 9px;
  flex: none;
  color: var(--ui-cpuc-faint);
}

.ui-cpuc__url span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpuc__page {
  position: relative;
  aspect-ratio: 2 / 1;
  container-type: inline-size;
  overflow: visible;
}

.ui-cpuc__content {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 0 0 6px 6px;
  container-type: inline-size;
  transition: opacity 300ms ease;
}

.ui-cpuc__cursor {
  position: absolute;
  width: 0;
  height: 0;
  z-index: 2;
  pointer-events: none;
  transition: left 720ms var(--ui-cpuc-ease), top 720ms var(--ui-cpuc-ease), opacity 300ms ease;
}

.ui-cpuc[data-control="you"] .ui-cpuc__cursor {
  opacity: 0.45;
}

.ui-cpuc__cursor[data-gone="true"] {
  opacity: 0 !important;
  transition: left 720ms var(--ui-cpuc-ease), top 720ms var(--ui-cpuc-ease), opacity 480ms ease;
}

.ui-cpuc__ptr {
  position: absolute;
  top: -0.5px;
  left: -1.9px;
  width: 15px;
  height: 18px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.22));
  transform-origin: 2px 1px;
}

.ui-cpuc__ptr path {
  fill: var(--ui-cpuc-ptr);
  stroke: #ffffff;
  stroke-width: 1.4;
  paint-order: stroke;
}

:where(.dark, [data-theme="dark"]) .ui-cpuc__ptr path {
  stroke: #141416;
}

.ui-cpuc__ptr[data-click="true"] {
  animation: ui-cpuc-press 300ms ease;
}

.ui-cpuc__flag {
  position: absolute;
  top: 17px;
  left: 12px;
  width: max-content;
  max-width: clamp(64px, calc((1 - var(--ui-cpuc-x, 0)) * 100cqw + 2px), 200px);
  padding: 4px 9px;
  border-bottom: 1px solid transparent;
  border-radius: 9px;
  background: linear-gradient(var(--ui-cpuc-flag), var(--ui-cpuc-flag)) padding-box, var(--ui-cpuc-edge) border-box;
  color: var(--ui-cpuc-flag-ink);
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 3px 14px -1px rgba(240, 109, 181, 0.34), 0 5px 18px -2px rgba(79, 176, 254, 0.3), 0 1px 3px rgba(0, 0, 0, 0.2);
}

.ui-cpuc__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  padding: 4px 4px 4px 10px;
  border-radius: 8px;
  background: var(--ui-cpuc-well);
  font-size: 12px;
  line-height: 16px;
}

.ui-cpuc__foot-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.ui-cpuc__progress {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-weight: 500;
  color: var(--ui-cpuc-text);
}

.ui-cpuc__ringp {
  width: 14px;
  height: 14px;
  display: block;
  color: var(--ui-cpuc-blue);
}

.ui-cpuc[data-status="done"] .ui-cpuc__ringp {
  color: var(--ui-cpuc-green);
}

.ui-cpuc[data-status="failed"] .ui-cpuc__ringp {
  color: var(--ui-cpuc-red);
}

.ui-cpuc__ring-arc {
  transition: stroke-dasharray 400ms var(--ui-cpuc-ease);
}

.ui-cpuc__now {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  animation: ui-cpuc-in 320ms var(--ui-cpuc-ease) both;
}

.ui-cpuc__kind {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--ui-cpuc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-cpuc__label {
  color: var(--ui-cpuc-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpuc__now[data-state="done"] .ui-cpuc__label {
  color: var(--ui-cpuc-muted);
}

.ui-cpuc__detail {
  font-size: 11.5px;
  color: var(--ui-cpuc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-cpuc__now[data-state="now"] .ui-cpuc__label,
.ui-cpuc__now[data-state="now"] .ui-cpuc__detail {
  background: linear-gradient(
    90deg,
    currentColor 0%,
    currentColor 38%,
    var(--ui-cpuc-shim-hi) 50%,
    currentColor 62%,
    currentColor 100%
  );
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-cpuc-shimmer 2.2s linear infinite;
}

.ui-cpuc__btn {
  height: 28px;
  padding: 0 10px 0 8px;
  border: 0;
  border-radius: 6px;
  flex: none;
  background: var(--ui-cpuc-card);
  box-shadow: var(--ui-cpuc-shadow);
  color: var(--ui-cpuc-ink);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease, transform 100ms ease;
}

.ui-cpuc__btn:hover {
  opacity: 0.9;
}

.ui-cpuc__btn:active {
  transform: scale(0.97);
}

.ui-cpuc__btn[data-primary="true"] {
  background: var(--ui-cpuc-btn);
  color: var(--ui-cpuc-btn-ink);
  box-shadow: none;
}

.ui-cpuc__btn:focus-visible {
  outline: 2px solid var(--ui-cpuc-focus);
  outline-offset: 2px;
}

.ui-cpuc__sr {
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

@keyframes ui-cpuc-pixel {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.28;
    transform: scale(0.76);
  }
}

@keyframes ui-cpuc-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ui-cpuc-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-cpuc-press {
  0%, 100% {
    transform: scale(1);
  }
  40% {
    transform: scale(0.8);
  }
}

@keyframes ui-cpuc-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-cpuc-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@container ui-cpuc (max-width: 420px) {
  .ui-cpuc__page {
    aspect-ratio: 16 / 10;
  }
  .ui-cpuc__detail {
    display: none;
  }
  .ui-cpuc__bar {
    grid-template-columns: 16px minmax(0, 1fr) 16px;
  }
  .ui-cpuc__dots i:nth-child(n + 2) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-cpuc *,
  .ui-cpuc *::before,
  .ui-cpuc *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-cpuc__now[data-state="now"] .ui-cpuc__label,
  .ui-cpuc__now[data-state="now"] .ui-cpuc__detail {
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
  // Classic 3x3 symmetric cross/diamond variants (5 lit pixels)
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
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" className="ui-cpuc__spin" aria-hidden="true">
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

  // Deduplicate steps by id, preserving first occurrence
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

  // Trigger cursor click press animation whenever cursor.click increments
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
        "--ui-cpuc-agent": agent.color,
        "--ui-cpuc-ptr": agent.color,
      } as React.CSSProperties)
    : undefined;

  const delays = [120, 120, 240, 360, 360];
  let onIdx = 0;

  return (
    <section
      className={className ? `ui-cpuc ${className}` : "ui-cpuc"}
      aria-label={title}
      data-status={isDone ? "done" : status}
      data-control={control}
      style={rootStyle}
    >
      <div className="ui-cpuc__head">
        <span className="ui-cpuc__tile" aria-hidden="true">
          <span className="ui-cpuc__mark" data-busy={isWorking ? "true" : undefined}>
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

        <div className="ui-cpuc__who">
          <span className="ui-cpuc__name">{agent.name}</span>
          {model && (
            <span className="ui-cpuc__model">
              {model.logo && <span className="ui-cpuc__logo">{model.logo}</span>}
              <span>{model.name}</span>
            </span>
          )}
        </div>

        <span
          className="ui-cpuc__state"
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

      <div className="ui-cpuc__window">
        <div className="ui-cpuc__bar">
          <span className="ui-cpuc__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className="ui-cpuc__url">
            {url && (
              <>
                <LockIcon />
                <span>{url}</span>
              </>
            )}
          </div>
          <span className="ui-cpuc__dots" data-spacer="" aria-hidden="true" />
        </div>

        <div className="ui-cpuc__page">
          <div ref={contentRef} className="ui-cpuc__content">{children}</div>

          {cursor && (
            <div
              className="ui-cpuc__cursor"
              aria-hidden="true"
              data-gone={isDone ? "true" : undefined}
              style={
                {
                  left: `${clampedX}%`,
                  top: `${clampedY}%`,
                  "--ui-cpuc-x": clampedX / 100,
                } as React.CSSProperties
              }
            >
              <svg
                className="ui-cpuc__ptr"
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
              <span className="ui-cpuc__flag">{agent.name}</span>
            </div>
          )}
        </div>
      </div>

      <div className="ui-cpuc__foot">
        <div className="ui-cpuc__foot-main">
          {total > 0 && (
            <span className="ui-cpuc__progress" aria-hidden="true">
              <svg viewBox="0 0 16 16" width={14} height={14} fill="none" className="ui-cpuc__ringp">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2" />
                <circle
                  className="ui-cpuc__ring-arc"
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
            <div key="done" className="ui-cpuc__now" data-state="done">
              <span className="ui-cpuc__label">All steps done</span>
            </div>
          ) : activeStep ? (
            <div
              key={activeStep.id}
              className="ui-cpuc__now"
              data-state={isFailed ? "failed" : control === "you" ? "paused" : "now"}
            >
              <span className="ui-cpuc__kind">
                <StepKindIcon kind={activeStep.kind} />
              </span>
              <span className="ui-cpuc__label">{activeStep.label}</span>
              {activeStep.detail && (
                <span className="ui-cpuc__detail">{activeStep.detail}</span>
              )}
              {control === "you" && !isFailed && (
                <span className="ui-cpuc__detail">paused</span>
              )}
              {isFailed && <span className="ui-cpuc__detail">stopped</span>}
            </div>
          ) : null}
        </div>

        {!isDone && !isFailed && control === "agent" && onTakeOver && (
          <button type="button" className="ui-cpuc__btn" onClick={onTakeOver}>
            <HandIcon size={13} />
            <span>Take over</span>
          </button>
        )}

        {!isDone && !isFailed && control === "you" && onHandBack && (
          <button
            type="button"
            className="ui-cpuc__btn"
            data-primary="true"
            onClick={onHandBack}
          >
            <HandBackIcon />
            <span>Hand back</span>
          </button>
        )}
      </div>

      <ol className="ui-cpuc__sr" aria-label="Steps">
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
