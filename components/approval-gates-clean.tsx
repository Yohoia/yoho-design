/**
 * @component ApprovalGates (Clean)
 * @description The approval requests of an agent run as a stack of cards – the one to decide now on top with the diff or arguments, approve, reject or change it, then the next rises.
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type GateKind = "tool" | "file" | "agent" | "message";
export type GateStatus = "open" | "approved" | "edited" | "rejected";
export type GateDecision = "approved" | "edited" | "rejected";

export interface GateDiffLine {
  type: "ctx" | "add" | "del";
  text: string;
}

export interface GateDiffFile {
  file: string;
  lines: GateDiffLine[];
}

export interface ApprovalGate {
  id: string;
  agent: string;
  avatar?: React.ReactNode;
  kind: GateKind;
  action: string;
  reason: string;
  status: GateStatus;
  at?: string;
  input?: string | Record<string, unknown>;
  diff?: GateDiffFile[];
  files?: string[];
  context?: string[];
  holds?: string[];
  note?: string;
}

export interface ApprovalGatesProps {
  /** Every gate of the run, in the order they came up – open ones form the stack, the rest the Decided list */
  gates: ApprovalGate[];
  /** What the run is about – shown muted next to the title */
  task?: string;
  /** The run is still going: with nothing open it reads Running, and new requests slide in behind the stack */
  live?: boolean;
  /** A gate was decided – with edited, value is the changed input, or for a file change what should change */
  onDecide?: (id: string, decision: GateDecision, value?: string) => void;
  /** Heading of the block on top */
  title?: string;
  /** Extra class on the root */
  className?: string;
}

const STYLE_ID = "ui-gatec-styles";

