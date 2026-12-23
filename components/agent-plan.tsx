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

export type PlanStepStatus = "pending" | "active" | "done" | "failed" | "skipped";
export type PlanStatus = "draft" | "running" | "done";

export interface PlanStep {
  id: string;
  title: string;
  detail?: string;
  tool?: string;
  status?: PlanStepStatus;
  duration?: number;
  error?: string;
}

export interface AgentPlanProps {
  /** Controlled steps: `{ id, title, detail?, tool?, status?, duration?, error? }`. Pair with `onChange` */
  steps?: PlanStep[];
  /** Initial steps when uncontrolled – edits are kept inside the component */
  defaultSteps?: PlanStep[];
  /** Review and edit, executing, or finished. Editing is only possible in draft */
  status?: PlanStatus;
  /** Every edit during review: rename, remove, reorder, add */
  onChange?: (steps: PlanStep[]) => void;
  /** `"Run plan"` pressed – gets the steps in their final order. Set status to `"running"` here. Also shows `"Run again"` in the card's last row once done */
  onRun?: (steps: PlanStep[]) => void;
  /** Shows a Cancel button next to Run plan */
  onCancel?: () => void;
  /** Shows `"Retry from here"` under failed steps */
  onRetry?: (stepId: string) => void;
  /** The goal of the plan, shown as the heading and used as the list's label */
  title?: string;
  /** Estimated run time shown in review, e.g. `"~2 min"` */
  estimate?: string;
  /** Extra class on the root */
  className?: string;
}

const STYLE_ID = "ui-pl-styles";

