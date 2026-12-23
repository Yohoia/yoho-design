/**
 * @component ContextCompaction (Clean)
 * @description An agent's context window filling up and being compacted – a bar of slices as wide as their tokens, folding into one summary row, or by hand with Compact now.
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

export type ContextKind = "system" | "tools" | "user" | "assistant" | "tool" | "file" | "summary";

export interface ContextApp {
  name: string;
  path?: string;
  icon?: React.ReactNode;
  color?: string;
  tile?: string;
}

export interface ContextEntry {
  id: string;
  kind: ContextKind;
  label: string;
  tokens: number;
  replaces?: string[];
  before?: number;
  count?: number;
  apps?: ContextApp[];
  total?: number;
}

export interface ContextCompactionProps {
  /** What sits in the window, in order */
  entries: ContextEntry[];
  /** The window's size in tokens */
  limit: number;
  /** Share of the limit where it compacts on its own – default 0.8 */
  threshold?: number;
  /** Ids of the entries being compacted right now – they shimmer, and the bar says Compacting */
  compacting?: string[];
  /** The name in the bar – default "Context" */
  title?: string;
  /** A small tag beside the title, e.g. the model */
  model?: string;
  /** Shows the last row with the colors and a Compact now button */
  onCompact?: () => void;
  /** Rows the list shows before it scrolls – default 7 */
  rows?: number;
  /** Extra class on the root – set color variables on it */
  className?: string;
}

const STYLE_ID = "ui-cpxc-styles";