const CSS = `
.ui-gatec {
  --ui-gatec-card: #ffffff;
  --ui-gatec-strong: #000000;
  --ui-gatec-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-gatec-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-gatec-muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --ui-gatec-faint: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --ui-gatec-line: var(--aui-border, rgba(0, 0, 0, 0.06));
  --ui-gatec-fill: var(--aui-subtle, rgba(0, 0, 0, 0.05));
  --ui-gatec-well: rgba(0, 0, 0, 0.025);
  --ui-gatec-rail: #d9d9dc;
  --ui-gatec-wait-bg: #ff9c0029;
  --ui-gatec-wait-fg: var(--aui-warning, #b25e00);
  --ui-gatec-ok-bg: #00a43319;
  --ui-gatec-ok-fg: #007d2ee0;
  --ui-gatec-danger-bg: #f52b0018;
  --ui-gatec-danger-fg: #d72400da;
  --ui-gatec-brand-bg: #008ff519;
  --ui-gatec-brand-fg: #006dcbf2;
  --ui-gatec-add-bg: color-mix(in srgb, var(--aui-green, #5fc88a) 8%, transparent);
  --ui-gatec-add-fg: #145c35;
  --ui-gatec-del-bg: color-mix(in srgb, var(--aui-red, #f04438) 7%, transparent);
  --ui-gatec-del-fg: var(--aui-danger, #c4320a);
  --ui-gatec-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-gatec-solid: var(--aui-primary, rgba(0, 0, 0, 0.88));
  --ui-gatec-on-solid: var(--aui-on-primary, #fcfcfc);
  --ui-gatec-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-gatec-float: 0 0 0 0.5px rgba(0, 0, 0, 0.07), 0 1px 2px rgba(0, 0, 0, 0.05), 0 10px 28px -12px rgba(0, 0, 0, 0.16);
  --ui-gatec-mono: var(--aui-font-mono, ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace);
  --ui-gatec-ease: cubic-bezier(0.32, 0.72, 0.24, 1);
  --ui-gatec-w: 560px;
  --ui-gatec-peek: 11px;
  --ui-gatec-shrink: 0.05;
  position: relative;
  box-sizing: border-box;
  width: 100%;
  container: ui-gatec / inline-size;
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-gatec-text);
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
.ui-gatec *, .ui-gatec *::before, .ui-gatec *::after { box-sizing: border-box; }
:where(.ui-gatec) button {
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.ui-gatec button:focus-visible { outline: 2px solid var(--ui-gatec-focus); outline-offset: 2px; }
.ui-gatec .ui-gatec__edit:focus,
.ui-gatec .ui-gatec__edit:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 1px var(--ui-gatec-focus);
}
.ui-gatec :is(p, dl, dd, ol, ul, pre, h3) { margin: 0; }
.ui-gatec :is(ol, ul) { padding: 0; list-style: none; }
.ui-gatec svg { display: block; flex: none; }
.ui-gatec__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.ui-gatec__summary {
  width: min(100%, var(--ui-gatec-w));
  margin: 0 auto 14px;
  border-radius: calc(var(--aui-radius-lg, 10px) + 2px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: var(--aui-shadow-card, var(--ui-gatec-shadow));
}
.ui-gatec__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 9px 10px 9px 12px;
  border-bottom: 0.5px solid var(--ui-gatec-line);
}
.ui-gatec__mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 16px;
  color: var(--ui-gatec-muted);
}
.ui-gatec__title {
  flex: none;
  font-weight: 500;
  color: var(--ui-gatec-strong);
  white-space: nowrap;
}
.ui-gatec__task {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ui-gatec-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
  height: 20px;
  margin-left: auto;
  padding: 0 7px;
  border-radius: var(--aui-radius-sm, 5px);
  background: var(--ui-gatec-fill);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-gatec-text);
  white-space: nowrap;
}
.ui-gatec__pill[data-state="waiting"] { background: var(--ui-gatec-wait-bg); color: var(--ui-gatec-wait-fg); }
.ui-gatec__pill[data-state="running"] { background: var(--ui-gatec-brand-bg); color: var(--ui-gatec-brand-fg); }
.ui-gatec__pill[data-state="done"] { background: var(--ui-gatec-ok-bg); color: var(--ui-gatec-ok-fg); }
.ui-gatec__pill[data-state="stopped"] { background: var(--ui-gatec-danger-bg); color: var(--ui-gatec-danger-fg); }
.ui-gatec__pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: ui-gatec-pulse 1400ms ease-in-out infinite;
}
.ui-gatec__stats {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 0.6fr) minmax(0, 2fr);
  padding: 9px 0 10px;
}
.ui-gatec__stat {
  display: grid;
  gap: 1px;
  min-width: 0;
  padding: 0 12px;
}
.ui-gatec__stat:first-child { padding-left: 12px; }
.ui-gatec__stat + .ui-gatec__stat { border-left: 0.5px solid var(--ui-gatec-line); }
.ui-gatec__stat dt {
  overflow: hidden;
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ui-gatec-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__stat dd {
  display: flex;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-gatec-ink);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.ui-gatec__run { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ui-gatec__body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; }
.ui-gatec__stack {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 8px;
  width: min(100%, var(--ui-gatec-w));
  margin: 0 auto;
  outline: none;
}
.ui-gatec__pager {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  order: 2;
  margin: -4px -2px -4px 0;
  transition: opacity 200ms ease;
}
.ui-gatec__pager[data-off] { opacity: 0; pointer-events: none; }
.ui-gatec__page {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  color: var(--ui-gatec-muted);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-gatec__page:hover { background: var(--ui-gatec-fill); color: var(--ui-gatec-ink); }
.ui-gatec__page-n {
  min-width: 44px;
  font-size: 12px;
  line-height: 16px;
  text-align: center;
  color: var(--ui-gatec-muted);
  font-variant-numeric: tabular-nums;
}
.ui-gatec__pile {
  position: relative;
  display: grid;
  align-content: start;
  width: 100%;
  min-height: calc(var(--ui-gatec-floor, 0px) + var(--ui-gatec-peek) * 2);
  padding-top: calc(var(--ui-gatec-peek) * 2);
}
.ui-gatec__back {
  position: absolute;
  top: calc(var(--ui-gatec-peek) * 2);
  left: 0;
  right: 0;
  height: var(--ui-gatec-front-h, 240px);
  border-radius: calc(var(--aui-radius-lg, 10px) + 4px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: var(--aui-shadow-card, var(--ui-gatec-shadow));
  transform: translateY(calc(var(--ui-gatec-k) * var(--ui-gatec-peek) * -1))
    scale(calc(1 - var(--ui-gatec-k) * var(--ui-gatec-shrink)));
  transform-origin: top center;
  opacity: calc(1 - var(--ui-gatec-k) * 0.22);
  transition: transform 360ms var(--ui-gatec-ease), opacity 300ms ease;
  z-index: calc(3 - var(--ui-gatec-k));
  cursor: pointer;
}
.ui-gatec__back:hover { opacity: 1; }
.ui-gatec__back[data-fresh] { animation: ui-gatec-behind 420ms var(--ui-gatec-ease) both; }
.ui-gatec__back-text {
  position: absolute;
  top: 0;
  right: 16px;
  left: 16px;
  height: var(--ui-gatec-peek);
  overflow: hidden;
  font-size: 0;
}
.ui-gatec__card {
  position: relative;
  z-index: 4;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 14px 16px 14px;
  border-radius: calc(var(--aui-radius-lg, 10px) + 4px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: var(--ui-gatec-float);
  animation: ui-gatec-rise 380ms var(--ui-gatec-ease) both;
}
.ui-gatec__card:not(.ui-gatec__card--leaving) { min-height: var(--ui-gatec-floor, 0px); }
.ui-gatec__card > .ui-gatec__actions { margin-top: auto; }
.ui-gatec__card[data-fresh] { animation: ui-gatec-in 420ms var(--ui-gatec-ease) both; }
.ui-gatec__card--leaving {
  position: absolute;
  top: calc(var(--ui-gatec-peek) * 2);
  right: 0;
  left: 0;
  z-index: 5;
  pointer-events: none;
  animation: ui-gatec-leave 360ms var(--ui-gatec-ease) both;
}
.ui-gatec__card--leaving[data-decision="rejected"] { animation-name: ui-gatec-leave-no; }
.ui-gatec__card-body { display: contents; }
.ui-gatec__card-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ui-gatec__avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  background: var(--ui-gatec-card);
  box-shadow: var(--ui-gatec-shadow);
  font-size: 9px;
  font-weight: 600;
  line-height: 1;
  color: var(--ui-gatec-text);
}
.ui-gatec__avatar[data-logo] > svg { width: 12px; height: 12px; }
.ui-gatec__card-who {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-gatec-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__card-agent { color: var(--ui-gatec-text); }
.ui-gatec__badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: var(--aui-radius-sm, 5px);
  background: var(--ui-gatec-fill);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-gatec-text);
  white-space: nowrap;
}
.ui-gatec__badge[data-status="open"] { background: var(--ui-gatec-wait-bg); color: var(--ui-gatec-wait-fg); }
.ui-gatec__badge:is([data-status="approved"], [data-status="edited"]) { background: var(--ui-gatec-ok-bg); color: var(--ui-gatec-ok-fg); }
.ui-gatec__badge[data-status="rejected"] { background: var(--ui-gatec-danger-bg); color: var(--ui-gatec-danger-fg); }
.ui-gatec__card-action {
  overflow-wrap: anywhere;
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
  color: var(--ui-gatec-strong);
}
.ui-gatec__card-why {
  margin-top: -6px;
  overflow-wrap: anywhere;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-gatec-text);
}
.ui-gatec__section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  min-width: 0;
}
.ui-gatec__label {
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ui-gatec-muted);
}
.ui-gatec__data,
.ui-gatec__diff {
  max-height: 128px;
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: calc(var(--aui-radius-lg, 10px) - 2px);
  background: var(--ui-gatec-well);
  box-shadow: inset 0 0 0 0.5px var(--ui-gatec-line);
  scrollbar-width: thin;
  outline: none;
  transition: max-height 300ms var(--ui-gatec-ease);
}
.ui-gatec :is(.ui-gatec__data, .ui-gatec__diff)[data-full] { max-height: 260px; }
.ui-gatec__data {
  padding: 8px 10px;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-gatec-ink);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ui-gatec .ui-gatec__context:focus-visible,
.ui-gatec :is(.ui-gatec__data, .ui-gatec__diff):focus-visible {
  outline: 2px solid var(--ui-gatec-focus);
  outline-offset: -2px;
}
.ui-gatec__data[data-mono],
.ui-gatec__edit[data-mono] { font-family: var(--ui-gatec-mono); font-size: 11.5px; }
.ui-gatec__diff { display: grid; gap: 8px; padding: 6px 0; }
.ui-gatec__file { display: grid; gap: 4px; min-width: 0; }
.ui-gatec__file-name {
  min-width: 0;
  overflow: hidden;
  padding: 0 10px;
  font-family: var(--ui-gatec-mono);
  font-size: 11px;
  line-height: 16px;
  color: var(--ui-gatec-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__file pre {
  font-family: var(--ui-gatec-mono);
  font-size: 11.5px;
  line-height: 18px;
  color: var(--ui-gatec-ink);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ui-gatec__dl { display: block; padding: 0 10px 0 22px; text-indent: -14px; }
.ui-gatec__dl > span:first-child { display: inline-block; width: 14px; text-indent: 0; color: var(--ui-gatec-faint); }
.ui-gatec__dl[data-type="add"] { background: var(--ui-gatec-add-bg); color: var(--ui-gatec-add-fg); }
.ui-gatec__dl[data-type="del"] { background: var(--ui-gatec-del-bg); color: var(--ui-gatec-del-fg); }
.ui-gatec__dl:not([data-type="ctx"]) > span:first-child { color: inherit; }
.ui-gatec__edit {
  width: 100%;
  min-height: 72px;
  padding: 8px 10px;
  border: 0;
  border-radius: calc(var(--aui-radius, 7px) + 1px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: inset 0 0 0 0.5px var(--ui-gatec-faint);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-gatec-ink);
  resize: vertical;
  outline: none;
}
.ui-gatec__edit::placeholder { color: var(--ui-gatec-faint); }
.ui-gatec__extra { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; }
.ui-gatec__fold[data-open] > .ui-gatec__fold-in:not(.ui-gatec__row-body) { padding-top: 10px; }
.ui-gatec__more {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 4px;
  height: 22px;
  margin: -2px 0 -4px -6px;
  padding: 0 6px;
  border-radius: var(--aui-radius-sm, 5px);
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-gatec-text);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-gatec__more:hover { background: var(--ui-gatec-fill); color: var(--ui-gatec-ink); }
.ui-gatec__more-chev,
.ui-gatec__row-chev {
  display: grid;
  color: var(--ui-gatec-faint);
  transition: transform 240ms var(--ui-gatec-ease);
}
:is(.ui-gatec__more-chev, .ui-gatec__row-chev)[data-open] { transform: rotate(180deg); }
.ui-gatec__fold {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 0fr;
  transition: grid-template-rows 300ms var(--ui-gatec-ease);
}
.ui-gatec__fold[data-open] { grid-template-rows: 1fr; }
.ui-gatec__fold-in {
  display: grid;
  gap: 10px;
  min-height: 0;
  overflow: hidden;
  opacity: 0;
  transition: opacity 200ms ease;
}
.ui-gatec__fold[data-open] .ui-gatec__fold-in { opacity: 1; }
.ui-gatec__context {
  display: grid;
  gap: 2px;
  max-height: 168px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  outline: none;
  border-radius: 6px;
  counter-reset: ui-gatec-step;
}
.ui-gatec__context > li {
  position: relative;
  min-width: 0;
  padding-left: 20px;
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-gatec-text);
  overflow-wrap: anywhere;
  counter-increment: ui-gatec-step;
}
.ui-gatec__context > li::before {
  content: counter(ui-gatec-step);
  position: absolute;
  left: 0;
  width: 14px;
  font-size: 11px;
  color: var(--ui-gatec-faint);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ui-gatec__files { display: flex; flex-wrap: wrap; gap: 6px; }
.ui-gatec__files > li {
  max-width: 100%;
  overflow: hidden;
  padding: 2px 7px;
  border-radius: var(--aui-radius-sm, 5px);
  background: var(--ui-gatec-fill);
  font-family: var(--ui-gatec-mono);
  font-size: 11.5px;
  line-height: 16px;
  color: var(--ui-gatec-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 4px;
}
.ui-gatec__spacer { flex: 1; }
.ui-gatec__actions > .ui-gatec__btn[data-quiet]:first-child:nth-last-child(2) { margin-left: auto; }
.ui-gatec__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: var(--aui-radius, 7px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: var(--aui-shadow-card, var(--ui-gatec-shadow));
  font-size: 13px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-gatec-ink);
  white-space: nowrap;
  transition: background-color 140ms ease, opacity 140ms ease;
}
.ui-gatec__btn:hover { background: var(--ui-gatec-well); }
.ui-gatec__btn:active:not(:disabled) { transform: scale(0.97); }
.ui-gatec__btn[data-primary] {
  background: var(--ui-gatec-solid);
  box-shadow: none;
  color: var(--ui-gatec-on-solid);
}
.ui-gatec__btn[data-primary]:hover { background: var(--ui-gatec-solid); opacity: 0.88; }
.ui-gatec__btn[data-quiet] {
  padding: 0 8px 0 6px;
  background: none;
  box-shadow: none;
  color: var(--ui-gatec-text);
}
.ui-gatec__btn[data-quiet]:hover { background: var(--ui-gatec-fill); color: var(--ui-gatec-ink); }
.ui-gatec__btn:disabled { opacity: 0.4; cursor: default; }
.ui-gatec__btn > svg { color: var(--ui-gatec-muted); }
.ui-gatec__card--empty {
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 22px 16px;
  background: var(--ui-gatec-well);
  box-shadow: none;
  text-align: center;
}
.ui-gatec__empty-mark {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin-bottom: 4px;
  border-radius: 50%;
  background: var(--ui-gatec-ok-bg);
  color: var(--ui-gatec-ok-fg);
}
.ui-gatec__empty-mark[data-state="stopped"] {
  background: var(--ui-gatec-danger-bg);
  color: var(--ui-gatec-danger-fg);
}
.ui-gatec__empty-mark > svg { width: 12px; height: 12px; }
.ui-gatec__empty-title { font-weight: 500; color: var(--ui-gatec-ink); }
.ui-gatec__empty-sub {
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-gatec-muted);
  overflow-wrap: anywhere;
}
.ui-gatec__after {
  display: flex;
  align-items: center;
  gap: 12px;
  width: min(100%, var(--ui-gatec-w));
  min-height: 36px;
  margin: 0 auto;
  padding: 10px 2px 0;
}
.ui-gatec__holds {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-gatec-wait-fg);
  animation: ui-gatec-fade 300ms ease both;
}
.ui-gatec__holds > span {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__held { color: var(--ui-gatec-muted); }
.ui-gatec__done {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  width: min(100%, var(--ui-gatec-w));
  margin: 6px auto 0;
}
.ui-gatec__rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; }
.ui-gatec__row {
  border-radius: calc(var(--aui-radius-sm, 5px) + 4px);
  background: var(--aui-surface, var(--ui-gatec-card));
  box-shadow: var(--aui-shadow-card, var(--ui-gatec-shadow));
}
.ui-gatec__row[data-fresh] { animation: ui-gatec-land 420ms 120ms var(--ui-gatec-ease) both; }
.ui-gatec__row-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 0 9px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 4px);
  transition: background-color 140ms ease;
}
.ui-gatec__row-head:hover { background: var(--ui-gatec-well); }
.ui-gatec .ui-gatec__row-head:focus-visible { outline: 2px solid var(--ui-gatec-focus); outline-offset: -2px; }
.ui-gatec__row-mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--ui-gatec-fill);
  color: var(--ui-gatec-muted);
}
.ui-gatec__row-mark[data-status="rejected"] {
  background: var(--ui-gatec-danger-bg);
  color: var(--ui-gatec-danger-fg);
}
.ui-gatec__row-action {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  color: var(--ui-gatec-ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__row-who {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 11.5px;
  color: var(--ui-gatec-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-gatec__row-outcome {
  display: inline-flex;
  flex: none;
  align-items: center;
  font-size: 11.5px;
  line-height: 16px;
  color: var(--ui-gatec-text);
  white-space: pre;
}
.ui-gatec__row-tag {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: var(--aui-radius-sm, 5px);
  background: var(--ui-gatec-danger-bg);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-gatec-danger-fg);
}
.ui-gatec__row-at { color: var(--ui-gatec-faint); }
.ui-gatec__row-body { gap: 6px; padding: 0 10px 0 31px; }
.ui-gatec__row[data-open] .ui-gatec__row-body { padding: 0 10px 10px 31px; }
.ui-gatec__row-body :is(.ui-gatec__data, .ui-gatec__diff) { max-height: 88px; }
.ui-gatec__row-body .ui-gatec__card-why { font-size: 12px; margin-top: 0; }
.ui-gatec__note {
  padding: 8px 10px;
  border-radius: calc(var(--aui-radius-lg, 10px) - 2px);
  background: var(--ui-gatec-well);
  font-size: 12px;
  line-height: 18px;
  color: var(--ui-gatec-text);
  overflow-wrap: anywhere;
}
.ui-gatec__note[data-status="rejected"] {
  background: var(--ui-gatec-danger-bg);
  color: var(--ui-gatec-danger-fg);
}
@container ui-gatec (max-width: 560px) {
  .ui-gatec__task { display: none; }
  .ui-gatec__stats { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); row-gap: 8px; }
  .ui-gatec__stat[data-wide] { grid-column: 1 / -1; padding-left: 12px; border-left: 0; }
  .ui-gatec__card { padding: 12px 12px; }
  .ui-gatec__row-who { display: none; }
}
@media (pointer: coarse) {
  .ui-gatec__btn { height: 36px; padding: 0 14px; }
  .ui-gatec__page { width: 32px; height: 32px; }
  .ui-gatec__more { height: 32px; }
}
@keyframes ui-gatec-fade { from { opacity: 0; } }
@keyframes ui-gatec-rise {
  from { opacity: 0.6; transform: translateY(calc(var(--ui-gatec-peek) * -1)) scale(0.96); }
}
@keyframes ui-gatec-in {
  from { opacity: 0; transform: translateY(-14px) scale(0.97); }
}
@keyframes ui-gatec-behind {
  from { opacity: 0; transform: translateY(calc(var(--ui-gatec-k) * var(--ui-gatec-peek) * -1 - 12px)) scale(0.9); }
}
@keyframes ui-gatec-leave {
  to { opacity: 0; transform: translateY(36px) scale(0.96); }
}
@keyframes ui-gatec-leave-no {
  20% { transform: translateX(-4px); }
  40% { transform: translateX(3px); }
  to { opacity: 0; transform: translateY(36px) scale(0.96); }
}
@keyframes ui-gatec-land {
  from { opacity: 0; transform: translateY(-10px) scale(0.98); }
}
@keyframes ui-gatec-pulse { 50% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) {
  .ui-gatec *, .ui-gatec *::before, .ui-gatec *::after {
    animation: none !important;
    transition: none !important;
  }
}
:where(.dark, [data-theme="dark"]) .ui-gatec {
  --ui-gatec-card: #1c1c1f;
  --ui-gatec-strong: #ffffff;
  --ui-gatec-ink: var(--aui-ink, rgba(255, 255, 255, 0.9));
  --ui-gatec-text: var(--aui-muted, rgba(255, 255, 255, 0.62));
  --ui-gatec-muted: var(--aui-muted, rgba(255, 255, 255, 0.45));
  --ui-gatec-faint: var(--aui-placeholder, rgba(255, 255, 255, 0.28));
  --ui-gatec-line: var(--aui-border, rgba(255, 255, 255, 0.08));
  --ui-gatec-fill: var(--aui-subtle, rgba(255, 255, 255, 0.07));
  --ui-gatec-well: rgba(255, 255, 255, 0.035);
  --ui-gatec-rail: #3a3a3f;
  --ui-gatec-wait-bg: #fb6a0025;
  --ui-gatec-wait-fg: var(--aui-warning, #ffb35c);
  --ui-gatec-ok-bg: #00f04a1f;
  --ui-gatec-ok-fg: var(--aui-green, #5fc88a);
  --ui-gatec-danger-bg: #ff35232b;
  --ui-gatec-danger-fg: var(--aui-danger, #ff8a7a);
  --ui-gatec-brand-bg: #0077ff3a;
  --ui-gatec-brand-fg: #70b8ff;
  --ui-gatec-add-bg: color-mix(in srgb, var(--aui-green, #7dcf9f) 10%, transparent);
  --ui-gatec-add-fg: var(--aui-green, #5fc88a);
  --ui-gatec-del-bg: color-mix(in srgb, var(--aui-red, #ff6b5f) 10%, transparent);
  --ui-gatec-del-fg: var(--aui-danger, #ff8a7a);
  --ui-gatec-focus: var(--aui-focus, rgba(77, 141, 255, 0.8));
  --ui-gatec-solid: var(--aui-primary, rgba(255, 255, 255, 0.92));
  --ui-gatec-on-solid: var(--aui-on-primary, #141416);
  --ui-gatec-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
  --ui-gatec-float: 0 0 0 0.5px rgba(255, 255, 255, 0.12), 0 12px 28px -10px rgba(0, 0, 0, 0.6);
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

function kindMeta(kind: GateKind) {
  switch (kind) {
    case "file":
      return {
        label: "File change",
        section: "Changes",
        editCta: "Ask for changes",
        placeholder: "Describe what should change…",
        mono: false,
      };
    case "message":
      return {
        label: "Message",
        section: "Message",
        editCta: "Edit",
        placeholder: "Edit the message…",
        mono: false,
      };
    case "agent":
      return {
        label: "Sub-agent",
        section: "Prompt",
        editCta: "Edit",
        placeholder: "Edit the prompt…",
        mono: false,
      };
    default:
      return {
        label: "Tool call",
        section: "Arguments",
        editCta: "Edit",
        placeholder: "Edit arguments…",
        mono: true,
      };
  }
}

function formatInput(input: ApprovalGate["input"]): string {
  if (input === undefined || input === null) return "";
  if (typeof input === "string") return input;
  try {
    return JSON.stringify(input, null, 2);
  } catch {
    return String(input);
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/* ---------- Icons ---------- */
function StackMarkIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
      <rect x={3.4} y={1.6} width={9.2} height={3} rx={1.2} fill="currentColor" opacity={0.3} />
      <rect x={2.2} y={3.6} width={11.6} height={3.4} rx={1.3} fill="currentColor" opacity={0.55} />
      <rect x={1} y={6.2} width={14} height={8.2} rx={2} fill="currentColor" />
    </svg>
  );
}

function PadlockIcon() {
  return (
    <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.27 18.84C4.49 20.52 5.88 21.82 7.56 21.9C8.98 21.97 10.42 22 12 22C13.58 22 15.02 21.97 16.44 21.9C18.12 21.82 19.51 20.52 19.73 18.84C19.88 17.75 20 16.64 20 15.5C20 14.36 19.88 13.25 19.73 12.16C19.51 10.49 18.12 9.18 16.44 9.1C15.02 9.03 13.58 9 12 9C10.42 9 8.98 9.03 7.56 9.1C5.88 9.18 4.49 10.49 4.27 12.16C4.12 13.25 4 14.36 4 15.5C4 16.64 4.12 17.75 4.27 18.84Z" />
      <path d="M7.5 9V6.5C7.5 4.01 9.51 2 12 2C14.49 2 16.5 4.01 16.5 6.5V9" />
    </svg>
  );
}

function ChevronIcon({ rotate = 0 }: { rotate?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={12}
      height={12}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
      aria-hidden="true"
    >
      <path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.07 3.89C14.82 3.08 15.19 2.67 15.59 2.44C16.54 1.87 17.72 1.85 18.69 2.39C19.09 2.62 19.48 3.01 20.25 3.79C21.01 4.58 21.4 4.97 21.62 5.38C22.14 6.37 22.13 7.57 21.57 8.55C21.34 8.96 20.94 9.34 20.15 10.1L10.75 19.15C9.25 20.6 8.5 21.32 7.57 21.68C6.63 22.05 5.6 22.02 3.55 21.97L3.27 21.96C2.64 21.94 2.33 21.94 2.14 21.73C1.96 21.52 1.99 21.2 2.04 20.57L2.06 20.22C2.2 18.42 2.27 17.53 2.62 16.72C2.97 15.91 3.58 15.26 4.79 13.94L14.07 3.89Z" />
      <path d="M13 4L20 11" />
    </svg>
  );
}

function CheckIcon({ size = 10 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 14.5C5 14.5 6.5 14.5 8.5 18C8.5 18 14.06 8.83 19 7" />
    </svg>
  );
}

function CrossIcon({ size = 10 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6L6 18M6 6L18 18" />
    </svg>
  );
}

export function ApprovalGates({
  gates,
  task,
  live = false,
  onDecide,
  title = "Approvals",
  className,
}: ApprovalGatesProps) {
  ensureStyles();

  const [activeIdx, setActiveIdx] = useState(0);
  const [expandedContext, setExpandedContext] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [leaving, setLeaving] = useState<{ gate: ApprovalGate; decision: GateDecision } | null>(null);
  const [freshOpenIds, setFreshOpenIds] = useState<Set<string>>(() => new Set());
  const [freshDecidedIds, setFreshDecidedIds] = useState<Set<string>>(() => new Set());
  const [decidedOrder, setDecidedOrder] = useState<string[]>(() =>
    gates.filter((g) => g.status !== "open").map((g) => g.id),
  );
  const [frontH, setFrontH] = useState(0);
  const [floorH, setFloorH] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  const frontCardRef = useRef<HTMLElement>(null);
  const approveBtnRef = useRef<HTMLButtonElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const editAreaRef = useRef<HTMLTextAreaElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const prevGatesRef = useRef<Map<string, ApprovalGate>>(new Map(gates.map((g) => [g.id, g])));
  const leavingTimerRef = useRef<number | null>(null);
  const freshTimerRef = useRef<number | null>(null);

  const rejectedGate = useMemo(() => gates.find((g) => g.status === "rejected") ?? null, [gates]);
  const openGates = useMemo(
    () => (rejectedGate ? [] : gates.filter((g) => g.status === "open")),
    [gates, rejectedGate],
  );
  const decidedGates = useMemo(() => {
    const decided = gates.filter((g) => g.status !== "open");
    const orderIdx = new Map(decidedOrder.map((id, i) => [id, i]));
    return [...decided].sort((a, b) => {
      const ia = orderIdx.has(a.id) ? orderIdx.get(a.id)! : 9999;
      const ib = orderIdx.has(b.id) ? orderIdx.get(b.id)! : 9999;
      return ia - ib;
    });
  }, [gates, decidedOrder]);

  const safeIdx = openGates.length > 0 ? Math.min(activeIdx, openGates.length - 1) : 0;
  const currentGate = openGates[safeIdx] ?? null;

  // Detect transitions in `gates` (newly added open gates & newly decided gates)
  useEffect(() => {
    const prevMap = prevGatesRef.current;
    const newlyOpened: string[] = [];
    const newlyDecided: ApprovalGate[] = [];

    // Full reset detection (e.g. demo loop restart)
    const prevDecidedCount = Array.from(prevMap.values()).filter((g) => g.status !== "open").length;
    const currDecidedCount = gates.filter((g) => g.status !== "open").length;
    if (currDecidedCount < prevDecidedCount) {
      setDecidedOrder(gates.filter((g) => g.status !== "open").map((g) => g.id));
      setLeaving(null);
      setFreshOpenIds(new Set());
      setFreshDecidedIds(new Set());
      setActiveIdx(0);
      setEditing(false);
      setExpandedContext(false);
      setFloorH(0);
      prevGatesRef.current = new Map(gates.map((g) => [g.id, g]));
      return;
    }

    for (const g of gates) {
      const prev = prevMap.get(g.id);
      if (!prev && g.status === "open") {
        newlyOpened.push(g.id);
      } else if (prev && prev.status === "open" && g.status !== "open") {
        newlyDecided.push(g);
      }
    }

    if (newlyDecided.length > 0) {
      const last = newlyDecided[newlyDecided.length - 1];
      const prevGate = prevMap.get(last.id) ?? last;
      setLeaving({ gate: prevGate, decision: last.status as GateDecision });
      if (leavingTimerRef.current !== null) window.clearTimeout(leavingTimerRef.current);
      leavingTimerRef.current = window.setTimeout(() => setLeaving(null), 370);

      setDecidedOrder((order) => {
        const ids = newlyDecided.map((g) => g.id);
        return [...ids, ...order.filter((id) => !ids.includes(id))];
      });
      setFreshDecidedIds(new Set(newlyDecided.map((g) => g.id)));
      setEditing(false);
      setExpandedContext(false);

      const remaining = gates.filter((g) => g.status === "open").length;
      const verdict =
        last.status === "rejected"
          ? `Rejected ${last.action}. Run stopped.`
          : last.status === "edited"
            ? `Approved ${last.action} with changes. ${remaining} ${remaining === 1 ? "request" : "requests"} left.`
            : `Approved ${last.action}. ${remaining} ${remaining === 1 ? "request" : "requests"} left.`;
      setAnnouncement(verdict);

      // Move focus to next card's Approve if focus was inside stack
      if (
        typeof document !== "undefined" &&
        stackRef.current?.contains(document.activeElement)
      ) {
        requestAnimationFrame(() => approveBtnRef.current?.focus());
      }
    }

    if (newlyOpened.length > 0) {
      setFreshOpenIds(new Set(newlyOpened));
    }

    if (newlyOpened.length > 0 || newlyDecided.length > 0) {
      if (freshTimerRef.current !== null) window.clearTimeout(freshTimerRef.current);
      freshTimerRef.current = window.setTimeout(() => {
        setFreshOpenIds(new Set());
        setFreshDecidedIds(new Set());
      }, 600);
    }

    prevGatesRef.current = new Map(gates.map((g) => [g.id, g]));
  }, [gates]);

  useEffect(() => {
    return () => {
      if (leavingTimerRef.current !== null) window.clearTimeout(leavingTimerRef.current);
      if (freshTimerRef.current !== null) window.clearTimeout(freshTimerRef.current);
    };
  }, []);

  // Keep stack height floor so Holds and Decided never jump
  useLayoutEffect(() => {
    const el = frontCardRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) {
        setFrontH(h);
        if (!expandedContext && !editing && currentGate) {
          setFloorH((prev) => Math.max(prev, h));
        }
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [currentGate?.id, expandedContext, editing, rejectedGate]);

  useEffect(() => {
    if (editing) {
      requestAnimationFrame(() => editAreaRef.current?.focus());
    }
  }, [editing]);

  const stepCard = useCallback(
    (delta: -1 | 1) => {
      if (openGates.length <= 1) return;
      setEditing(false);
      setExpandedContext(false);
      setActiveIdx((i) => (i + delta + openGates.length) % openGates.length);
      requestAnimationFrame(() => approveBtnRef.current?.focus());
    },
    [openGates.length],
  );

  const openEdit = useCallback((gate: ApprovalGate) => {
    const initial = gate.kind === "file" ? "" : formatInput(gate.input);
    setEditValue(initial);
    setEditing(true);
  }, []);

  const submitEdit = useCallback(
    (gate: ApprovalGate) => {
      const trimmed = editValue.trim();
      if (!trimmed) return;
      onDecide?.(gate.id, "edited", trimmed);
      setEditing(false);
      setEditValue("");
    },
    [editValue, onDecide],
  );

  // Summary state calculations
  const runState: "waiting" | "running" | "done" | "stopped" = rejectedGate
    ? "stopped"
    : openGates.length > 0
      ? "waiting"
      : live
        ? "running"
        : "done";

  const pillText =
    runState === "stopped"
      ? "Stopped"
      : runState === "waiting"
        ? "Waiting on you"
        : runState === "running"
          ? "Running"
          : "Done";

  const heldStepCount = useMemo(() => {
    const set = new Set<string>();
    for (const g of openGates) {
      for (const h of g.holds ?? []) set.add(h);
    }
    return set.size;
  }, [openGates]);

  const runText = useMemo(() => {
    if (rejectedGate) return `Stopped at “${rejectedGate.action}”`;
    if (openGates.length > 0) {
      if (heldStepCount > 0) {
        return `Paused – ${heldStepCount} ${heldStepCount === 1 ? "step waits" : "steps wait"} on ${openGates.length} ${openGates.length === 1 ? "gate" : "gates"}`;
      }
      return `Paused – waiting on ${openGates.length} ${openGates.length === 1 ? "gate" : "gates"}`;
    }
    if (live) return "Running – all gates cleared";
    return `All ${gates.length} ${gates.length === 1 ? "gate" : "gates"} approved`;
  }, [rejectedGate, openGates.length, heldStepCount, live, gates.length]);

  const decidedCount = gates.filter((g) => g.status !== "open").length;

  const renderDiff = (files: GateDiffFile[], full: boolean) => (
    <div className="ui-gatec__diff" data-full={full ? "" : undefined} tabIndex={0}>
      {files.map((f, idx) => (
        <div key={`${f.file}-${idx}`} className="ui-gatec__file">
          <div className="ui-gatec__file-name" title={f.file}>
            {f.file}
          </div>
          <pre>
            {f.lines.map((line, lIdx) => (
              <span key={lIdx} className="ui-gatec__dl" data-type={line.type}>
                <span aria-hidden="true">
                  {line.type === "add" ? "+" : line.type === "del" ? "−" : " "}
                </span>
                {line.type !== "ctx" && (
                  <span className="ui-gatec__sr">
                    {line.type === "add" ? "Added: " : "Removed: "}
                  </span>
                )}
                {line.text}
              </span>
            ))}
          </pre>
        </div>
      ))}
    </div>
  );

  const renderCardInner = (gate: ApprovalGate, isLeavingCard: boolean) => {
    const meta = kindMeta(gate.kind);
    const hasDiff = Boolean(gate.diff && gate.diff.length > 0);
    const inputStr = formatInput(gate.input);
    const hasInput = inputStr.length > 0;
    const hasExtra = Boolean((gate.context && gate.context.length > 0) || (gate.files && gate.files.length > 0));
    const isEditHere = !isLeavingCard && editing;
    const isExpandedHere = !isLeavingCard && expandedContext;

    return (
      <>
        <div className="ui-gatec__card-top">
          <span
            className="ui-gatec__avatar"
            data-logo={gate.avatar ? "" : undefined}
            aria-hidden="true"
          >
            {gate.avatar ?? initialsOf(gate.agent)}
          </span>
          <span className="ui-gatec__card-who">
            <span className="ui-gatec__card-agent">{gate.agent}</span>
            {" · "}
            {meta.label}
            {gate.at ? ` · ${gate.at}` : ""}
          </span>
          <span className="ui-gatec__badge" data-status="open">
            <PadlockIcon />
            <span>Blocking</span>
          </span>
        </div>

        <div className="ui-gatec__card-body">
          <h3 className="ui-gatec__card-action">{gate.action}</h3>
          <p className="ui-gatec__card-why">{gate.reason}</p>

          {(hasDiff || hasInput) && (
            <div className="ui-gatec__section">
              <span className="ui-gatec__label">{meta.section}</span>
              {hasDiff && gate.diff ? (
                renderDiff(gate.diff, isExpandedHere)
              ) : (
                <pre
                  className="ui-gatec__data"
                  data-mono={meta.mono ? "" : undefined}
                  data-full={isExpandedHere ? "" : undefined}
                  tabIndex={0}
                >
                  {inputStr}
                </pre>
              )}
            </div>
          )}

          {isEditHere && (
            <div className="ui-gatec__section">
              <span className="ui-gatec__label">
                {gate.kind === "file" ? "Requested changes" : `Edit ${meta.section.toLowerCase()}`}
              </span>
              <textarea
                ref={editAreaRef}
                className="ui-gatec__edit"
                data-mono={meta.mono ? "" : undefined}
                placeholder={meta.placeholder}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    submitEdit(gate);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setEditing(false);
                    requestAnimationFrame(() => editBtnRef.current?.focus());
                  }
                }}
              />
            </div>
          )}

          {hasExtra && !isEditHere && (
            <div className="ui-gatec__extra">
              <button
                type="button"
                className="ui-gatec__more"
                aria-expanded={isExpandedHere}
                onClick={() => setExpandedContext((v) => !v)}
              >
                <span>{isExpandedHere ? "Less context" : "Full context"}</span>
                <span className="ui-gatec__more-chev" data-open={isExpandedHere ? "" : undefined}>
                  <ChevronIcon />
                </span>
              </button>

              <div className="ui-gatec__fold" data-open={isExpandedHere ? "" : undefined}>
                <div className="ui-gatec__fold-in">
                  {gate.context && gate.context.length > 0 && (
                    <div className="ui-gatec__section">
                      <span className="ui-gatec__label">Before this</span>
                      <ol className="ui-gatec__context" tabIndex={0}>
                        {gate.context.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {gate.files && gate.files.length > 0 && (
                    <div className="ui-gatec__section">
                      <span className="ui-gatec__label">Files</span>
                      <ul className="ui-gatec__files">
                        {gate.files.map((f, i) => (
                          <li key={i} title={f}>
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="ui-gatec__actions">
          {isEditHere ? (
            <>
              <button
                type="button"
                className="ui-gatec__btn"
                data-quiet=""
                onClick={() => {
                  setEditing(false);
                  requestAnimationFrame(() => editBtnRef.current?.focus());
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ui-gatec__btn"
                data-primary=""
                disabled={!editValue.trim()}
                onClick={() => submitEdit(gate)}
              >
                Approve with changes
              </button>
            </>
          ) : (
            <>
              <button
                ref={isLeavingCard ? undefined : editBtnRef}
                type="button"
                className="ui-gatec__btn"
                data-quiet=""
                onClick={() => openEdit(gate)}
              >
                <PencilIcon />
                <span>{meta.editCta}</span>
              </button>
              <span className="ui-gatec__spacer" aria-hidden="true" />
              <button
                type="button"
                className="ui-gatec__btn"
                onClick={() => onDecide?.(gate.id, "rejected")}
              >
                Reject
              </button>
              <button
                ref={isLeavingCard ? undefined : approveBtnRef}
                type="button"
                className="ui-gatec__btn"
                data-primary=""
                onClick={() => onDecide?.(gate.id, "approved")}
              >
                Approve
              </button>
            </>
          )}
        </div>
      </>
    );
  };

  // Back cards peeking behind the top card (max 2)
  const backCards = useMemo(() => {
    if (openGates.length <= 1) return [];
    const list: Array<{ gate: ApprovalGate; k: number; index: number }> = [];
    const count = Math.min(2, openGates.length - 1);
    for (let k = 1; k <= count; k++) {
      const idx = (safeIdx + k) % openGates.length;
      list.push({ gate: openGates[idx], k, index: idx });
    }
    return list;
  }, [openGates, safeIdx]);

  return (
    <div
      className={className ? `ui-gatec ${className}` : "ui-gatec"}
      data-state={runState}
    >
      <div className="ui-gatec__summary">
        <header className="ui-gatec__bar">
          <span className="ui-gatec__mark" aria-hidden="true">
            <StackMarkIcon />
          </span>
          <span className="ui-gatec__title">{title}</span>
          {task && (
            <span className="ui-gatec__task" title={task}>
              {task}
            </span>
          )}
          <span className="ui-gatec__pill" data-state={runState}>
            {(runState === "waiting" || runState === "running") && (
              <span className="ui-gatec__pulse" aria-hidden="true" />
            )}
            <span>{pillText}</span>
          </span>
        </header>

        <dl className="ui-gatec__stats">
          <div className="ui-gatec__stat">
            <dt>Waiting on you</dt>
            <dd>{openGates.length}</dd>
          </div>
          <div className="ui-gatec__stat">
            <dt>Decided</dt>
            <dd>
              {decidedCount}/{gates.length}
            </dd>
          </div>
          <div className="ui-gatec__stat" data-wide="">
            <dt>Run</dt>
            <dd>
              <span className="ui-gatec__run" title={runText}>
                {runText}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="ui-gatec__body">
        <div
          ref={stackRef}
          className="ui-gatec__stack"
          role="group"
          aria-roledescription="stack"
          aria-label={
            currentGate
              ? `${openGates.length} open ${openGates.length === 1 ? "request" : "requests"}, showing ${safeIdx + 1} of ${openGates.length}: ${currentGate.action}`
              : runState === "stopped"
                ? "The run stopped"
                : "No open requests"
          }
          data-count={openGates.length}
          style={{
            ["--ui-gatec-floor" as string]: floorH > 0 ? `${floorH}px` : undefined,
            ["--ui-gatec-front-h" as string]: frontH > 0 ? `${frontH}px` : undefined,
          }}
          onKeyDown={(e) => {
            if (editing) return;
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === "TEXTAREA" || tag === "INPUT") return;
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              stepCard(-1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              stepCard(1);
            }
          }}
        >
          <div className="ui-gatec__pile">
            {backCards.map(({ gate, k, index }) => (
              <div
                key={gate.id}
                className="ui-gatec__back"
                data-fresh={freshOpenIds.has(gate.id) ? "" : undefined}
                style={{ ["--ui-gatec-k" as string]: k }}
                aria-hidden="true"
                onClick={() => {
                  setEditing(false);
                  setExpandedContext(false);
                  setActiveIdx(index);
                }}
              >
                <span className="ui-gatec__back-text">{gate.action}</span>
              </div>
            ))}

            {leaving && (
              <section
                key={`leaving-${leaving.gate.id}`}
                className="ui-gatec__card ui-gatec__card--leaving"
                data-decision={leaving.decision}
                aria-hidden="true"
              >
                {renderCardInner(leaving.gate, true)}
              </section>
            )}

            {currentGate ? (
              <section
                key={currentGate.id}
                ref={frontCardRef}
                className="ui-gatec__card"
                data-fresh={freshOpenIds.has(currentGate.id) ? "" : undefined}
              >
                {renderCardInner(currentGate, false)}
              </section>
            ) : (
              <section
                ref={frontCardRef}
                className="ui-gatec__card ui-gatec__card--empty"
              >
                <span className="ui-gatec__empty-mark" data-state={runState} aria-hidden="true">
                  {runState === "stopped" ? <CrossIcon size={12} /> : <CheckIcon size={12} />}
                </span>
                <p className="ui-gatec__empty-title">
                  {runState === "stopped"
                    ? "The run stopped"
                    : live
                      ? "All caught up"
                      : "All approvals decided"}
                </p>
                <p className="ui-gatec__empty-sub">
                  {rejectedGate
                    ? `“${rejectedGate.action}” was rejected – nothing after it runs`
                    : live
                      ? "The run is continuing – new requests will appear here"
                      : "Every gate in this run has been cleared"}
                </p>
              </section>
            )}
          </div>
        </div>

        <div className="ui-gatec__after">
          <div className="ui-gatec__pager" data-off={openGates.length <= 1 ? "" : undefined}>
            <button
              type="button"
              className="ui-gatec__page"
              aria-label="Previous request"
              tabIndex={openGates.length > 1 ? 0 : -1}
              onClick={() => stepCard(-1)}
            >
              <ChevronIcon rotate={90} />
            </button>
            <span className="ui-gatec__page-n">
              {openGates.length > 0 ? `${safeIdx + 1} of ${openGates.length}` : "0 of 0"}
            </span>
            <button
              type="button"
              className="ui-gatec__page"
              aria-label="Next request"
              tabIndex={openGates.length > 1 ? 0 : -1}
              onClick={() => stepCard(1)}
            >
              <ChevronIcon rotate={-90} />
            </button>
          </div>

          {currentGate && currentGate.holds && currentGate.holds.length > 0 && (
            <p className="ui-gatec__holds" key={currentGate.id}>
              <PadlockIcon />
              <span>
                Holds {currentGate.holds.length}{" "}
                {currentGate.holds.length === 1 ? "step" : "steps"}:{" "}
                <span className="ui-gatec__held">{currentGate.holds.join(", ")}</span>
              </span>
            </p>
          )}
        </div>

        {decidedGates.length > 0 && (
          <div className="ui-gatec__done">
            <span className="ui-gatec__label">Decided</span>
            <ol className="ui-gatec__rows">
              {decidedGates.map((gate) => {
                const isOpen = Boolean(openRows[gate.id]);
                const meta = kindMeta(gate.kind);
                const inputStr = formatInput(gate.input);
                return (
                  <li
                    key={gate.id}
                    className="ui-gatec__row"
                    data-open={isOpen ? "" : undefined}
                    data-fresh={freshDecidedIds.has(gate.id) ? "" : undefined}
                  >
                    <button
                      type="button"
                      className="ui-gatec__row-head"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenRows((prev) => ({ ...prev, [gate.id]: !prev[gate.id] }))
                      }
                    >
                      <span
                        className="ui-gatec__row-mark"
                        data-status={gate.status}
                        aria-hidden="true"
                      >
                        {gate.status === "rejected" ? <CrossIcon /> : <CheckIcon />}
                      </span>
                      <span className="ui-gatec__row-action" title={gate.action}>
                        {gate.action}
                      </span>
                      <span className="ui-gatec__row-who">{gate.agent}</span>
                      <span className="ui-gatec__row-outcome">
                        {gate.status === "rejected" ? (
                          <span className="ui-gatec__row-tag">Stopped the run</span>
                        ) : gate.status === "edited" ? (
                          "Approved with changes"
                        ) : (
                          "Approved"
                        )}
                        {gate.at && <span className="ui-gatec__row-at"> · {gate.at}</span>}
                      </span>
                      <span
                        className="ui-gatec__row-chev"
                        data-open={isOpen ? "" : undefined}
                        aria-hidden="true"
                      >
                        <ChevronIcon />
                      </span>
                    </button>

                    <div className="ui-gatec__fold" data-open={isOpen ? "" : undefined}>
                      <div className="ui-gatec__fold-in ui-gatec__row-body">
                        {gate.note && (
                          <p className="ui-gatec__note" data-status={gate.status}>
                            {gate.note}
                          </p>
                        )}
                        {gate.reason && (
                          <div className="ui-gatec__section">
                            <span className="ui-gatec__label">Why</span>
                            <p className="ui-gatec__card-why">{gate.reason}</p>
                          </div>
                        )}
                        {gate.diff && gate.diff.length > 0 ? (
                          <div className="ui-gatec__section">
                            <span className="ui-gatec__label">{meta.section}</span>
                            {renderDiff(gate.diff, false)}
                          </div>
                        ) : inputStr ? (
                          <div className="ui-gatec__section">
                            <span className="ui-gatec__label">{meta.section}</span>
                            <pre
                              className="ui-gatec__data"
                              data-mono={meta.mono ? "" : undefined}
                              tabIndex={0}
                            >
                              {inputStr}
                            </pre>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      <div className="ui-gatec__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default ApprovalGates;