const CSS = `
.ui-pl {
  --ui-pl-tray: #f0f0f0;
  --ui-pl-bg: #ffffff;
  --ui-pl-border: #ececec;
  --ui-pl-ink: #171717;
  --ui-pl-sub: #525252;
  --ui-pl-muted: #737373;
  --ui-pl-faint: #d4d4d8;
  --ui-pl-dash: #b8b8b8;
  --ui-pl-rail: #ececec;
  --ui-pl-rail-done: #c4c4c8;
  --ui-pl-hover: #f5f5f5;
  --ui-pl-chip-bg: #f3f3f4;
  --ui-pl-done-bg: #f0f0f0;
  --ui-pl-done-fg: #171717;
  --ui-pl-danger: #c4320a;
  --ui-pl-danger-bg: #fdf2f1;
  --ui-pl-danger-ring: color-mix(in srgb, #f04438 32%, transparent);
  --ui-pl-primary-bg: #171717;
  --ui-pl-primary-fg: #ffffff;
  --ui-pl-focus: #171717;
  --ui-pl-card-shadow: 0 0 0 1px var(--ui-pl-border), 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-pl-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ui-pl-inset: 30px;

  width: 100%;
  max-width: 460px;
  padding: 4px;
  border-radius: 20px;
  background: var(--ui-pl-tray);
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-pl-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-pl *,
.ui-pl *::before,
.ui-pl *::after {
  box-sizing: border-box;
}

.ui-pl[data-status="running"],
.ui-pl[data-status="done"] {
  --ui-pl-inset: 14px;
}

:where(.dark, [data-theme="dark"]) .ui-pl {
  --ui-pl-tray: #111113;
  --ui-pl-bg: #19191b;
  --ui-pl-border: #2a2a2e;
  --ui-pl-ink: #ededed;
  --ui-pl-sub: #a1a1aa;
  --ui-pl-muted: #8e8e93;
  --ui-pl-faint: #3f3f46;
  --ui-pl-dash: #52525b;
  --ui-pl-rail: #2a2a2e;
  --ui-pl-rail-done: #4a4a50;
  --ui-pl-hover: #222226;
  --ui-pl-chip-bg: #26262a;
  --ui-pl-done-bg: #26262a;
  --ui-pl-done-fg: #ededed;
  --ui-pl-danger: #ff6b5f;
  --ui-pl-danger-bg: color-mix(in srgb, #ff6b5f 14%, transparent);
  --ui-pl-danger-ring: color-mix(in srgb, #ff6b5f 36%, transparent);
  --ui-pl-primary-bg: #ededed;
  --ui-pl-primary-fg: #111113;
  --ui-pl-focus: #ededed;
  --ui-pl-card-shadow: 0 0 0 1px var(--ui-pl-border), 0 1px 2px rgba(0, 0, 0, 0.35);
}

.ui-pl__card {
  border-radius: 16px;
  background: var(--ui-pl-bg);
  box-shadow: var(--ui-pl-card-shadow);
  overflow: hidden;
}

.ui-pl__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px 8px;
}

.ui-pl__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 18px;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-pl-muted);
  font-variant-numeric: tabular-nums;
}

.ui-pl__state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ui-pl__state svg,
.ui-pl__estimate svg {
  width: 13px;
  height: 13px;
  flex: none;
  color: var(--ui-pl-muted);
}

.ui-pl__estimate {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.ui-pl__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  letter-spacing: -0.012em;
  color: var(--ui-pl-ink);
  overflow-wrap: break-word;
}

.ui-pl__list {
  margin: 0;
  padding: 0 6px 6px;
  list-style: none;
  position: relative;
}

.ui-pl__item {
  display: grid;
  grid-template-rows: 1fr;
  outline: none;
  transition: grid-template-rows 200ms var(--ui-pl-ease), opacity 180ms ease;
}

.ui-pl__item:focus-visible .ui-pl__step {
  box-shadow: inset 0 0 0 1.5px var(--ui-pl-focus);
  background: var(--ui-pl-hover);
}

.ui-pl__item[data-dragging="true"] {
  position: relative;
  z-index: 5;
}

.ui-pl__item[data-entering="true"] {
  animation: ui-pl-enter 220ms var(--ui-pl-ease) both;
}

.ui-pl__item[data-removing="true"] {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.ui-pl__item-inner {
  overflow: visible;
  min-height: 0;
}

.ui-pl__item[data-removing="true"] .ui-pl__item-inner {
  overflow: hidden;
}

.ui-pl__step {
  position: relative;
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) auto;
  column-gap: 12px;
  align-items: start;
  padding: 10px 10px 10px var(--ui-pl-inset);
  border-radius: 10px;
  outline: none;
  transition: padding-left 420ms var(--ui-pl-ease), background-color 140ms ease, box-shadow 180ms ease;
}

.ui-pl[data-status="draft"] .ui-pl__step:hover {
  background: var(--ui-pl-hover);
}

.ui-pl__step:focus-visible {
  box-shadow: inset 0 0 0 1.5px var(--ui-pl-focus);
  background: var(--ui-pl-hover);
}

.ui-pl__step[data-dragging="true"] {
  z-index: 5;
  background: var(--ui-pl-bg);
  box-shadow: 0 0 0 1px var(--ui-pl-border), 0 10px 24px -6px rgba(0, 0, 0, 0.14);
  transition: background-color 140ms ease, box-shadow 140ms ease;
  user-select: none;
}

:where(.dark, [data-theme="dark"]) .ui-pl__step[data-dragging="true"] {
  box-shadow: 0 0 0 1px var(--ui-pl-border), 0 12px 28px -6px rgba(0, 0, 0, 0.65);
}

.ui-pl__rail {
  position: absolute;
  top: 35px;
  bottom: -7px;
  left: calc(var(--ui-pl-inset) + 10.5px);
  width: 1px;
  background: var(--ui-pl-rail);
  opacity: 0;
  pointer-events: none;
  transition: opacity 220ms ease, left 420ms var(--ui-pl-ease);
}

.ui-pl[data-status="running"] .ui-pl__rail,
.ui-pl[data-status="done"] .ui-pl__rail {
  opacity: 1;
  transition-delay: 240ms, 0ms;
}

.ui-pl__rail::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--ui-pl-rail-done);
  transform-origin: top;
  transform: scaleY(0);
  transition: transform 560ms var(--ui-pl-ease);
}

.ui-pl__step[data-step-status="done"] .ui-pl__rail::after,
.ui-pl__step[data-step-status="skipped"] .ui-pl__rail::after {
  transform: scaleY(1);
}

.ui-pl__grip {
  position: absolute;
  top: 10px;
  left: 6px;
  width: 18px;
  height: 22px;
  border: 0;
  border-radius: 6px;
  padding: 0;
  background: transparent;
  color: var(--ui-pl-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  opacity: 0;
  touch-action: none;
  transition: opacity 150ms ease, color 140ms ease, background-color 140ms ease;
}

.ui-pl__grip:active,
.ui-pl__step[data-dragging="true"] .ui-pl__grip {
  cursor: grabbing;
  color: var(--ui-pl-ink);
}

.ui-pl[data-status="draft"] .ui-pl__step:hover .ui-pl__grip,
.ui-pl[data-status="draft"] .ui-pl__step:focus-within .ui-pl__grip,
.ui-pl[data-status="draft"] .ui-pl__step[data-dragging="true"] .ui-pl__grip {
  opacity: 1;
}

.ui-pl__grip:hover {
  color: var(--ui-pl-ink);
}

.ui-pl__marker {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  position: relative;
  z-index: 1;
  flex: none;
  background: var(--ui-pl-bg);
  box-shadow: inset 0 0 0 1px var(--ui-pl-border);
  color: var(--ui-pl-muted);
  transition: background-color 220ms ease, color 220ms ease, box-shadow 220ms ease;
}

.ui-pl__step[data-step-status="active"] .ui-pl__marker {
  background: transparent;
  box-shadow: none;
  color: var(--ui-pl-ink);
}

.ui-pl__step[data-step-status="done"] .ui-pl__marker {
  background: var(--ui-pl-done-bg);
  box-shadow: none;
  color: var(--ui-pl-done-fg);
  animation: ui-pl-pop 280ms var(--ui-pl-ease) both;
}

.ui-pl__step[data-step-status="failed"] .ui-pl__marker {
  background: var(--ui-pl-danger-bg);
  box-shadow: inset 0 0 0 1px var(--ui-pl-danger-ring);
  color: var(--ui-pl-danger);
  animation: ui-pl-pop 260ms var(--ui-pl-ease) both;
}

.ui-pl__step[data-step-status="skipped"] .ui-pl__marker {
  background: transparent;
  box-shadow: none;
  outline: 1px dashed var(--ui-pl-dash);
  outline-offset: -1px;
  color: var(--ui-pl-muted);
}

.ui-pl__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ui-pl__name {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-pl-ink);
  overflow-wrap: break-word;
  transition: color 180ms ease;
}

.ui-pl[data-status="draft"] .ui-pl__name {
  cursor: text;
}

.ui-pl[data-status="running"] .ui-pl__step[data-step-status="pending"] .ui-pl__name,
.ui-pl[data-status="done"] .ui-pl__step[data-step-status="pending"] .ui-pl__name {
  color: var(--ui-pl-sub);
}

.ui-pl__step[data-step-status="skipped"] .ui-pl__name {
  color: var(--ui-pl-muted);
  text-decoration: line-through;
}

.ui-pl__edit {
  width: calc(100% + 14px);
  height: 30px;
  margin: -5px -7px;
  padding: 0 7px;
  border: 0;
  border-radius: 8px;
  background: var(--ui-pl-bg);
  color: var(--ui-pl-ink);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  box-shadow: 0 0 0 1px var(--ui-pl-focus);
  outline: none;
}

.ui-pl__edit:focus,
.ui-pl__edit:focus-visible {
  outline: none;
}

.ui-pl__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 8px;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-pl-muted);
}

.ui-pl__detail {
  min-width: 0;
  overflow-wrap: break-word;
}

.ui-pl__tool {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--ui-pl-chip-bg);
  color: var(--ui-pl-sub);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}

.ui-pl__error {
  margin: 4px 0 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-pl-danger);
  animation: ui-pl-fade 200ms var(--ui-pl-ease) both;
}

.ui-pl__retry {
  margin-top: 8px;
  width: fit-content;
  height: 30px;
  padding: 0 11px 0 9px;
  border: 0;
  border-radius: 8px;
  background: var(--ui-pl-bg);
  color: var(--ui-pl-ink);
  box-shadow: var(--ui-pl-card-shadow);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background-color 140ms ease, transform 100ms ease;
  animation: ui-pl-fade 220ms var(--ui-pl-ease) both;
}

.ui-pl__retry:hover {
  background: var(--ui-pl-hover);
}

.ui-pl__retry:active {
  transform: scale(0.98);
}

.ui-pl__retry:focus-visible {
  outline: 2px solid var(--ui-pl-focus);
  outline-offset: 2px;
}

.ui-pl__aside {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 22px;
}

.ui-pl__remove {
  width: 28px;
  height: 28px;
  margin: -3px -4px -3px 0;
  border: 0;
  border-radius: 7px;
  padding: 0;
  background: transparent;
  color: var(--ui-pl-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 140ms ease, background-color 140ms ease, color 140ms ease;
}

.ui-pl[data-status="draft"] .ui-pl__step:hover .ui-pl__remove,
.ui-pl[data-status="draft"] .ui-pl__step:focus-within .ui-pl__remove,
.ui-pl__remove:focus-visible {
  opacity: 1;
}

.ui-pl__remove:hover {
  background: var(--ui-pl-tray);
  color: var(--ui-pl-ink);
}

.ui-pl__remove:focus-visible {
  outline: 2px solid var(--ui-pl-focus);
  outline-offset: -2px;
}

.ui-pl__dur {
  font-size: 12.5px;
  line-height: 22px;
  color: var(--ui-pl-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-pl__tail {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 420ms var(--ui-pl-ease), opacity 240ms ease;
}

.ui-pl[data-status="running"] .ui-pl__tail,
.ui-pl[data-status="done"] .ui-pl__tail {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.ui-pl__tail-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-pl__add {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  column-gap: 12px;
  align-items: center;
  min-height: 36px;
  margin: -2px 6px 8px;
  padding: 7px 10px 7px var(--ui-pl-inset);
  border-radius: 10px;
  transition: padding-left 420ms var(--ui-pl-ease), background-color 140ms ease;
}

.ui-pl__add:hover,
.ui-pl__add:focus-within {
  background: var(--ui-pl-hover);
}

.ui-pl__add-icon {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  outline: 1px dashed var(--ui-pl-dash);
  outline-offset: -1px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-pl-muted);
}

.ui-pl__add-input {
  width: 100%;
  min-width: 0;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--ui-pl-ink);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 20px;
  outline: none;
}

.ui-pl__add-input:focus,
.ui-pl__add-input:focus-visible {
  outline: none;
  box-shadow: none;
}

.ui-pl__add-input::placeholder {
  color: var(--ui-pl-muted);
}

.ui-pl__foot {
  min-height: 46px;
  padding: 0 6px 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-pl-muted);
  font-variant-numeric: tabular-nums;
}

.ui-pl__foot-inner {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  animation: ui-pl-fade 220ms var(--ui-pl-ease) both;
}

.ui-pl__hint {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-pl__actions {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.ui-pl__btn {
  height: 32px;
  border: 0;
  border-radius: 9px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease, transform 100ms ease;
}

.ui-pl__btn:active:not(:disabled) {
  transform: scale(0.98);
}

.ui-pl__btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.ui-pl__btn:focus-visible {
  outline: 2px solid var(--ui-pl-focus);
  outline-offset: 2px;
}

.ui-pl__btn--quiet {
  padding: 0 11px;
  background: transparent;
  color: var(--ui-pl-sub);
}

.ui-pl__btn--quiet:hover:not(:disabled) {
  background: color-mix(in srgb, var(--ui-pl-ink) 6%, transparent);
  color: var(--ui-pl-ink);
}

.ui-pl__btn--secondary {
  padding: 0 11px 0 9px;
  background: var(--ui-pl-bg);
  color: var(--ui-pl-ink);
  box-shadow: var(--ui-pl-card-shadow);
}

.ui-pl__btn--secondary:hover:not(:disabled) {
  background: var(--ui-pl-hover);
}

.ui-pl__btn--primary {
  padding: 0 11px 0 13px;
  background: var(--ui-pl-primary-bg);
  color: var(--ui-pl-primary-fg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
}

.ui-pl__btn--primary:hover:not(:disabled) {
  opacity: 0.9;
}

.ui-pl__foot-icon {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: var(--ui-pl-ink);
}

.ui-pl__foot[data-phase="failed"] .ui-pl__foot-icon,
.ui-pl__foot[data-phase="failed"] .ui-pl__status-text {
  color: var(--ui-pl-danger);
}

.ui-pl__status-text {
  font-weight: 500;
  color: var(--ui-pl-ink);
}

.ui-pl__elapsed {
  margin-left: auto;
  padding-right: 6px;
  color: var(--ui-pl-muted);
  white-space: nowrap;
}

.ui-pl__spinner {
  display: block;
}

.ui-pl__spinner line {
  animation: ui-pl-ray 800ms linear infinite;
}

.ui-pl__draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  animation: ui-pl-draw 260ms var(--ui-pl-ease) both;
}

.ui-pl__sr {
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

@keyframes ui-pl-fade {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-pl-enter {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-pl-pop {
  from {
    transform: scale(0.5);
  }
  to {
    transform: none;
  }
}

@keyframes ui-pl-draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes ui-pl-ray {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0.18;
  }
}

@container (max-width: 400px) {
  .ui-pl__hint {
    display: none;
  }
}

@container (max-width: 340px) {
  .ui-pl__head {
    padding: 14px 12px 6px;
  }
  .ui-pl__list {
    padding: 0 4px 6px;
  }
  .ui-pl__step {
    column-gap: 8px;
    padding-right: 8px;
  }
  .ui-pl__add {
    column-gap: 8px;
    margin: -2px 4px 6px;
    padding-right: 8px;
  }
  .ui-pl__foot {
    padding: 0 4px 0 8px;
  }
}

@media (hover: none), (pointer: coarse) {
  .ui-pl[data-status="draft"] .ui-pl__grip,
  .ui-pl[data-status="draft"] .ui-pl__remove {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-pl *,
  .ui-pl *::before,
  .ui-pl *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
  }
  .ui-pl__spinner line {
    opacity: 0.55;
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

function formatStepDuration(ms: number): string {
  const clamped = Math.max(0, ms);
  const secs = clamped / 1000;
  if (secs < 60) return `${secs.toFixed(1)}s`;
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return `${m}m ${s}s`;
}

function formatTotalSeconds(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

function PlanListIcon() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7" />
      <circle cx="3.25" cy="4.5" r=".7" fill="currentColor" stroke="none" />
      <circle cx="3.25" cy="8" r=".7" fill="currentColor" stroke="none" />
      <circle cx="3.25" cy="11.5" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.2l2 1.3" />
    </svg>
  );
}

function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="4" r="1.1" />
      <circle cx="10" cy="4" r="1.1" />
      <circle cx="6" cy="8" r="1.1" />
      <circle cx="10" cy="8" r="1.1" />
      <circle cx="6" cy="12" r="1.1" />
      <circle cx="10" cy="12" r="1.1" />
    </svg>
  );
}

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4.5v7M4.5 8h7" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill="currentColor" aria-hidden="true">
      <path d="M5.5 3.8v8.4L12 8z" />
    </svg>
  );
}

function CheckMarkIcon() {
  return (
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.2 8.4 6.8 11l5-5.6" pathLength={1} className="ui-pl__draw" />
    </svg>
  );
}

function ExclamationIcon() {
  return (
    <svg viewBox="0 0 16 16" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4.2v4.4M8 11.6h.01" />
    </svg>
  );
}

function RaySpinner() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className="ui-pl__spinner" aria-hidden="true">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
        <line
          key={deg}
          x1="8"
          y1="1.75"
          x2="8"
          y2="4.75"
          transform={`rotate(${deg} 8 8)`}
          style={{ animationDelay: `${-(8 - i) * 100}ms` }}
        />
      ))}
    </svg>
  );
}

function RetryIcon() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.6-3.7" />
      <path d="M13 3v2.6h-2.6" />
    </svg>
  );
}

function FooterCheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" />
      <path d="M5.4 8.2 7.2 10l3.5-3.8" pathLength={1} className="ui-pl__draw" />
    </svg>
  );
}

function FooterFailedIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.8v3.6M8 11.2h.01" />
    </svg>
  );
}

export function AgentPlan({
  steps: controlledSteps,
  defaultSteps = [],
  status = "draft",
  onChange,
  onRun,
  onCancel,
  onRetry,
  title,
  estimate,
  className,
}: AgentPlanProps) {
  ensureStyles();

  const reactId = useId();
  const headingId = `${reactId}-title`;
  const shortcutsId = `${reactId}-shortcuts`;

  const isControlled = controlledSteps !== undefined;
  const [internalSteps, setInternalSteps] = useState<PlanStep[]>(defaultSteps);
  const steps = isControlled ? controlledSteps : internalSteps;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [enteringIds, setEnteringIds] = useState<Set<string>>(() => new Set());
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set());

  const [dragState, setDragState] = useState<{
    id: string;
    offsetY: number;
  } | null>(null);

  const dragMetaRef = useRef<{
    id: string;
    pointerId: number;
    anchorY: number;
    startIndex: number;
    currentIndex: number;
    title: string;
  } | null>(null);

  const stepElsRef = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());
  const addInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const tailInnerRef = useRef<HTMLDivElement>(null);
  const nextIdCounterRef = useRef(1);

  const stepStartRef = useRef<Map<string, number>>(new Map());
  const stepMeasuredRef = useRef<Map<string, number>>(new Map());
  const prevStepStatusesRef = useRef<Map<string, PlanStepStatus>>(new Map());
  const runStartRef = useRef<number | null>(null);
  const runElapsedRef = useRef<number>(0);
  const prevPlanStatusRef = useRef<PlanStatus>(status);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const commitSteps = useCallback(
    (next: PlanStep[]) => {
      if (!isControlled) {
        setInternalSteps(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  useEffect(() => {
    if (status !== "draft") {
      setEditingId(null);
      setDragState(null);
      dragMetaRef.current = null;
    }
  }, [status]);

  useEffect(() => {
    const node = tailInnerRef.current;
    if (!node) return;
    if (status === "draft") {
      node.removeAttribute("inert");
    } else {
      node.setAttribute("inert", "");
    }
  }, [status]);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    const now = Date.now();
    const prevPlanStatus = prevPlanStatusRef.current;

    if (status === "running" && prevPlanStatus !== "running") {
      runStartRef.current = now;
      runElapsedRef.current = 0;
      stepStartRef.current.clear();
      stepMeasuredRef.current.clear();
      setNowTick(now);
    } else if (status === "done" && prevPlanStatus === "running") {
      if (runStartRef.current !== null) {
        runElapsedRef.current = now - runStartRef.current;
      }
      setAnnouncement(`Plan complete in ${formatTotalSeconds(runElapsedRef.current)}`);
    } else if (status === "draft" && prevPlanStatus !== "draft") {
      runStartRef.current = null;
      runElapsedRef.current = 0;
      stepStartRef.current.clear();
      stepMeasuredRef.current.clear();
    }
    prevPlanStatusRef.current = status;

    const prevMap = prevStepStatusesRef.current;
    const nextMap = new Map<string, PlanStepStatus>();

    for (const s of steps) {
      const curr: PlanStepStatus = s.status ?? "pending";
      const prev = prevMap.get(s.id);
      nextMap.set(s.id, curr);

      if (curr === "pending") {
        stepStartRef.current.delete(s.id);
        stepMeasuredRef.current.delete(s.id);
      } else if (curr === "active" && prev !== "active") {
        stepStartRef.current.set(s.id, now);
        stepMeasuredRef.current.delete(s.id);
        if (status === "running") {
          setAnnouncement(`Running step: ${s.title}`);
        }
      } else if ((curr === "done" || curr === "failed") && prev === "active") {
        const started = stepStartRef.current.get(s.id);
        if (started !== undefined && s.duration === undefined) {
          stepMeasuredRef.current.set(s.id, now - started);
        }
        stepStartRef.current.delete(s.id);
        if (curr === "done") {
          setAnnouncement(`Completed step: ${s.title}`);
        } else {
          setAnnouncement(`Step failed: ${s.title}${s.error ? `. ${s.error}` : ""}`);
        }
      }
    }

    prevStepStatusesRef.current = nextMap;
  }, [steps, status]);

  const failedIndex = useMemo(
    () => (status === "running" ? steps.findIndex((s) => s.status === "failed") : -1),
    [steps, status],
  );
  const activeIndex = useMemo(
    () => (status === "running" ? steps.findIndex((s) => s.status === "active") : -1),
    [steps, status],
  );

  useEffect(() => {
    if (status !== "running" || failedIndex !== -1) return;
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, [status, failedIndex]);

  useLayoutEffect(() => {
    const currentTops = new Map<string, number>();
    stepElsRef.current.forEach((el, id) => {
      currentTops.set(id, el.getBoundingClientRect().top);
    });

    if (prevTopsRef.current.size > 0 && !prefersReducedMotion()) {
      const draggedId = dragMetaRef.current?.id ?? null;
      currentTops.forEach((newTop, id) => {
        if (id === draggedId) return;
        const oldTop = prevTopsRef.current.get(id);
        if (oldTop === undefined) return;
        const delta = oldTop - newTop;
        if (Math.abs(delta) < 0.5) return;
        const el = stepElsRef.current.get(id);
        if (!el) return;

        el.style.transition = "none";
        el.style.transform = `translateY(${delta}px)`;
        void el.getBoundingClientRect();
        el.style.transition = "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "";

        const cleanup = () => {
          el.style.transition = "";
          el.style.transform = "";
          el.removeEventListener("transitionend", cleanup);
        };
        el.addEventListener("transitionend", cleanup);
        window.setTimeout(cleanup, 380);
      });
    }

    prevTopsRef.current = currentTops;
  }, [steps]);

  const moveStep = useCallback(
    (fromIndex: number, toIndex: number, announce = true) => {
      if (fromIndex === toIndex || toIndex < 0 || toIndex >= steps.length) return;
      const next = [...steps];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return;
      next.splice(toIndex, 0, moved);
      commitSteps(next);
      if (announce) {
        setAnnouncement(`Moved '${moved.title}' to position ${toIndex + 1} of ${next.length}`);
      }
    },
    [steps, commitSteps],
  );

  const removeStep = useCallback(
    (step: PlanStep, index: number) => {
      if (status !== "draft") return;
      const focusTargetId =
        steps[index + 1]?.id ?? steps[index - 1]?.id ?? null;

      const finish = () => {
        setRemovingIds((prev) => {
          const copy = new Set(prev);
          copy.delete(step.id);
          return copy;
        });
        const next = steps.filter((s) => s.id !== step.id);
        commitSteps(next);
        setAnnouncement(`Removed '${step.title}'`);
        requestAnimationFrame(() => {
          if (focusTargetId && stepElsRef.current.has(focusTargetId)) {
            stepElsRef.current.get(focusTargetId)?.focus();
          } else {
            addInputRef.current?.focus();
          }
        });
      };

      if (prefersReducedMotion()) {
        finish();
        return;
      }

      setRemovingIds((prev) => {
        const copy = new Set(prev);
        copy.add(step.id);
        return copy;
      });
      window.setTimeout(finish, 190);
    },
    [status, steps, commitSteps],
  );

  const startRename = useCallback(
    (step: PlanStep) => {
      if (status !== "draft") return;
      setEditingId(step.id);
      setEditValue(step.title);
    },
    [status],
  );

  const saveRename = useCallback(
    (step: PlanStep, returnFocus: boolean) => {
      const trimmed = editValue.trim();
      setEditingId(null);
      if (trimmed && trimmed !== step.title) {
        const next = steps.map((s) => (s.id === step.id ? { ...s, title: trimmed } : s));
        commitSteps(next);
        setAnnouncement(`Renamed step to '${trimmed}'`);
      }
      if (returnFocus) {
        requestAnimationFrame(() => {
          stepElsRef.current.get(step.id)?.focus();
        });
      }
    },
    [editValue, steps, commitSteps],
  );

  const cancelRename = useCallback((stepId: string) => {
    setEditingId(null);
    requestAnimationFrame(() => {
      stepElsRef.current.get(stepId)?.focus();
    });
  }, []);

  const handleAddStep = useCallback(() => {
    if (status !== "draft") return;
    const trimmed = draftTitle.trim();
    if (!trimmed) return;
    const id = `step-${Date.now()}-${nextIdCounterRef.current++}`;
    const next = [...steps, { id, title: trimmed }];
    setEnteringIds((prev) => {
      const copy = new Set(prev);
      copy.add(id);
      return copy;
    });
    window.setTimeout(() => {
      setEnteringIds((prev) => {
        const copy = new Set(prev);
        copy.delete(id);
        return copy;
      });
    }, 260);
    setDraftTitle("");
    commitSteps(next);
    setAnnouncement(`Added '${trimmed}' as step ${next.length}`);
  }, [status, draftTitle, steps, commitSteps]);

  const handleGripPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, step: PlanStep, index: number) => {
      if (status !== "draft" || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragMetaRef.current = {
        id: step.id,
        pointerId: e.pointerId,
        anchorY: e.clientY,
        startIndex: index,
        currentIndex: index,
        title: step.title,
      };
      setDragState({ id: step.id, offsetY: 0 });
    },
    [status],
  );

  const handleGripPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const meta = dragMetaRef.current;
      if (!meta || meta.pointerId !== e.pointerId) return;

      const offsetY = e.clientY - meta.anchorY;
      setDragState({ id: meta.id, offsetY });

      const draggedEl = stepElsRef.current.get(meta.id);
      if (!draggedEl) return;
      const draggedRect = draggedEl.getBoundingClientRect();
      const draggedCenterY = draggedRect.top + draggedRect.height / 2;

      const idx = steps.findIndex((s) => s.id === meta.id);
      if (idx === -1) return;

      if (offsetY < 0 && idx > 0) {
        const prevStep = steps[idx - 1];
        const prevEl = stepElsRef.current.get(prevStep.id);
        if (prevEl) {
          const prevRect = prevEl.getBoundingClientRect();
          if (draggedCenterY < prevRect.top + prevRect.height / 2) {
            meta.anchorY -= prevRect.height;
            meta.currentIndex = idx - 1;
            setDragState({ id: meta.id, offsetY: e.clientY - meta.anchorY });
            moveStep(idx, idx - 1, false);
          }
        }
      } else if (offsetY > 0 && idx < steps.length - 1) {
        const nextStep = steps[idx + 1];
        const nextEl = stepElsRef.current.get(nextStep.id);
        if (nextEl) {
          const nextRect = nextEl.getBoundingClientRect();
          if (draggedCenterY > nextRect.top + nextRect.height / 2) {
            meta.anchorY += nextRect.height;
            meta.currentIndex = idx + 1;
            setDragState({ id: meta.id, offsetY: e.clientY - meta.anchorY });
            moveStep(idx, idx + 1, false);
          }
        }
      }
    },
    [steps, moveStep],
  );

  const finishDrag = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (meta.currentIndex !== meta.startIndex) {
      setAnnouncement(
        `Moved '${meta.title}' to position ${meta.currentIndex + 1} of ${steps.length}`,
      );
    }
    dragMetaRef.current = null;
    setDragState(null);
  }, [steps.length]);

  const handleStepKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLLIElement>, step: PlanStep, index: number) => {
      if (status !== "draft" || editingId === step.id) return;
      if (e.target !== e.currentTarget) return;

      if (e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        if (index > 0) {
          moveStep(index, index - 1, true);
          requestAnimationFrame(() => stepElsRef.current.get(step.id)?.focus());
        }
        return;
      }
      if (e.altKey && e.key === "ArrowDown") {
        e.preventDefault();
        if (index < steps.length - 1) {
          moveStep(index, index + 1, true);
          requestAnimationFrame(() => stepElsRef.current.get(step.id)?.focus());
        }
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = steps[index - 1];
        if (prev) stepElsRef.current.get(prev.id)?.focus();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = steps[index + 1];
        if (next) stepElsRef.current.get(next.id)?.focus();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        startRename(step);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeStep(step, index);
      }
    },
    [status, editingId, steps, moveStep, startRename, removeStep],
  );

  const totalRunMs = useMemo(() => {
    if (status === "running") {
      if (runStartRef.current !== null) {
        return Math.max(0, nowTick - runStartRef.current);
      }
    }
    if (status === "done" && runElapsedRef.current > 0) {
      return runElapsedRef.current;
    }
    return steps.reduce((acc, s) => {
      const dur = s.duration ?? stepMeasuredRef.current.get(s.id) ?? 0;
      return acc + dur;
    }, 0);
  }, [status, nowTick, steps]);

  const footerPhase: "draft" | "running" | "failed" | "done" =
    status === "draft"
      ? "draft"
      : status === "done"
        ? "done"
        : failedIndex !== -1
          ? "failed"
          : "running";

  const currentStepNumber = useMemo(() => {
    if (activeIndex !== -1) return activeIndex + 1;
    const doneCount = steps.filter((s) => s.status === "done" || s.status === "skipped").length;
    return Math.min(steps.length, Math.max(1, doneCount + 1));
  }, [activeIndex, steps]);

  const getStepDurationLabel = (step: PlanStep, stepStatus: PlanStepStatus): string | null => {
    if (status === "draft") return null;
    if (stepStatus === "active") {
      if (step.duration !== undefined) return formatStepDuration(step.duration);
      const started = stepStartRef.current.get(step.id);
      return formatStepDuration(started !== undefined ? nowTick - started : 0);
    }
    if (stepStatus === "done" || stepStatus === "failed") {
      const dur = step.duration ?? stepMeasuredRef.current.get(step.id);
      if (dur !== undefined) return formatStepDuration(dur);
    }
    return null;
  };

  return (
    <div
      className={className ? `ui-pl ${className}` : "ui-pl"}
      data-status={status}
    >
      <div className="ui-pl__card">
        <div className="ui-pl__head">
          <div className="ui-pl__meta">
            <span className="ui-pl__state">
              <PlanListIcon />
              <span>
                Plan · {steps.length} {steps.length === 1 ? "step" : "steps"}
              </span>
            </span>
            {status === "draft" && estimate && (
              <span className="ui-pl__estimate">
                <ClockIcon />
                <span>{estimate}</span>
              </span>
            )}
          </div>
          {title && (
            <h3 id={headingId} className="ui-pl__title">
              {title}
            </h3>
          )}
        </div>

        <span id={shortcutsId} className="ui-pl__sr">
          Use up and down arrow keys to move between steps, Alt plus arrow keys to reorder, Enter to rename, and Delete to remove.
        </span>

        <ol
          className="ui-pl__list"
          aria-labelledby={title ? headingId : undefined}
          aria-label={!title ? "Agent plan steps" : undefined}
        >
          {steps.map((step, index) => {
            const effectiveStatus: PlanStepStatus =
              status === "draft" ? "pending" : (step.status ?? "pending");
            const isDragging = dragState?.id === step.id;
            const isEditing = status === "draft" && editingId === step.id;
            const isLast = index === steps.length - 1;
            const durationText = getStepDurationLabel(step, effectiveStatus);

            return (
              <li
                key={step.id}
                ref={(el) => {
                  if (el) stepElsRef.current.set(step.id, el);
                  else stepElsRef.current.delete(step.id);
                }}
                className="ui-pl__item"
                data-entering={enteringIds.has(step.id) ? "true" : undefined}
                data-removing={removingIds.has(step.id) ? "true" : undefined}
                data-dragging={isDragging ? "true" : undefined}
                tabIndex={status === "draft" ? 0 : undefined}
                aria-describedby={status === "draft" ? shortcutsId : undefined}
                aria-current={status === "running" && effectiveStatus === "active" ? "step" : undefined}
                style={
                  isDragging
                    ? { transform: `translateY(${dragState.offsetY}px)` }
                    : undefined
                }
                onKeyDown={(e) => handleStepKeyDown(e, step, index)}
              >
                <div className="ui-pl__item-inner">
                  <div
                    className="ui-pl__step"
                    data-step-status={effectiveStatus}
                    data-dragging={isDragging ? "true" : undefined}
                  >
                    {!isLast && <span className="ui-pl__rail" aria-hidden="true" />}

                    {status === "draft" && (
                      <button
                        type="button"
                        className="ui-pl__grip"
                        tabIndex={-1}
                        aria-hidden="true"
                        onPointerDown={(e) => handleGripPointerDown(e, step, index)}
                        onPointerMove={handleGripPointerMove}
                        onPointerUp={finishDrag}
                        onPointerCancel={finishDrag}
                      >
                        <GripIcon />
                      </button>
                    )}

                    <span className="ui-pl__marker" aria-hidden="true">
                      {effectiveStatus === "active" ? (
                        <RaySpinner />
                      ) : effectiveStatus === "done" ? (
                        <CheckMarkIcon />
                      ) : effectiveStatus === "failed" ? (
                        <ExclamationIcon />
                      ) : (
                        index + 1
                      )}
                    </span>

                    <div className="ui-pl__body">
                      {isEditing ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          className="ui-pl__edit"
                          aria-label={`Rename step ${index + 1}`}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={() => saveRename(step, false)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.stopPropagation();
                              saveRename(step, true);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              e.stopPropagation();
                              cancelRename(step.id);
                            }
                          }}
                        />
                      ) : (
                        <span
                          className="ui-pl__name"
                          onDoubleClick={() => startRename(step)}
                        >
                          {step.title}
                        </span>
                      )}

                      {status !== "draft" && (
                        <span className="ui-pl__sr">
                          {` — ${effectiveStatus}`}
                        </span>
                      )}

                      {(step.detail || step.tool) && (
                        <div className="ui-pl__sub">
                          {step.detail && (
                            <span className="ui-pl__detail">{step.detail}</span>
                          )}
                          {step.tool && (
                            <code className="ui-pl__tool">{step.tool}</code>
                          )}
                        </div>
                      )}

                      {effectiveStatus === "failed" && step.error && (
                        <p className="ui-pl__error">{step.error}</p>
                      )}

                      {effectiveStatus === "failed" && onRetry && (
                        <button
                          type="button"
                          className="ui-pl__retry"
                          onClick={() => onRetry(step.id)}
                        >
                          <RetryIcon />
                          <span>Retry from here</span>
                        </button>
                      )}
                    </div>

                    <div className="ui-pl__aside">
                      {status === "draft" ? (
                        <button
                          type="button"
                          className="ui-pl__remove"
                          aria-label={`Remove ${step.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeStep(step, index);
                          }}
                        >
                          <RemoveIcon />
                        </button>
                      ) : (
                        durationText && (
                          <span className="ui-pl__dur">{durationText}</span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="ui-pl__tail">
          <div ref={tailInnerRef} className="ui-pl__tail-inner">
            <div className="ui-pl__add">
              <span className="ui-pl__add-icon" aria-hidden="true">
                <PlusIcon />
              </span>
              <input
                ref={addInputRef}
                type="text"
                className="ui-pl__add-input"
                placeholder="Add step"
                aria-label="Add step"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddStep();
                  }
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="ui-pl__foot" data-phase={footerPhase}>
        {footerPhase === "draft" && (
          <div key="draft" className="ui-pl__foot-inner">
            <span className="ui-pl__hint">
              Drag to reorder · double-click to rename
            </span>
            <div className="ui-pl__actions">
              {onCancel && (
                <button
                  type="button"
                  className="ui-pl__btn ui-pl__btn--quiet"
                  onClick={onCancel}
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                className="ui-pl__btn ui-pl__btn--primary"
                disabled={steps.length === 0}
                onClick={() => onRun?.(steps)}
              >
                <span>Run plan</span>
                <PlayIcon />
              </button>
            </div>
          </div>
        )}

        {footerPhase === "running" && (
          <div key="running" className="ui-pl__foot-inner">
            <span className="ui-pl__foot-icon">
              <RaySpinner />
            </span>
            <span className="ui-pl__status-text">
              Running · {currentStepNumber} of {steps.length}
            </span>
            <span className="ui-pl__elapsed">{formatTotalSeconds(totalRunMs)}</span>
          </div>
        )}

        {footerPhase === "failed" && (
          <div key="failed" className="ui-pl__foot-inner">
            <span className="ui-pl__foot-icon">
              <FooterFailedIcon />
            </span>
            <span className="ui-pl__status-text">
              Stopped · step {failedIndex + 1} failed
            </span>
          </div>
        )}

        {footerPhase === "done" && (
          <div key="done" className="ui-pl__foot-inner">
            <span className="ui-pl__foot-icon">
              <FooterCheckIcon />
            </span>
            <span className="ui-pl__status-text">
              Done in {formatTotalSeconds(totalRunMs)}
            </span>
            {onRun && (
              <button
                type="button"
                className="ui-pl__btn ui-pl__btn--secondary"
                style={{ marginLeft: "auto" }}
                onClick={() => onRun(steps)}
              >
                <RetryIcon />
                <span>Run again</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="ui-pl__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AgentPlan;
