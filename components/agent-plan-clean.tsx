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

const STYLE_ID = "ui-plc-styles";

const CSS = `
.ui-plc {
  --ui-plc-bg: var(--aui-surface, #ffffff);
  --ui-plc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-plc-strong: #000000;
  --ui-plc-sub: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-plc-muted: rgba(0, 0, 0, 0.45);
  --ui-plc-faint: rgba(0, 0, 0, 0.1);
  --ui-plc-line: rgba(0, 0, 0, 0.06);
  --ui-plc-rail: rgba(0, 0, 0, 0.08);
  --ui-plc-hover: rgba(0, 0, 0, 0.035);
  --ui-plc-chip-bg: rgba(0, 0, 0, 0.045);
  --ui-plc-accent: rgba(0, 96, 226, 0.765);
  --ui-plc-on-accent: #ffffff;
  --ui-plc-danger: #f04438;
  --ui-plc-danger-bg: color-mix(in srgb, #f04438 8%, transparent);
  --ui-plc-primary-bg: rgba(0, 0, 0, 0.88);
  --ui-plc-primary-fg: #ffffff;
  --ui-plc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-plc-btn-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 1px 1px -1px rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.04);
  --ui-plc-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --ui-plc-inset: 30px;

  width: 100%;
  max-width: 440px;
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-plc-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-plc *,
.ui-plc *::before,
.ui-plc *::after {
  box-sizing: border-box;
}

.ui-plc[data-status="running"],
.ui-plc[data-status="done"] {
  --ui-plc-inset: 10px;
}

:where(.dark, [data-theme="dark"]) .ui-plc {
  --ui-plc-bg: #1c1c1e;
  --ui-plc-ink: rgba(255, 255, 255, 0.88);
  --ui-plc-strong: #ffffff;
  --ui-plc-sub: rgba(255, 255, 255, 0.62);
  --ui-plc-muted: rgba(255, 255, 255, 0.46);
  --ui-plc-faint: rgba(255, 255, 255, 0.14);
  --ui-plc-line: rgba(255, 255, 255, 0.08);
  --ui-plc-rail: rgba(255, 255, 255, 0.1);
  --ui-plc-hover: rgba(255, 255, 255, 0.05);
  --ui-plc-chip-bg: rgba(255, 255, 255, 0.07);
  --ui-plc-accent: #4fb0fe;
  --ui-plc-on-accent: #ffffff;
  --ui-plc-danger: #ff6b5f;
  --ui-plc-danger-bg: color-mix(in srgb, #ff6b5f 14%, transparent);
  --ui-plc-primary-bg: rgba(255, 255, 255, 0.9);
  --ui-plc-primary-fg: #111111;
  --ui-plc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
  --ui-plc-btn-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.12), 0 1px 2px 0 rgba(0, 0, 0, 0.35);
}

.ui-plc__card {
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--ui-plc-bg);
  box-shadow: var(--ui-plc-shadow);
  overflow: hidden;
}

.ui-plc__head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 16px 10px;
}

.ui-plc__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 16px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-plc-muted);
  font-variant-numeric: tabular-nums;
}

.ui-plc__state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ui-plc__state svg,
.ui-plc__estimate svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--ui-plc-muted);
}

.ui-plc__estimate {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.ui-plc__title {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  color: var(--ui-plc-strong);
  overflow-wrap: break-word;
}

.ui-plc__list {
  margin: 0;
  padding: 0 6px 6px;
  list-style: none;
  position: relative;
}

.ui-plc__item {
  display: grid;
  grid-template-rows: 1fr;
  outline: none;
  transition: grid-template-rows 200ms var(--ui-plc-ease), opacity 180ms ease;
}

.ui-plc__item:focus-visible .ui-plc__step {
  box-shadow: inset 0 0 0 1.5px var(--ui-plc-accent);
  background: var(--ui-plc-hover);
}

.ui-plc__item[data-dragging="true"] {
  position: relative;
  z-index: 5;
}

.ui-plc__item[data-entering="true"] {
  animation: ui-plc-enter 220ms var(--ui-plc-ease) both;
}

.ui-plc__item[data-removing="true"] {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.ui-plc__item-inner {
  overflow: visible;
  min-height: 0;
}

.ui-plc__item[data-removing="true"] .ui-plc__item-inner {
  overflow: hidden;
}

.ui-plc__step {
  position: relative;
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto;
  column-gap: 10px;
  align-items: start;
  padding: 8px 10px 8px var(--ui-plc-inset);
  border-radius: 6px;
  outline: none;
  transition: padding-left 420ms var(--ui-plc-ease), background-color 140ms ease, box-shadow 180ms ease;
}

.ui-plc[data-status="draft"] .ui-plc__step:hover {
  background: var(--ui-plc-hover);
}

.ui-plc__step:focus-visible {
  box-shadow: inset 0 0 0 1.5px var(--ui-plc-accent);
  background: var(--ui-plc-hover);
}

.ui-plc__step[data-dragging="true"] {
  z-index: 5;
  background: var(--ui-plc-bg);
  box-shadow: 0 0 0 0.5px var(--ui-plc-faint), 0 8px 20px -4px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.06);
  transition: background-color 140ms ease, box-shadow 140ms ease;
  user-select: none;
}

:where(.dark, [data-theme="dark"]) .ui-plc__step[data-dragging="true"] {
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.16), 0 10px 24px -4px rgba(0, 0, 0, 0.6);
}

.ui-plc__rail {
  position: absolute;
  top: 31px;
  bottom: -5px;
  left: calc(var(--ui-plc-inset) + 9.5px);
  width: 1px;
  background: var(--ui-plc-rail);
  opacity: 0;
  pointer-events: none;
  transition: opacity 220ms ease, left 420ms var(--ui-plc-ease);
}

.ui-plc[data-status="running"] .ui-plc__rail,
.ui-plc[data-status="done"] .ui-plc__rail {
  opacity: 1;
  transition-delay: 240ms, 0ms;
}

.ui-plc__rail::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--ui-plc-accent);
  transform-origin: top;
  transform: scaleY(0);
  transition: transform 560ms var(--ui-plc-ease);
}

.ui-plc__step[data-step-status="done"] .ui-plc__rail::after,
.ui-plc__step[data-step-status="skipped"] .ui-plc__rail::after {
  transform: scaleY(1);
}

.ui-plc__grip {
  position: absolute;
  top: 8px;
  left: 6px;
  width: 18px;
  height: 20px;
  border: 0;
  border-radius: 5px;
  padding: 0;
  background: transparent;
  color: var(--ui-plc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  opacity: 0;
  touch-action: none;
  transition: opacity 150ms ease, color 140ms ease, background-color 140ms ease;
}

.ui-plc__grip:active,
.ui-plc__step[data-dragging="true"] .ui-plc__grip {
  cursor: grabbing;
  color: var(--ui-plc-ink);
}

.ui-plc[data-status="draft"] .ui-plc__step:hover .ui-plc__grip,
.ui-plc[data-status="draft"] .ui-plc__step:focus-within .ui-plc__grip,
.ui-plc[data-status="draft"] .ui-plc__step[data-dragging="true"] .ui-plc__grip {
  opacity: 1;
}

.ui-plc__grip:hover {
  color: var(--ui-plc-ink);
  background: var(--ui-plc-hover);
}

.ui-plc__marker {
  width: 20px;
  height: 20px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  position: relative;
  z-index: 1;
  flex: none;
  background: var(--ui-plc-bg);
  box-shadow: inset 0 0 0 0.5px var(--ui-plc-faint);
  color: var(--ui-plc-muted);
  transition: background-color 220ms ease, color 220ms ease, box-shadow 220ms ease;
}

.ui-plc__step[data-step-status="active"] .ui-plc__marker {
  background: transparent;
  box-shadow: none;
  color: var(--ui-plc-accent);
}

.ui-plc__step[data-step-status="done"] .ui-plc__marker {
  background: var(--ui-plc-accent);
  box-shadow: none;
  color: var(--ui-plc-on-accent);
  animation: ui-plc-pop 280ms var(--ui-plc-ease) both;
}

.ui-plc__step[data-step-status="failed"] .ui-plc__marker {
  background: var(--ui-plc-danger-bg);
  box-shadow: none;
  color: var(--ui-plc-danger);
  animation: ui-plc-pop 260ms var(--ui-plc-ease) both;
}

.ui-plc__step[data-step-status="skipped"] .ui-plc__marker {
  background: transparent;
  box-shadow: none;
  outline: 1px dashed var(--ui-plc-faint);
  outline-offset: -1px;
  color: var(--ui-plc-muted);
}

.ui-plc__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ui-plc__name {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-plc-ink);
  overflow-wrap: break-word;
  transition: color 180ms ease;
}

.ui-plc[data-status="draft"] .ui-plc__name {
  cursor: text;
}

.ui-plc[data-status="running"] .ui-plc__step[data-step-status="pending"] .ui-plc__name,
.ui-plc[data-status="done"] .ui-plc__step[data-step-status="pending"] .ui-plc__name {
  color: var(--ui-plc-sub);
}

.ui-plc__step[data-step-status="skipped"] .ui-plc__name {
  color: var(--ui-plc-muted);
  text-decoration: line-through;
}

.ui-plc__edit {
  width: calc(100% + 14px);
  height: 28px;
  margin: -4px -7px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: var(--ui-plc-bg);
  color: var(--ui-plc-strong);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  box-shadow: 0 0 0 0.5px var(--ui-plc-faint), 0 0 0 2px color-mix(in srgb, var(--ui-plc-accent) 22%, transparent);
  outline: none;
}

.ui-plc__edit:focus,
.ui-plc__edit:focus-visible {
  outline: none;
}

.ui-plc__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-plc-muted);
}

.ui-plc__detail {
  min-width: 0;
  overflow-wrap: break-word;
}

.ui-plc__tool {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  background: var(--ui-plc-chip-bg);
  color: var(--ui-plc-sub);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}

.ui-plc__error {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-plc-danger);
  animation: ui-plc-fade 200ms var(--ui-plc-ease) both;
}

.ui-plc__retry {
  margin-top: 8px;
  width: fit-content;
  height: 28px;
  padding: 0 10px 0 8px;
  border: 0;
  border-radius: 6px;
  background: var(--ui-plc-bg);
  color: var(--ui-plc-ink);
  box-shadow: var(--ui-plc-btn-shadow);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background-color 140ms ease, transform 100ms ease;
  animation: ui-plc-fade 220ms var(--ui-plc-ease) both;
}

.ui-plc__retry:hover {
  background: var(--ui-plc-hover);
}

.ui-plc__retry:active {
  transform: scale(0.98);
}

.ui-plc__retry:focus-visible {
  outline: 2px solid var(--ui-plc-accent);
  outline-offset: 2px;
}

.ui-plc__aside {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 20px;
}

.ui-plc__remove {
  width: 28px;
  height: 28px;
  margin: -4px -6px -4px 0;
  border: 0;
  border-radius: 6px;
  padding: 0;
  background: transparent;
  color: var(--ui-plc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 140ms ease, background-color 140ms ease, color 140ms ease;
}

.ui-plc[data-status="draft"] .ui-plc__step:hover .ui-plc__remove,
.ui-plc[data-status="draft"] .ui-plc__step:focus-within .ui-plc__remove,
.ui-plc__remove:focus-visible {
  opacity: 1;
}

.ui-plc__remove:hover {
  background: var(--ui-plc-hover);
  color: var(--ui-plc-ink);
}

.ui-plc__remove:focus-visible {
  outline: 2px solid var(--ui-plc-accent);
  outline-offset: -2px;
}

.ui-plc__dur {
  font-size: 12px;
  line-height: 20px;
  color: var(--ui-plc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-plc__tail {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 420ms var(--ui-plc-ease), opacity 240ms ease;
}

.ui-plc[data-status="running"] .ui-plc__tail,
.ui-plc[data-status="done"] .ui-plc__tail {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.ui-plc__tail-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-plc__add {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  column-gap: 10px;
  align-items: center;
  min-height: 32px;
  margin: -4px 6px 8px;
  padding: 6px 10px 6px var(--ui-plc-inset);
  border-radius: 6px;
  transition: padding-left 420ms var(--ui-plc-ease), background-color 140ms ease;
}

.ui-plc__add:hover,
.ui-plc__add:focus-within {
  background: var(--ui-plc-hover);
}

.ui-plc__add-icon {
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-plc-muted);
}

.ui-plc__add-input {
  width: 100%;
  min-width: 0;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--ui-plc-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  outline: none;
}

.ui-plc__add-input:focus,
.ui-plc__add-input:focus-visible {
  outline: none;
  box-shadow: none;
}

.ui-plc__add-input::placeholder {
  color: var(--ui-plc-muted);
}

.ui-plc__foot {
  min-height: 48px;
  padding: 0 10px 0 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-top: 0.5px solid var(--ui-plc-line);
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-plc-muted);
  font-variant-numeric: tabular-nums;
}

.ui-plc__foot-inner {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  animation: ui-plc-fade 220ms var(--ui-plc-ease) both;
}

.ui-plc__hint {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-plc__actions {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.ui-plc__btn {
  height: 28px;
  border: 0;
  border-radius: 6px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease, transform 100ms ease;
}

.ui-plc__btn:active:not(:disabled) {
  transform: scale(0.98);
}

.ui-plc__btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.ui-plc__btn:focus-visible {
  outline: 2px solid var(--ui-plc-accent);
  outline-offset: 2px;
}

.ui-plc__btn--secondary {
  padding: 0 12px;
  background: var(--ui-plc-bg);
  color: var(--ui-plc-ink);
  box-shadow: var(--ui-plc-btn-shadow);
}

.ui-plc__btn--secondary:hover:not(:disabled) {
  background: var(--ui-plc-hover);
}

.ui-plc__btn--secondary.ui-plc__btn--with-icon {
  padding: 0 10px 0 8px;
}

.ui-plc__btn--primary {
  padding: 0 8px 0 10px;
  background: var(--ui-plc-primary-bg);
  color: var(--ui-plc-primary-fg);
}

.ui-plc__btn--primary:hover:not(:disabled) {
  opacity: 0.88;
}

.ui-plc__foot-icon {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.ui-plc__badge {
  width: 16px;
  height: 16px;
  display: block;
}

.ui-plc__badge--done {
  color: var(--ui-plc-accent);
}

.ui-plc__badge--failed {
  color: var(--ui-plc-danger-bg);
}

.ui-plc__shimmer {
  font-weight: 500;
  color: var(--ui-plc-ink);
  background: linear-gradient(
    90deg,
    var(--ui-plc-muted) 0%,
    var(--ui-plc-muted) 36%,
    var(--ui-plc-strong) 50%,
    var(--ui-plc-muted) 64%,
    var(--ui-plc-muted) 100%
  );
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-plc-sweep 1.6s linear infinite;
}

.ui-plc__foot[data-phase="failed"] .ui-plc__status-text {
  color: var(--ui-plc-danger);
  font-weight: 500;
}

.ui-plc__foot[data-phase="done"] .ui-plc__status-text {
  color: var(--ui-plc-ink);
  font-weight: 500;
}

.ui-plc__elapsed {
  margin-left: auto;
  padding-right: 6px;
  color: var(--ui-plc-muted);
  white-space: nowrap;
}

.ui-plc__spinner {
  display: block;
}

.ui-plc__spinner line {
  animation: ui-plc-ray 800ms linear infinite;
}

.ui-plc__draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  animation: ui-plc-draw 260ms var(--ui-plc-ease) both;
}

.ui-plc__sr {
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

@keyframes ui-plc-fade {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-plc-enter {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-plc-pop {
  from {
    transform: scale(0.5);
  }
  to {
    transform: none;
  }
}

@keyframes ui-plc-draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes ui-plc-ray {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0.18;
  }
}

@keyframes ui-plc-sweep {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0% 0;
  }
}

@container (max-width: 400px) {
  .ui-plc__hint {
    display: none;
  }
}

@container (max-width: 340px) {
  .ui-plc__head {
    padding: 14px 12px 8px;
  }
  .ui-plc__list {
    padding: 0 4px 6px;
  }
  .ui-plc__step {
    column-gap: 8px;
    padding-right: 8px;
  }
  .ui-plc__add {
    column-gap: 8px;
    margin: -4px 4px 6px;
    padding-right: 8px;
  }
  .ui-plc__foot {
    padding: 0 8px 0 12px;
    gap: 8px;
  }
}

@media (hover: none), (pointer: coarse) {
  .ui-plc[data-status="draft"] .ui-plc__grip,
  .ui-plc[data-status="draft"] .ui-plc__remove {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-plc *,
  .ui-plc *::before,
  .ui-plc *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
  }
  .ui-plc__shimmer {
    background: none;
    -webkit-text-fill-color: currentColor;
  }
  .ui-plc__spinner line {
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
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7" />
      <circle cx="3.25" cy="4.5" r=".6" fill="currentColor" stroke="none" />
      <circle cx="3.25" cy="8" r=".6" fill="currentColor" stroke="none" />
      <circle cx="3.25" cy="11.5" r=".6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.2l2 1.3" />
    </svg>
  );
}

function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" aria-hidden="true">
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
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4.5v7M4.5 8h7" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" aria-hidden="true">
      <path d="M5.5 3.8v8.4L12 8z" />
    </svg>
  );
}

function CheckMarkIcon() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.2 8.4 6.8 11l5-5.6" pathLength={1} className="ui-plc__draw" />
    </svg>
  );
}

function ExclamationIcon() {
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4.2v4.4M8 11.6h.01" />
    </svg>
  );
}

function RaySpinner() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" className="ui-plc__spinner" aria-hidden="true">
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
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.6-3.7" />
      <path d="M13 3v2.6h-2.6" />
    </svg>
  );
}

function FooterDoneBadge() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" className="ui-plc__badge ui-plc__badge--done" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M5.2 8.2 7.1 10l3.7-4" stroke="var(--ui-plc-on-accent)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="ui-plc__draw" />
    </svg>
  );
}

function FooterFailedBadge() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" className="ui-plc__badge ui-plc__badge--failed" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M8 4.8v3.8M8 11.2h.01" stroke="var(--ui-plc-danger)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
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

  // Timing state for auto-measured step and run durations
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

  // Cancel editing & dragging when leaving draft
  useEffect(() => {
    if (status !== "draft") {
      setEditingId(null);
      setDragState(null);
      dragMetaRef.current = null;
    }
  }, [status]);

  // Apply inert on folded-away Add step container when not in draft
  useEffect(() => {
    const node = tailInnerRef.current;
    if (!node) return;
    if (status === "draft") {
      node.removeAttribute("inert");
    } else {
      node.setAttribute("inert", "");
    }
  }, [status]);

  // Focus edit input when editing begins
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  // Track step status transitions for auto-timing and polite announcements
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

  // Live 100ms ticker while actively running (and not stopped at a failure)
  useEffect(() => {
    if (status !== "running" || failedIndex !== -1) return;
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, [status, failedIndex]);

  // FLIP glide animation on reorder (pointer drag, keyboard Alt+arrows, or prop reorder)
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

  // Pointer-based live drag reorder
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

  // Compute total elapsed time for footer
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
      className={className ? `ui-plc ${className}` : "ui-plc"}
      data-status={status}
    >
      <div className="ui-plc__card">
        <div className="ui-plc__head">
          <div className="ui-plc__meta">
            <span className="ui-plc__state">
              <PlanListIcon />
              <span>
                Plan · {steps.length} {steps.length === 1 ? "step" : "steps"}
              </span>
            </span>
            {status === "draft" && estimate && (
              <span className="ui-plc__estimate">
                <ClockIcon />
                <span>{estimate}</span>
              </span>
            )}
          </div>
          {title && (
            <h3 id={headingId} className="ui-plc__title">
              {title}
            </h3>
          )}
        </div>

        <span id={shortcutsId} className="ui-plc__sr">
          Use up and down arrow keys to move between steps, Alt plus arrow keys to reorder, Enter to rename, and Delete to remove.
        </span>

        <ol
          className="ui-plc__list"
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
                className="ui-plc__item"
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
                <div className="ui-plc__item-inner">
                  <div
                    className="ui-plc__step"
                    data-step-status={effectiveStatus}
                    data-dragging={isDragging ? "true" : undefined}
                  >
                    {!isLast && <span className="ui-plc__rail" aria-hidden="true" />}

                    {status === "draft" && (
                      <button
                        type="button"
                        className="ui-plc__grip"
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

                    <span className="ui-plc__marker" aria-hidden="true">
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

                    <div className="ui-plc__body">
                      {isEditing ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          className="ui-plc__edit"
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
                          className="ui-plc__name"
                          onDoubleClick={() => startRename(step)}
                        >
                          {step.title}
                        </span>
                      )}

                      {status !== "draft" && (
                        <span className="ui-plc__sr">
                          {` — ${effectiveStatus}`}
                        </span>
                      )}

                      {(step.detail || step.tool) && (
                        <div className="ui-plc__sub">
                          {step.detail && (
                            <span className="ui-plc__detail">{step.detail}</span>
                          )}
                          {step.tool && (
                            <code className="ui-plc__tool">{step.tool}</code>
                          )}
                        </div>
                      )}

                      {effectiveStatus === "failed" && step.error && (
                        <p className="ui-plc__error">{step.error}</p>
                      )}

                      {effectiveStatus === "failed" && onRetry && (
                        <button
                          type="button"
                          className="ui-plc__retry"
                          onClick={() => onRetry(step.id)}
                        >
                          <RetryIcon />
                          <span>Retry from here</span>
                        </button>
                      )}
                    </div>

                    <div className="ui-plc__aside">
                      {status === "draft" ? (
                        <button
                          type="button"
                          className="ui-plc__remove"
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
                          <span className="ui-plc__dur">{durationText}</span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="ui-plc__tail">
          <div ref={tailInnerRef} className="ui-plc__tail-inner">
            <div className="ui-plc__add">
              <span className="ui-plc__add-icon" aria-hidden="true">
                <PlusIcon />
              </span>
              <input
                ref={addInputRef}
                type="text"
                className="ui-plc__add-input"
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

        <div className="ui-plc__foot" data-phase={footerPhase}>
          {footerPhase === "draft" && (
            <div key="draft" className="ui-plc__foot-inner">
              <span className="ui-plc__hint">
                Drag to reorder · double-click to rename
              </span>
              <div className="ui-plc__actions">
                {onCancel && (
                  <button
                    type="button"
                    className="ui-plc__btn ui-plc__btn--secondary"
                    onClick={onCancel}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  className="ui-plc__btn ui-plc__btn--primary"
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
            <div key="running" className="ui-plc__foot-inner">
              <span className="ui-plc__foot-icon" style={{ color: "var(--ui-plc-accent)" }}>
                <RaySpinner />
              </span>
              <span className="ui-plc__shimmer">
                Running · {currentStepNumber} of {steps.length}
              </span>
              <span className="ui-plc__elapsed">{formatTotalSeconds(totalRunMs)}</span>
            </div>
          )}

          {footerPhase === "failed" && (
            <div key="failed" className="ui-plc__foot-inner">
              <span className="ui-plc__foot-icon">
                <FooterFailedBadge />
              </span>
              <span className="ui-plc__status-text">
                Stopped · step {failedIndex + 1} failed
              </span>
            </div>
          )}

          {footerPhase === "done" && (
            <div key="done" className="ui-plc__foot-inner">
              <span className="ui-plc__foot-icon">
                <FooterDoneBadge />
              </span>
              <span className="ui-plc__status-text">
                Done in {formatTotalSeconds(totalRunMs)}
              </span>
              {onRun && (
                <button
                  type="button"
                  className="ui-plc__btn ui-plc__btn--secondary ui-plc__btn--with-icon"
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
      </div>

      <div className="ui-plc__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AgentPlan;