const CSS = `
.ui-cpxc {
  --ui-cpxc-card: var(--aui-surface, #ffffff);
  --ui-cpxc-strong: var(--aui-ink, #000000);
  --ui-cpxc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-cpxc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-cpxc-muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --ui-cpxc-faint: rgba(0, 0, 0, 0.27);
  --ui-cpxc-track: rgba(0, 0, 0, 0.04);
  --ui-cpxc-line: rgba(0, 0, 0, 0.06);
  --ui-cpxc-hover: rgba(0, 0, 0, 0.03);
  --ui-cpxc-blue: rgba(0, 96, 226, 0.78);
  --ui-cpxc-amber: #e08a00;
  --ui-cpxc-focus: rgba(0, 96, 226, 0.7);
  --ui-cpxc-sheen: rgba(255, 255, 255, 0.7);
  --ui-cpxc-k-system: rgba(0, 0, 0, 0.3);
  --ui-cpxc-k-tools: var(--aui-amber, #e8b000);
  --ui-cpxc-k-user: var(--aui-pink, #ee3e9e);
  --ui-cpxc-k-agent: var(--aui-blue, #0190fe);
  --ui-cpxc-k-tool: var(--aui-teal, #13b3a0);
  --ui-cpxc-k-file: var(--aui-purple, #a651f0);
  --ui-cpxc-k-summary: var(--aui-green, #5fc88a);
  --ui-cpxc-x-blue: var(--aui-info, #0070d6);
  --ui-cpxc-x-amber: var(--aui-warning, #b25e00);
  --ui-cpxc-x-orange: #d9661a;
  --ui-cpxc-x-red: var(--aui-danger, #c4320a);
  --ui-cpxc-x-green: var(--aui-success, #1e8a4f);
  --ui-cpxc-x-teal: #0f8a7c;
  --ui-cpxc-x-cyan: #0a87b8;
  --ui-cpxc-x-purple: #8a3fd1;
  --ui-cpxc-x-pink: #c42a7e;
  --ui-cpxc-x-gray: rgba(0, 0, 0, 0.5);
  --ui-cpxc-app-edge: rgba(0, 0, 0, 0.1);
  --ui-cpxc-pop: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 8px 20px -8px rgba(0, 0, 0, 0.14), 0 2px 6px -2px rgba(0, 0, 0, 0.06);
  --ui-cpxc-page: #ffffff;
  --ui-cpxc-page-edge: rgba(0, 0, 0, 0.2);
  --ui-cpxc-page-fold: #ececef;
  --ui-cpxc-shadow: 0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.06)), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-cpxc-ease: cubic-bezier(0.32, 0.72, 0.24, 1);
  position: relative;
  box-sizing: border-box;
  display: grid;
  width: 100%;
  min-width: 0;
  padding: 14px 16px 6px;
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--ui-cpxc-card);
  box-shadow: var(--aui-shadow-card, var(--ui-cpxc-shadow));
  container: ui-cpxc / inline-size;
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-cpxc-text);
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
.ui-cpxc *, .ui-cpxc *::before, .ui-cpxc *::after { box-sizing: border-box; }
.ui-cpxc ul { margin: 0; padding: 0; list-style: none; }
.ui-cpxc__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 20px;
  margin-bottom: 12px;
}
.ui-cpxc__title {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 500;
  color: var(--ui-cpxc-strong);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-cpxc__model {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 40%;
  overflow: hidden;
  height: 20px;
  padding: 0 6px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  background: var(--aui-subtle, var(--ui-cpxc-track));
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-cpxc-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-cpxc__state {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.ui-cpxc__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 20px;
  padding: 0 7px 0 5px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  animation: ui-cpxc-fade 240ms ease both;
}
.ui-cpxc__badge[data-tone="busy"] {
  background: color-mix(in srgb, var(--ui-cpxc-blue) 11%, transparent);
  color: color-mix(in srgb, var(--ui-cpxc-blue) 85%, var(--ui-cpxc-strong));
}
.ui-cpxc__badge[data-tone="warn"] {
  padding-left: 7px;
  background: color-mix(in srgb, var(--ui-cpxc-amber) 14%, transparent);
  color: var(--ui-cpxc-amber);
}
.ui-cpxc__pct {
  min-width: 34px;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  color: var(--ui-cpxc-ink);
  text-align: right;
  font-variant-numeric: tabular-nums;
  transition: color 200ms ease;
}
.ui-cpxc__pct[data-over] { color: var(--ui-cpxc-amber); }
.ui-cpxc__mark {
  display: grid;
  flex: none;
  grid-template-columns: repeat(3, 3px);
  grid-auto-rows: 3px;
  gap: 1.5px;
  place-content: center;
  width: 16px;
  height: 16px;
}
.ui-cpxc__mark i {
  border-radius: 0.75px;
  background: var(--ui-cpxc-c, var(--ui-cpxc-blue));
  opacity: 0;
}
.ui-cpxc__mark i[data-on] { opacity: 1; }
.ui-cpxc__mark[data-busy] i[data-on] { animation: ui-cpxc-pixel 1.2s ease-in-out infinite both; }
.ui-cpxc__badge .ui-cpxc__mark { --ui-cpxc-c: var(--ui-cpxc-blue); }
.ui-cpxc__meter { position: relative; padding: 4px 0; }
.ui-cpxc__track {
  display: flex;
  gap: 1px;
  height: 8px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--ui-cpxc-track);
}
.ui-cpxc__slice {
  position: relative;
  flex: none;
  min-width: 0;
  overflow: hidden;
  background: var(--ui-cpxc-c);
  transition: opacity 200ms ease, filter 200ms ease;
  animation: ui-cpxc-grow 700ms var(--ui-cpxc-ease) both;
}
.ui-cpxc__slice[data-on] { filter: saturate(1.15) brightness(0.95); }
.ui-cpxc__slice[data-dim] { opacity: 0.35; }
.ui-cpxc__slice[data-going]::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 20%, var(--ui-cpxc-sheen) 50%, transparent 80%) -150% 0 / 60% 100% no-repeat;
  animation: ui-cpxc-sheen 1.3s ease-in-out infinite;
}
.ui-cpxc__mark-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  margin-left: -0.5px;
  border-left: 1px dashed var(--ui-cpxc-amber);
  opacity: 0.8;
  pointer-events: none;
}
.ui-cpxc__meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  margin: 4px 0 10px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ui-cpxc__meta b { font-weight: 500; color: var(--ui-cpxc-ink); }
.ui-cpxc__meta-end { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ui-cpxc__list {
  position: relative;
  height: calc(var(--ui-cpxc-rows) * 32px);
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 0 -8px !important;
  padding: 0 !important;
  scrollbar-width: thin;
}
.ui-cpxc__empty {
  display: grid;
  place-items: center;
  height: 100%;
  font-size: 13px;
  color: var(--ui-cpxc-muted);
}
.ui-cpxc__row {
  position: relative;
  display: block;
  border-radius: 6px;
  outline: none;
  cursor: default;
  transition: background-color 160ms ease;
  animation: ui-cpxc-in 320ms var(--ui-cpxc-ease) both;
}
.ui-cpxc__row[data-fold],
.ui-cpxc__slice[data-fold] { animation: none; }
.ui-cpxc__row[data-on] { background: var(--ui-cpxc-hover); }
.ui-cpxc__row:focus-visible { outline: 2px solid var(--ui-cpxc-focus); outline-offset: -2px; }
.ui-cpxc__line,
.ui-cpxc__ghost {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 8px;
  min-width: 0;
}
.ui-cpxc__swatch {
  flex: none;
  width: 10px;
  height: 10px;
  margin: 0 3px;
  border-radius: 3px;
  background: var(--ui-cpxc-c);
}
.ui-cpxc__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 16px;
  height: 20px;
  color: var(--ui-cpxc-c);
}
.ui-cpxc__icon[data-person] { --ui-cpxc-c: var(--ui-cpxc-ink); }
.ui-cpxc__icon .ui-cpxc__mark i { background: var(--ui-cpxc-c); }
.ui-cpxc__glyph { display: block; width: 16px; height: 16px; }
.ui-cpxc__doc {
  display: block;
  width: 16px;
  height: 20px;
  overflow: visible;
  filter: drop-shadow(0 0.5px 0.5px rgba(0, 0, 0, 0.1));
}
.ui-cpxc__doc-page {
  fill: var(--ui-cpxc-page);
  stroke: var(--ui-cpxc-page-edge);
  stroke-width: 0.75;
}
.ui-cpxc__doc-fold {
  fill: var(--ui-cpxc-page-fold);
  stroke: var(--ui-cpxc-page-edge);
  stroke-width: 0.75;
  stroke-linejoin: round;
}
.ui-cpxc__doc-ext {
  font-family: inherit;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.ui-cpxc__label {
  flex: 0 1 auto;
  min-width: min(64px, 30%);
  overflow: hidden;
  color: var(--ui-cpxc-ink);
  white-space: nowrap;
  text-overflow: ellipsis;
  transition: color 200ms ease;
}
.ui-cpxc__row[data-kind="system"] .ui-cpxc__label,
.ui-cpxc__row[data-kind="tools"] .ui-cpxc__label { color: var(--ui-cpxc-text); }
.ui-cpxc__row[data-kind="summary"] .ui-cpxc__label { font-weight: 500; }
.ui-cpxc__apps {
  display: inline-flex;
  flex: none;
  align-items: center;
  margin-left: -5px;
}
.ui-cpxc__app {
  display: grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  margin-left: -4px;
  border-radius: 5px;
  background: var(--ui-cpxc-card);
  box-shadow: 0 0 0 1.5px var(--ui-cpxc-card), inset 0 0 0 0.5px var(--ui-cpxc-app-edge);
  color: var(--ui-cpxc-ink);
}
.ui-cpxc__app:first-child { margin-left: 0; }
.ui-cpxc__app svg { width: 11px; height: 11px; }
.ui-cpxc__app-more {
  flex: none;
  height: 18px;
  margin-left: 4px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--ui-cpxc-muted);
  font-variant-numeric: tabular-nums;
}
.ui-cpxc__line { isolation: isolate; }
.ui-cpxc__was {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ui-cpxc__was s { text-decoration-color: var(--ui-cpxc-faint); }
.ui-cpxc__tokens {
  flex: none;
  min-width: 40px;
  margin-left: auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ui-cpxc__row[data-going] .ui-cpxc__label { color: var(--ui-cpxc-muted); }
.ui-cpxc__row[data-going]::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(100deg, transparent 25%, color-mix(in srgb, var(--ui-cpxc-blue) 9%, transparent) 50%, transparent 75%) -150% 0 / 60% 100% no-repeat;
  animation: ui-cpxc-sheen 1.3s ease-in-out infinite;
  pointer-events: none;
}
.ui-cpxc__ghosts { position: relative; z-index: 0; display: block; overflow: hidden; }
.ui-cpxc__row[data-fold] .ui-cpxc__line {
  position: relative;
  z-index: 1;
  border-radius: inherit;
  background: var(--ui-cpxc-card);
}
.ui-cpxc__ghost { position: relative; will-change: transform, opacity; }
.ui-cpxc__ghost .ui-cpxc__label { color: var(--ui-cpxc-muted); }
.ui-cpxc__foot {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  margin-top: 6px;
  padding: 8px 0 4px;
  border-top: 0.5px solid var(--ui-cpxc-line);
}
.ui-cpxc__legend {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
}
.ui-cpxc__key {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.ui-cpxc__key .ui-cpxc__swatch { width: 8px; height: 8px; border-radius: 2px; }
.ui-cpxc__btn {
  flex: none;
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: calc(var(--aui-radius, 7px) - 1px);
  background: var(--ui-cpxc-card);
  box-shadow: var(--ui-cpxc-shadow);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  color: var(--ui-cpxc-strong);
  cursor: pointer;
  transition: background-color 160ms ease, opacity 160ms ease;
}
.ui-cpxc__btn:hover { background: #fafafa; }
.ui-cpxc__btn:disabled { opacity: 0.45; cursor: default; }
.ui-cpxc__btn:focus-visible { outline: 2px solid var(--ui-cpxc-focus); outline-offset: 2px; }
.ui-cpxc__row[data-card] { cursor: pointer; }
.ui-cpxc__card {
  position: absolute;
  top: 0;
  left: 8px;
  z-index: 5;
  display: grid;
  gap: 6px;
  width: min(300px, calc(100% - 16px));
  padding: 10px 12px 11px;
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--aui-overlay, var(--ui-cpxc-card));
  box-shadow: var(--ui-cpxc-pop);
  pointer-events: none;
  animation: ui-cpxc-card 160ms var(--ui-cpxc-ease) both;
}
.ui-cpxc__card-head { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.ui-cpxc__card-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-cpxc-ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-cpxc__card-meta {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
  font-variant-numeric: tabular-nums;
}
.ui-cpxc__card-list,
.ui-cpxc__card-apps {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ui-cpxc__card-apps {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 10px;
}
.ui-cpxc__card-list li,
.ui-cpxc__card-apps li {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 22px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-text);
}
.ui-cpxc__card-apps .ui-cpxc__app {
  margin-left: 0;
  box-shadow: inset 0 0 0 0.5px var(--ui-cpxc-app-edge);
}
.ui-cpxc__card-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-cpxc__card-num {
  flex: none;
  color: var(--ui-cpxc-muted);
  font-variant-numeric: tabular-nums;
}
.ui-cpxc__card-more {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-cpxc-muted);
}
.ui-cpxc__app-icon {
  display: grid;
  place-items: center;
  width: 12px;
  height: 12px;
  color: var(--ui-cpxc-text);
}
.ui-cpxc__app-icon svg { display: block; width: 100%; height: 100%; }
.ui-cpxc__app-letter {
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1;
  color: var(--ui-cpxc-text);
}
.ui-cpxc__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@container ui-cpxc (max-width: 420px) {
  .ui-cpxc__legend { display: none; }
  .ui-cpxc__foot { justify-content: flex-end; }
  .ui-cpxc__was { display: none; }
}
@keyframes ui-cpxc-pixel {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.2; }
}
@keyframes ui-cpxc-sheen {
  from { background-position: -150% 0; }
  to { background-position: 250% 0; }
}
@keyframes ui-cpxc-grow { from { width: 0; } }
@keyframes ui-cpxc-in { from { opacity: 0; transform: translateY(6px); } }
@keyframes ui-cpxc-fade { from { opacity: 0; } }
@keyframes ui-cpxc-card { from { opacity: 0; transform: translateY(-3px) scale(0.98); } }
@media (prefers-reduced-motion: reduce) {
  .ui-cpxc *, .ui-cpxc *::before, .ui-cpxc *::after {
    animation: none !important;
    transition: none !important;
  }
}
:where(.dark, [data-theme="dark"]) .ui-cpxc {
  --ui-cpxc-card: var(--aui-surface, #1c1c1e);
  --ui-cpxc-strong: var(--aui-ink, #ffffff);
  --ui-cpxc-ink: var(--aui-ink, rgba(255, 255, 255, 0.9));
  --ui-cpxc-text: var(--aui-muted, rgba(255, 255, 255, 0.62));
  --ui-cpxc-muted: var(--aui-muted, rgba(255, 255, 255, 0.46));
  --ui-cpxc-faint: rgba(255, 255, 255, 0.3);
  --ui-cpxc-track: rgba(255, 255, 255, 0.06);
  --ui-cpxc-line: rgba(255, 255, 255, 0.08);
  --ui-cpxc-hover: rgba(255, 255, 255, 0.05);
  --ui-cpxc-blue: rgba(77, 141, 255, 0.85);
  --ui-cpxc-amber: #ffb35c;
  --ui-cpxc-focus: rgba(77, 141, 255, 0.8);
  --ui-cpxc-sheen: rgba(255, 255, 255, 0.14);
  --ui-cpxc-k-system: rgba(255, 255, 255, 0.4);
  --ui-cpxc-k-tools: var(--aui-amber, #e6c24d);
  --ui-cpxc-k-user: var(--aui-pink, #f06db5);
  --ui-cpxc-k-agent: var(--aui-blue, #4fb0fe);
  --ui-cpxc-k-tool: var(--aui-teal, #4fc3b4);
  --ui-cpxc-k-file: var(--aui-purple, #b98af0);
  --ui-cpxc-k-summary: var(--aui-green, #7dcf9f);
  --ui-cpxc-x-blue: var(--aui-info, #4fb0fe);
  --ui-cpxc-x-amber: var(--aui-warning, #ffb35c);
  --ui-cpxc-x-orange: #f2a15c;
  --ui-cpxc-x-red: var(--aui-danger, #ff8a7a);
  --ui-cpxc-x-green: var(--aui-success, #7dcf9f);
  --ui-cpxc-x-teal: #4fc3b4;
  --ui-cpxc-x-cyan: #5cc6ee;
  --ui-cpxc-x-purple: #b98af0;
  --ui-cpxc-x-pink: #f06db5;
  --ui-cpxc-x-gray: rgba(255, 255, 255, 0.55);
  --ui-cpxc-app-edge: rgba(255, 255, 255, 0.14);
  --ui-cpxc-pop: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 8px 20px -8px rgba(0, 0, 0, 0.5), 0 2px 6px -2px rgba(0, 0, 0, 0.3);
  --ui-cpxc-page: #3a3a3e;
  --ui-cpxc-page-edge: rgba(255, 255, 255, 0.16);
  --ui-cpxc-page-fold: #4a4a50;
  --ui-cpxc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.08), 0 1px 2px rgba(0, 0, 0, 0.4);
}
:where(.dark, [data-theme="dark"]) .ui-cpxc__btn:hover { background: rgba(255, 255, 255, 0.06); }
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

function formatTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 1000) return String(Math.round(n));
  const k = n / 1000;
  if (k >= 99.95) return `${Math.round(k)}K`;
  const fixed = k.toFixed(1);
  return `${fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed}K`;
}

function kindColorVar(kind: ContextKind): string {
  switch (kind) {
    case "system":
      return "var(--ui-cpxc-k-system)";
    case "tools":
      return "var(--ui-cpxc-k-tools)";
    case "user":
      return "var(--ui-cpxc-k-user)";
    case "assistant":
      return "var(--ui-cpxc-k-agent)";
    case "tool":
      return "var(--ui-cpxc-k-tool)";
    case "file":
      return "var(--ui-cpxc-k-file)";
    case "summary":
      return "var(--ui-cpxc-k-summary)";
  }
}

function kindAriaName(kind: ContextKind): string {
  switch (kind) {
    case "system":
      return "System";
    case "tools":
      return "Tool definitions";
    case "user":
      return "You";
    case "assistant":
      return "Agent";
    case "tool":
      return "Tool";
    case "file":
      return "File";
    case "summary":
      return "Summary";
  }
}

function fileExtStyle(label: string): { ext: string; color: string } {
  const match = label.match(/\.([a-zA-Z0-9]+)$/);
  const ext = (match ? match[1] : "TXT").toUpperCase().slice(0, 4);
  if (ext === "TS" || ext === "TSX") return { ext, color: "var(--ui-cpxc-x-blue)" };
  if (ext === "JS" || ext === "JSX") return { ext, color: "var(--ui-cpxc-x-amber)" };
  if (ext === "JSON" || ext === "YML" || ext === "YAML") return { ext, color: "var(--ui-cpxc-x-orange)" };
  if (ext === "CSS" || ext === "SCSS") return { ext, color: "var(--ui-cpxc-x-purple)" };
  if (ext === "PY") return { ext, color: "var(--ui-cpxc-x-green)" };
  if (ext === "SQL") return { ext, color: "var(--ui-cpxc-x-cyan)" };
  if (ext === "HTML") return { ext, color: "var(--ui-cpxc-x-red)" };
  if (ext === "GO" || ext === "RS") return { ext, color: "var(--ui-cpxc-x-teal)" };
  return { ext, color: "var(--ui-cpxc-x-gray)" };
}

/* ---------- Icons ---------- */
function GearIcon() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12C8.5 10.067 10.067 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12Z" />
      <path d="M21.011 14.0965C21.5329 13.9558 21.7939 13.8854 21.8969 13.7508C22 13.6163 22 13.3998 22 12.9669V11.0332C22 10.6003 22 10.3838 21.8969 10.2493C21.7938 10.1147 21.5329 10.0443 21.011 9.90358C19.0606 9.37759 17.8399 7.33851 18.3433 5.40087C18.4817 4.86799 18.5509 4.60156 18.4848 4.44529C18.4187 4.28902 18.2291 4.18134 17.8497 3.96596L16.125 2.98673C15.7528 2.77539 15.5667 2.66972 15.3997 2.69222C15.2326 2.71472 15.0442 2.90273 14.6672 3.27873C13.208 4.73448 10.7936 4.73442 9.33434 3.27864C8.95743 2.90263 8.76898 2.71463 8.60193 2.69212C8.43489 2.66962 8.24877 2.77529 7.87653 2.98663L6.15184 3.96587C5.77253 4.18123 5.58287 4.28891 5.51678 4.44515C5.45068 4.6014 5.51987 4.86787 5.65825 5.4008C6.16137 7.3385 4.93972 9.37763 2.98902 9.9036C2.46712 10.0443 2.20617 10.1147 2.10308 10.2492C2 10.3838 2 10.6003 2 11.0332V12.9669C2 13.3998 2 13.6163 2.10308 13.7508C2.20615 13.8854 2.46711 13.9558 2.98902 14.0965C4.9394 14.6225 6.16008 16.6616 5.65672 18.5992C5.51829 19.1321 5.44907 19.3985 5.51516 19.5548C5.58126 19.7111 5.77092 19.8188 6.15025 20.0341L7.87495 21.0134C8.24721 21.2247 8.43334 21.3304 8.6004 21.3079C8.76746 21.2854 8.95588 21.0973 9.33271 20.7213C10.7927 19.2644 13.2088 19.2643 14.6689 20.7212C15.0457 21.0973 15.2341 21.2853 15.4012 21.3078C15.5682 21.3303 15.7544 21.2246 16.1266 21.0133L17.8513 20.034C18.2307 19.8187 18.4204 19.711 18.4864 19.5547C18.5525 19.3984 18.4833 19.132 18.3448 18.5991C17.8412 16.6616 19.0609 14.6226 21.011 14.0965Z" />
    </svg>
  );
}

function WrenchIcon() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.3584 13.3567C19.1689 14.546 16.9308 14.4998 13.4992 14.4998C11.2914 14.4998 9.50138 12.7071 9.50024 10.4993C9.50024 7.07001 9.454 4.83065 10.6435 3.64138C11.8329 2.45212 12.3583 2.50027 17.6274 2.50027C18.1366 2.49809 18.3929 3.11389 18.0329 3.47394L15.3199 6.18714C14.6313 6.87582 14.6294 7.99233 15.3181 8.68092C16.0068 9.36952 17.1234 9.36959 17.8122 8.68109L20.5259 5.96855C20.886 5.60859 21.5019 5.86483 21.4997 6.37395C21.4997 11.6422 21.5479 12.1675 20.3584 13.3567Z" />
      <path d="M13.5 14.5L7.32842 20.6716C6.22386 21.7761 4.433 21.7761 3.32843 20.6716C2.22386 19.567 2.22386 17.7761 3.32843 16.6716L9.5 10.5" />
      <path d="M5.50896 18.5H5.5" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.64298 3.14559L6.93816 3.93362C4.31272 5.14719 3 5.75397 3 6.75C3 7.74603 4.31272 8.35281 6.93817 9.56638L8.64298 10.3544C10.2952 11.1181 11.1214 11.5 12 11.5C12.8786 11.5 13.7048 11.1181 15.357 10.3544L17.0618 9.56638C19.6873 8.35281 21 7.74603 21 6.75C21 5.75397 19.6873 5.14719 17.0618 3.93362L15.357 3.14559C13.7048 2.38186 12.8786 2 12 2C11.1214 2 10.2952 2.38186 8.64298 3.14559Z" />
      <path d="M20.788 11.0972C20.9293 11.2959 21 11.5031 21 11.7309C21 12.7127 19.6873 13.3109 17.0618 14.5072L15.357 15.284C13.7048 16.0368 12.8786 16.4133 12 16.4133C11.1214 16.4133 10.2952 16.0368 8.64298 15.284L6.93817 14.5072C4.31272 13.3109 3 12.7127 3 11.7309C3 11.5031 3.07067 11.2959 3.212 11.0972" />
      <path d="M20.3767 16.2661C20.7922 16.5971 21 16.927 21 17.3176C21 18.2995 19.6873 18.8976 17.0618 20.0939L15.357 20.8707C13.7048 21.6236 12.8786 22 12 22C11.1214 22 10.2952 21.6236 8.64298 20.8707L6.93817 20.0939C4.31272 18.8976 3 18.2995 3 17.3176C3 16.927 3.20778 16.5971 3.62334 16.2661" />
    </svg>
  );
}

function SearchGlyph() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 17L21 21" />
      <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
    </svg>
  );
}

function TerminalGlyph() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.5 7.5L8.72654 8.55719C9.24218 9.00163 9.5 9.22386 9.5 9.5C9.5 9.77614 9.24218 9.99836 8.72654 10.4428L7.5 11.5" />
      <path d="M11.5 12.5H15.5" />
      <path d="M12 21C15.7497 21 17.6246 21 18.9389 20.0451C19.3634 19.7367 19.7367 19.3634 20.0451 18.9389C21 17.6246 21 15.7497 21 12C21 8.25027 21 6.3754 20.0451 5.06107C19.7367 4.6366 19.3634 4.26331 18.9389 3.95491C17.6246 3 15.7497 3 12 3C8.25027 3 6.3754 3 5.06107 3.95491C4.6366 4.26331 4.26331 4.6366 3.95491 5.06107C3 6.3754 3 8.25027 3 12C3 15.7497 3 17.6246 3.95491 18.9389C4.26331 19.3634 4.6366 19.7367 5.06107 20.0451C6.3754 21 8.25027 21 12 21Z" />
    </svg>
  );
}

function FlaskGlyph() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2H16" />
      <path d="M16.2187 13.0044L15.9921 13.6151C15.5219 14.65 14.1115 15.7439 11.7609 14.3182C10.2471 13.4001 8.93663 12.6631 7.9997 13.16L7.21891 13.5412" />
      <path d="M14.5323 2V8.56602C14.5323 9.27829 14.5323 9.63442 14.6304 9.97222C14.7285 10.31 14.9197 10.612 15.3021 11.216L17.2861 14.35C19.4275 17.7326 20.4982 19.4238 19.7751 20.7119C19.0519 22 17.0317 22 12.9914 22H11.0086C6.96825 22 4.94807 22 4.22495 20.7119C3.50182 19.4238 4.57251 17.7326 6.71389 14.35L8.69792 11.216C9.08029 10.612 9.27148 10.31 9.36961 9.97222C9.46773 9.63442 9.46773 9.27829 9.46773 8.56602V2" />
      <circle cx={15} cy={19} r={0.75} fill="currentColor" stroke="none" />
      <circle cx={10} cy={17} r={0.75} fill="currentColor" stroke="none" />
    </svg>
  );
}

function EditGlyph() {
  return (
    <svg className="ui-cpxc__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" />
      <path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" />
    </svg>
  );
}

function DocIcon({ label }: { label: string }) {
  const { ext, color } = fileExtStyle(label);
  return (
    <svg className="ui-cpxc__doc" viewBox="0 0 16 20" aria-hidden="true">
      <path
        className="ui-cpxc__doc-page"
        d="M3 1.25h6.6l4.15 4.15V17.5a1.25 1.25 0 0 1-1.25 1.25H3A1.25 1.25 0 0 1 1.75 17.5v-15A1.25 1.25 0 0 1 3 1.25Z"
      />
      <path className="ui-cpxc__doc-fold" d="M9.6 1.25v3.2a.95.95 0 0 0 .95.95h3.2" />
      <text className="ui-cpxc__doc-ext" x={7.75} y={15.6} textAnchor="middle" fontSize={4.4} style={{ fill: color }}>
        {ext}
      </text>
    </svg>
  );
}

const AGENT_DOTS = [0, 1, 0, 1, 0, 1, 1, 0, 1];
const USER_DOTS = [1, 1, 1, 1, 1, 1, 1, 1, 1];

function PixelMark({ pattern, busy }: { pattern: number[]; busy?: boolean }) {
  return (
    <span className="ui-cpxc__mark" data-busy={busy ? "" : undefined} aria-hidden="true">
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

function EntryIcon({ entry }: { entry: ContextEntry }) {
  switch (entry.kind) {
    case "system":
      return (
        <span className="ui-cpxc__icon">
          <GearIcon />
        </span>
      );
    case "tools":
      return (
        <span className="ui-cpxc__icon">
          <WrenchIcon />
        </span>
      );
    case "summary":
      return (
        <span className="ui-cpxc__icon">
          <LayersIcon />
        </span>
      );
    case "user":
      return (
        <span className="ui-cpxc__icon" data-person="">
          <PixelMark pattern={USER_DOTS} />
        </span>
      );
    case "assistant":
      return (
        <span className="ui-cpxc__icon">
          <PixelMark pattern={AGENT_DOTS} />
        </span>
      );
    case "file":
      return (
        <span className="ui-cpxc__icon">
          <DocIcon label={entry.label} />
        </span>
      );
    case "tool": {
      const low = entry.label.toLowerCase();
      const glyph = low.startsWith("search") ? (
        <SearchGlyph />
      ) : low.startsWith("run_test") || low.startsWith("test") ? (
        <FlaskGlyph />
      ) : low.startsWith("edit") || low.startsWith("write") ? (
        <EditGlyph />
      ) : (
        <TerminalGlyph />
      );
      return <span className="ui-cpxc__icon">{glyph}</span>;
    }
  }
}

function AppTile({ app }: { app: ContextApp }) {
  return (
    <span
      className="ui-cpxc__app"
      style={app.tile ? { background: app.tile } : undefined}
      title={app.name}
    >
      {app.icon ? (
        <span className="ui-cpxc__app-icon">{app.icon}</span>
      ) : app.path ? (
        <svg viewBox="0 0 24 24" fill={app.color ?? "currentColor"} aria-hidden="true">
          <path d={app.path} />
        </svg>
      ) : (
        <span className="ui-cpxc__app-letter">{app.name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}

interface FoldState {
  summaryId: string;
  ghosts: ContextEntry[];
  fromTokens: number;
  toTokens: number;
  progress: number;
}

export function ContextCompaction({
  entries,
  limit,
  threshold = 0.8,
  compacting = [],
  title = "Context",
  model,
  onCompact,
  rows = 7,
  className,
}: ContextCompactionProps) {
  ensureStyles();

  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const rowElsRef = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevEntriesRef = useRef<ContextEntry[]>(entries);
  const foldedMapRef = useRef<Map<string, ContextEntry[]>>(new Map());

  const [activeId, setActiveId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string>(() => entries[0]?.id ?? "");
  const [cardTop, setCardTop] = useState<number>(0);
  const [fold, setFold] = useState<FoldState | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const compactingSet = useMemo(() => new Set(compacting), [compacting]);

  // Keep focusedId valid
  useEffect(() => {
    if (entries.length > 0 && !entries.some((e) => e.id === focusedId)) {
      setFocusedId(entries[0].id);
    }
  }, [entries, focusedId]);

  // Detect summary folding (new summary whose `replaces` matches entries on screen before it)
  useEffect(() => {
    const prev = prevEntriesRef.current;
    const prevMap = new Map(prev.map((e) => [e.id, e]));
    let rafId = 0;

    // Detect full reset (fewer entries without replaces)
    const newSummary = entries.find(
      (e) =>
        e.kind === "summary" &&
        !prevMap.has(e.id) &&
        e.replaces &&
        e.replaces.length > 0 &&
        e.replaces.some((id) => prevMap.has(id)),
    );

    if (newSummary && newSummary.replaces) {
      const ghosts = newSummary.replaces
        .map((id) => prevMap.get(id))
        .filter((e): e is ContextEntry => Boolean(e));

      if (ghosts.length > 0) {
        foldedMapRef.current.set(newSummary.id, ghosts);
        const fromTokens =
          newSummary.before ?? ghosts.reduce((acc, g) => acc + Math.max(0, g.tokens), 0);
        const count = newSummary.count ?? ghosts.length;
        setAnnouncement(
          `Compacted ${count} entries from ${formatTokens(fromTokens)} to ${formatTokens(newSummary.tokens)} tokens`,
        );

        if (!prefersReducedMotion()) {
          const duration = 760;
          const startAt = performance.now();
          setFold({
            summaryId: newSummary.id,
            ghosts,
            fromTokens,
            toTokens: newSummary.tokens,
            progress: 0,
          });

          const step = (now: number) => {
            const raw = Math.min(1, (now - startAt) / duration);
            const eased = 1 - Math.pow(1 - raw, 3);
            if (raw < 1) {
              setFold({
                summaryId: newSummary.id,
                ghosts,
                fromTokens,
                toTokens: newSummary.tokens,
                progress: eased,
              });
              rafId = requestAnimationFrame(step);
            } else {
              setFold(null);
            }
          };
          rafId = requestAnimationFrame(step);
        }
      }
    } else if (entries.length < prev.length && !newSummary) {
      // Reset (e.g. demo restart)
      setFold(null);
      setPinnedId(null);
      setActiveId(null);
      foldedMapRef.current.clear();
    }

    // Auto-scroll list to bottom when new entries append (unless inspecting a card)
    if (entries.length > prev.length && !pinnedId && !activeId) {
      requestAnimationFrame(() => {
        const listEl = listRef.current;
        if (listEl) {
          listEl.scrollTop = listEl.scrollHeight;
        }
      });
    }

    prevEntriesRef.current = entries;
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [entries, pinnedId, activeId]);

  const effectiveTokens = useCallback(
    (entry: ContextEntry) => {
      if (fold && fold.summaryId === entry.id) {
        return Math.round(fold.fromTokens + (fold.toTokens - fold.fromTokens) * fold.progress);
      }
      return Math.max(0, entry.tokens);
    },
    [fold],
  );

  const safeLimit = limit > 0 ? limit : 1;
  const totalUsed = useMemo(
    () => entries.reduce((sum, e) => sum + effectiveTokens(e), 0),
    [entries, effectiveTokens],
  );
  const pctRaw = (totalUsed / safeLimit) * 100;
  const pctDisplay = Math.min(100, Math.round(pctRaw));
  const safeThreshold = Math.max(0.1, Math.min(0.99, threshold));
  const thresholdTokens = Math.round(safeLimit * safeThreshold);
  const overThreshold = totalUsed / safeLimit >= safeThreshold;
  const leftTokens = Math.max(0, safeLimit - totalUsed);

  const inspectedId = pinnedId ?? activeId;
  const inspectedEntry = inspectedId ? entries.find((e) => e.id === inspectedId) ?? null : null;

  const hasCard = useCallback((entry: ContextEntry) => {
    if (entry.apps && entry.apps.length > 0) return true;
    if (entry.kind === "summary") {
      return Boolean(
        foldedMapRef.current.get(entry.id)?.length || entry.before || entry.count,
      );
    }
    return false;
  }, []);

  const showCardEntry = inspectedEntry && hasCard(inspectedEntry) ? inspectedEntry : null;

  // Position floating card cleanly relative to section so it isn't clipped by list scroll
  useLayoutEffect(() => {
    if (!showCardEntry) return;
    const sec = sectionRef.current;
    const rowEl = rowElsRef.current.get(showCardEntry.id);
    if (!sec || !rowEl) return;
    const secRect = sec.getBoundingClientRect();
    const rowRect = rowEl.getBoundingClientRect();
    const belowTop = rowRect.bottom - secRect.top + 4;
    setCardTop(Math.max(8, belowTop));
  }, [showCardEntry, entries]);

  // Dismiss pinned card on outside pointerdown or Escape
  useEffect(() => {
    if (!pinnedId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!sectionRef.current?.contains(e.target as Node)) {
        setPinnedId(null);
        setActiveId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinnedId(null);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pinnedId]);

  const handleRowKeyDown = (e: React.KeyboardEvent, idx: number, entry: ContextEntry) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = entries[(idx + 1) % entries.length];
      if (next) {
        setFocusedId(next.id);
        setActiveId(next.id);
        setPinnedId(null);
        rowElsRef.current.get(next.id)?.focus();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = entries[(idx - 1 + entries.length) % entries.length];
      if (prev) {
        setFocusedId(prev.id);
        setActiveId(prev.id);
        setPinnedId(null);
        rowElsRef.current.get(prev.id)?.focus();
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      const first = entries[0];
      if (first) {
        setFocusedId(first.id);
        setActiveId(first.id);
        setPinnedId(null);
        rowElsRef.current.get(first.id)?.focus();
      }
    } else if (e.key === "End") {
      e.preventDefault();
      const last = entries[entries.length - 1];
      if (last) {
        setFocusedId(last.id);
        setActiveId(last.id);
        setPinnedId(null);
        rowElsRef.current.get(last.id)?.focus();
      }
    } else if (e.key === "Enter" || e.key === " ") {
      if (hasCard(entry)) {
        e.preventDefault();
        setPinnedId((p) => (p === entry.id ? null : entry.id));
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setPinnedId(null);
      setActiveId(null);
    }
  };

  const canCompact =
    Boolean(onCompact) &&
    compacting.length === 0 &&
    !fold &&
    entries.some((e) => e.kind !== "system" && e.kind !== "tools" && e.kind !== "summary");

  return (
    <section
      ref={sectionRef}
      className={className ? `ui-cpxc ${className}` : "ui-cpxc"}
      aria-labelledby={titleId}
      style={{ ["--ui-cpxc-rows" as string]: rows }}
    >
      <header className="ui-cpxc__bar">
        <span className="ui-cpxc__title" id={titleId} dir="auto">
          {title}
        </span>
        {model && (
          <span className="ui-cpxc__model" dir="auto">
            {model}
          </span>
        )}
        <span className="ui-cpxc__state">
          {compacting.length > 0 ? (
            <span className="ui-cpxc__badge" data-tone="busy">
              <PixelMark pattern={AGENT_DOTS} busy />
              <span>Compacting {compacting.length}</span>
            </span>
          ) : overThreshold ? (
            <span className="ui-cpxc__badge" data-tone="warn">
              Near the limit
            </span>
          ) : null}
          <span className="ui-cpxc__pct" data-over={overThreshold ? "" : undefined}>
            {pctDisplay}%
          </span>
        </span>
      </header>

      <div
        className="ui-cpxc__meter"
        role="meter"
        aria-label="Context used"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={totalUsed}
        aria-valuetext={`${formatTokens(totalUsed)} of ${formatTokens(limit)} tokens`}
      >
        <div className="ui-cpxc__track">
          {entries.map((entry) => {
            const toks = effectiveTokens(entry);
            const widthPct = Math.min(100, (toks / safeLimit) * 100);
            const isOn = inspectedId === entry.id;
            const isDim = inspectedId !== null && inspectedId !== entry.id;
            const isGoing = compactingSet.has(entry.id);
            const isFolding = fold?.summaryId === entry.id;
            return (
              <span
                key={entry.id}
                className="ui-cpxc__slice"
                data-on={isOn ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                data-going={isGoing ? "" : undefined}
                data-fold={isFolding ? "" : undefined}
                style={{
                  ["--ui-cpxc-c" as string]: kindColorVar(entry.kind),
                  width: `${widthPct}%`,
                }}
              />
            );
          })}
        </div>
        <span
          className="ui-cpxc__mark-line"
          aria-hidden="true"
          style={{ left: `${safeThreshold * 100}%` }}
        />
      </div>

      <div className="ui-cpxc__meta">
        <span>
          <b>{formatTokens(totalUsed)}</b> of {formatTokens(limit)}
        </span>
        <span className="ui-cpxc__meta-end">
          {formatTokens(leftTokens)} left · compacts at {formatTokens(thresholdTokens)}
        </span>
      </div>

      <ul
        ref={listRef}
        className="ui-cpxc__list"
        aria-label="Entries in the context"
        onMouseLeave={() => {
          if (!pinnedId) setActiveId(null);
        }}
      >
        {entries.length === 0 ? (
          <li className="ui-cpxc__empty">Context is empty</li>
        ) : (
          entries.map((entry, idx) => {
            const toks = effectiveTokens(entry);
            const isOn = inspectedId === entry.id;
            const isGoing = compactingSet.has(entry.id);
            const isFolding = fold?.summaryId === entry.id;
            const cardEnabled = hasCard(entry);
            const apps = entry.apps ?? [];
            const visibleApps = apps.slice(0, 3);
            const totalApps = entry.total ?? apps.length;
            const extraApps = Math.max(0, totalApps - visibleApps.length);
            const summaryCount = entry.count ?? foldedMapRef.current.get(entry.id)?.length;
            const ariaDesc =
              entry.kind === "summary" && entry.before
                ? `${kindAriaName(entry.kind)}: ${entry.label}, ${formatTokens(toks)} tokens (was ${formatTokens(entry.before)})`
                : `${kindAriaName(entry.kind)}: ${entry.label}, ${formatTokens(toks)} tokens`;

            return (
              <li
                key={entry.id}
                ref={(el) => {
                  if (el) rowElsRef.current.set(entry.id, el);
                  else rowElsRef.current.delete(entry.id);
                }}
                className="ui-cpxc__row"
                data-kind={entry.kind}
                data-on={isOn ? "" : undefined}
                data-going={isGoing ? "" : undefined}
                data-fold={isFolding ? "" : undefined}
                data-card={cardEnabled ? "" : undefined}
                aria-expanded={cardEnabled ? pinnedId === entry.id : undefined}
                aria-label={ariaDesc}
                tabIndex={focusedId === entry.id ? 0 : -1}
                style={{ ["--ui-cpxc-c" as string]: kindColorVar(entry.kind) }}
                onMouseEnter={() => {
                  if (!pinnedId) setActiveId(entry.id);
                }}
                onFocus={() => {
                  setFocusedId(entry.id);
                  if (!pinnedId) setActiveId(entry.id);
                }}
                onBlur={(e) => {
                  if (!listRef.current?.contains(e.relatedTarget as Node | null) && !pinnedId) {
                    setActiveId(null);
                  }
                }}
                onClick={() => {
                  setFocusedId(entry.id);
                  if (cardEnabled) {
                    setPinnedId((p) => (p === entry.id ? null : entry.id));
                    setActiveId(entry.id);
                  } else {
                    setPinnedId(null);
                  }
                }}
                onKeyDown={(e) => handleRowKeyDown(e, idx, entry)}
              >
                <span className="ui-cpxc__line">
                  <EntryIcon entry={entry} />
                  <span className="ui-cpxc__label" dir="auto" title={entry.label}>
                    {entry.label}
                  </span>

                  {visibleApps.length > 0 && (
                    <span className="ui-cpxc__apps" aria-hidden="true">
                      {visibleApps.map((a, i) => (
                        <AppTile key={`${a.name}-${i}`} app={a} />
                      ))}
                      {extraApps > 0 && <span className="ui-cpxc__app-more">+{extraApps}</span>}
                    </span>
                  )}

                  {entry.kind === "summary" && entry.before && (
                    <span className="ui-cpxc__was">
                      {summaryCount ? `${summaryCount} entries · ` : ""}
                      <s>{formatTokens(entry.before)}</s>
                    </span>
                  )}

                  <span className="ui-cpxc__tokens">{formatTokens(toks)}</span>
                </span>

                {isFolding && fold && (
                  <span
                    className="ui-cpxc__ghosts"
                    style={{
                      height: `${Math.max(0, Math.round((1 - fold.progress) * Math.min(fold.ghosts.length, 5) * 32))}px`,
                    }}
                    aria-hidden="true"
                  >
                    {fold.ghosts.slice(0, 5).map((g, gi) => (
                      <span
                        key={g.id}
                        className="ui-cpxc__ghost"
                        style={{
                          ["--ui-cpxc-c" as string]: kindColorVar(g.kind),
                          transform: `translateY(${-fold.progress * (gi + 1) * 16}px)`,
                          opacity: Math.max(0, 1 - fold.progress * 1.35),
                        }}
                      >
                        <EntryIcon entry={g} />
                        <span className="ui-cpxc__label">{g.label}</span>
                        <span className="ui-cpxc__tokens">{formatTokens(g.tokens)}</span>
                      </span>
                    ))}
                  </span>
                )}
              </li>
            );
          })
        )}
      </ul>

      {showCardEntry && (
        <div className="ui-cpxc__card" style={{ top: cardTop }} role="tooltip">
          {showCardEntry.apps && showCardEntry.apps.length > 0 ? (
            <>
              <div className="ui-cpxc__card-head">
                <span className="ui-cpxc__card-title">{showCardEntry.label}</span>
                <span className="ui-cpxc__card-meta">{formatTokens(showCardEntry.tokens)}</span>
              </div>
              <ul className="ui-cpxc__card-apps">
                {showCardEntry.apps.slice(0, 14).map((a, i) => (
                  <li key={`${a.name}-${i}`}>
                    <AppTile app={a} />
                    <span className="ui-cpxc__card-name">{a.name}</span>
                  </li>
                ))}
              </ul>
              {(showCardEntry.total ?? showCardEntry.apps.length) > 14 && (
                <span className="ui-cpxc__card-more">
                  and {(showCardEntry.total ?? showCardEntry.apps.length) - 14} more
                </span>
              )}
            </>
          ) : (
            (() => {
              const folded = foldedMapRef.current.get(showCardEntry.id) ?? [];
              const count = showCardEntry.count ?? folded.length;
              const before = showCardEntry.before ?? folded.reduce((s, g) => s + g.tokens, 0);
              return (
                <>
                  <div className="ui-cpxc__card-head">
                    <span className="ui-cpxc__card-title">
                      {count > 0 ? `${count} entries in one summary` : showCardEntry.label}
                    </span>
                    {before > 0 && (
                      <span className="ui-cpxc__card-meta">
                        {formatTokens(before)} → {formatTokens(showCardEntry.tokens)}
                      </span>
                    )}
                  </div>
                  {folded.length > 0 && (
                    <>
                      <ul className="ui-cpxc__card-list">
                        {folded.slice(0, 8).map((g) => (
                          <li key={g.id} style={{ ["--ui-cpxc-c" as string]: kindColorVar(g.kind) }}>
                            <span className="ui-cpxc__swatch" />
                            <span className="ui-cpxc__card-name">{g.label}</span>
                            <span className="ui-cpxc__card-num">{formatTokens(g.tokens)}</span>
                          </li>
                        ))}
                      </ul>
                      {folded.length > 8 && (
                        <span className="ui-cpxc__card-more">and {folded.length - 8} more</span>
                      )}
                    </>
                  )}
                </>
              );
            })()
          )}
        </div>
      )}

      {onCompact && (
        <footer className="ui-cpxc__foot">
          <span className="ui-cpxc__legend" aria-hidden="true">
            <span className="ui-cpxc__key" style={{ ["--ui-cpxc-c" as string]: "var(--ui-cpxc-k-user)" }}>
              <span className="ui-cpxc__swatch" />
              You
            </span>
            <span className="ui-cpxc__key" style={{ ["--ui-cpxc-c" as string]: "var(--ui-cpxc-k-agent)" }}>
              <span className="ui-cpxc__swatch" />
              Agent
            </span>
            <span className="ui-cpxc__key" style={{ ["--ui-cpxc-c" as string]: "var(--ui-cpxc-k-tool)" }}>
              <span className="ui-cpxc__swatch" />
              Tools
            </span>
            <span className="ui-cpxc__key" style={{ ["--ui-cpxc-c" as string]: "var(--ui-cpxc-k-file)" }}>
              <span className="ui-cpxc__swatch" />
              Files
            </span>
            <span className="ui-cpxc__key" style={{ ["--ui-cpxc-c" as string]: "var(--ui-cpxc-k-summary)" }}>
              <span className="ui-cpxc__swatch" />
              Summary
            </span>
          </span>
          <button
            type="button"
            className="ui-cpxc__btn"
            disabled={!canCompact}
            onClick={onCompact}
          >
            Compact now
          </button>
        </footer>
      )}

      <div className="ui-cpxc__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </section>
  );
}

export default ContextCompaction;
