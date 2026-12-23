"use client";

import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type DiffSegment =
  | { type: "equal"; text: string }
  | { type: "change"; remove: string; insert: string };

export interface InlineDiffHandle {
  highlight: (index: number | null) => void;
  accept: (index: number) => void;
  reject: (index: number) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  undo: () => void;
  reset: () => void;
}

export interface InlineDiffProps {
  /** The text as it is now */
  original?: string;
  /** The text the AI suggests – diffed word by word against original */
  suggested?: string;
  /** Pre-computed segments (`{ type: "equal", text }` or `{ type: "change", remove, insert }`) instead of original and suggested */
  changes?: DiffSegment[];
  /** Called on every decision and undo with the text so far – pending changes keep the original words */
  onChange?: (text: string) => void;
  /** Called when the last pending change is decided, with the final text */
  onDone?: (text: string) => void;
  /** Small line at the top of the card, e.g. `"Suggested by AI · Make it shorter"` */
  label?: string;
  /** Imperative handle: `highlight(index | null), accept(index), reject(index), acceptAll(), rejectAll(), undo(), reset()` */
  ref?: React.Ref<InlineDiffHandle>;
  /** Extra class on the root */
  className?: string;
}

type Decision = "pending" | "accepted" | "rejected";

/** Word-level diff helper that groups adjacent removals and insertions into single reviewable changes. */
export function diffWords(original: string, suggested: string): DiffSegment[] {
  if (original === suggested) {
    return original ? [{ type: "equal", text: original }] : [];
  }

  const tokA = original.match(/\s+|\w+|[^\w\s]/g) ?? [];
  const tokB = suggested.match(/\s+|\w+|[^\w\s]/g) ?? [];
  const n = tokA.length;
  const m = tokB.length;

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (tokA[i] === tokB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;

  const pushEqual = (text: string) => {
    const last = raw[raw.length - 1];
    if (last && last.type === "equal") last.text += text;
    else raw.push({ type: "equal", text });
  };

  const pushChange = (remove: string, insert: string) => {
    const last = raw[raw.length - 1];
    if (last && last.type === "change") {
      last.remove += remove;
      last.insert += insert;
    } else {
      raw.push({ type: "change", remove, insert });
    }
  };

  while (i < n && j < m) {
    if (tokA[i] === tokB[j]) {
      pushEqual(tokA[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushChange(tokA[i], "");
      i++;
    } else {
      pushChange("", tokB[j]);
      j++;
    }
  }
  while (i < n) {
    pushChange(tokA[i], "");
    i++;
  }
  while (j < m) {
    pushChange("", tokB[j]);
    j++;
  }

  const merged: DiffSegment[] = [];
  for (let k = 0; k < raw.length; k++) {
    const seg = raw[k];
    if (
      seg.type === "equal" &&
      /^\s+$/.test(seg.text) &&
      merged.length > 0 &&
      merged[merged.length - 1].type === "change" &&
      k + 1 < raw.length &&
      raw[k + 1].type === "change"
    ) {
      const prev = merged[merged.length - 1] as { type: "change"; remove: string; insert: string };
      const next = raw[k + 1] as { type: "change"; remove: string; insert: string };
      prev.remove += seg.text + next.remove;
      prev.insert += seg.text + next.insert;
      k++;
      continue;
    }
    merged.push(seg);
  }

  const cleaned: DiffSegment[] = [];
  const appendEqual = (text: string) => {
    if (!text) return;
    const last = cleaned[cleaned.length - 1];
    if (last && last.type === "equal") last.text += text;
    else cleaned.push({ type: "equal", text });
  };

  for (const seg of merged) {
    if (seg.type === "equal") {
      appendEqual(seg.text);
      continue;
    }
    let { remove, insert } = seg;
    if (remove && insert) {
      const leadR = remove.match(/^\s+/)?.[0] ?? "";
      const leadI = insert.match(/^\s+/)?.[0] ?? "";
      if (leadR && leadR === leadI) {
        appendEqual(leadR);
        remove = remove.slice(leadR.length);
        insert = insert.slice(leadI.length);
      }
      const trailR = remove.match(/\s+$/)?.[0] ?? "";
      const trailI = insert.match(/\s+$/)?.[0] ?? "";
      let sharedTrail = "";
      if (trailR && trailR === trailI) {
        sharedTrail = trailR;
        remove = remove.slice(0, -trailR.length);
        insert = insert.slice(0, -trailI.length);
      }
      if (remove || insert) {
        cleaned.push({ type: "change", remove, insert });
      }
      appendEqual(sharedTrail);
    } else if (remove || insert) {
      cleaned.push({ type: "change", remove, insert });
    }
  }

  return cleaned;
}

const STYLE_ID = "ui-df-styles";

const CSS = `
.ui-df {
  --ui-df-ink: #171717;
  --ui-df-text: #525252;
  --ui-df-muted: #8a8a8a;
  --ui-df-tray: #f0f0f0;
  --ui-df-line: #ececec;
  --ui-df-bg: #ffffff;
  --ui-df-soft: #f5f5f5;
  --ui-df-add: color-mix(in srgb, #1e8a4f 11%, transparent);
  --ui-df-add-strong: color-mix(in srgb, #1e8a4f 18%, transparent);
  --ui-df-add-ink: #1e8a4f;
  --ui-df-del: color-mix(in srgb, #f04438 9%, transparent);
  --ui-df-del-strong: color-mix(in srgb, #f04438 16%, transparent);
  --ui-df-del-ink: #c4320a;
  --ui-df-strike: color-mix(in srgb, #c4320a 65%, transparent);
  --ui-df-pop: #171717;
  --ui-df-pop-ink: #ffffff;
  --ui-df-pop-hover: rgba(255, 255, 255, 0.1);
  --ui-df-pop-sep: rgba(255, 255, 255, 0.14);
  --ui-df-pop-kbd: rgba(255, 255, 255, 0.16);
  --ui-df-focus: #171717;
  --ui-df-ease: cubic-bezier(0.22, 1, 0.36, 1);

  width: 100%;
  padding: 4px;
  border-radius: 20px;
  background: var(--ui-df-tray);
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.65;
  letter-spacing: -0.006em;
  color: var(--ui-df-text);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-df *,
.ui-df *::before,
.ui-df *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-df {
  --ui-df-ink: #ededed;
  --ui-df-text: #b4b4b8;
  --ui-df-muted: #8b8b92;
  --ui-df-tray: #111113;
  --ui-df-line: #2a2a2e;
  --ui-df-bg: #19191b;
  --ui-df-soft: #232326;
  --ui-df-add: color-mix(in srgb, #7dcf9f 14%, transparent);
  --ui-df-add-strong: color-mix(in srgb, #7dcf9f 22%, transparent);
  --ui-df-add-ink: #7dcf9f;
  --ui-df-del: color-mix(in srgb, #ff6b5f 14%, transparent);
  --ui-df-del-strong: color-mix(in srgb, #ff6b5f 22%, transparent);
  --ui-df-del-ink: #ff8a7a;
  --ui-df-strike: color-mix(in srgb, #ff8a7a 70%, transparent);
  --ui-df-pop: #f4f4f5;
  --ui-df-pop-ink: #171717;
  --ui-df-pop-hover: rgba(0, 0, 0, 0.08);
  --ui-df-pop-sep: rgba(0, 0, 0, 0.12);
  --ui-df-pop-kbd: rgba(0, 0, 0, 0.1);
  --ui-df-focus: #ededed;
}

.ui-df__label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px 4px;
  font-size: 12.5px;
  line-height: 1.3;
  letter-spacing: -0.003em;
  color: var(--ui-df-muted);
}

.ui-df__label svg {
  width: 13px;
  height: 13px;
  flex: none;
  fill: currentColor;
}

.ui-df__card {
  position: relative;
  container: ui-df-card / inline-size;
  border-radius: 16px;
  background: var(--ui-df-bg);
  box-shadow: 0 0 0 1px var(--ui-df-line), 0 1px 2px rgba(0, 0, 0, 0.04);
}

.ui-df__head {
  display: grid;
  padding: 10px 10px 10px 16px;
  border-bottom: 1px solid var(--ui-df-line);
}

.ui-df__layer {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 30px;
  opacity: 0;
  visibility: hidden;
  transform: translateY(4px);
  filter: blur(2px);
  pointer-events: none;
  transition:
    opacity 260ms ease,
    transform 420ms var(--ui-df-ease),
    filter 260ms ease,
    visibility 0s 420ms;
}

.ui-df__layer[data-show="true"] {
  opacity: 1;
  visibility: visible;
  transform: none;
  filter: none;
  pointer-events: auto;
  transition:
    opacity 320ms ease 80ms,
    transform 460ms var(--ui-df-ease) 80ms,
    filter 320ms ease 80ms,
    visibility 0s;
}

.ui-df__count {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  line-height: 18px;
  color: var(--ui-df-muted);
}

.ui-df__num {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--ui-df-add);
  color: var(--ui-df-add-ink);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-df__right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.ui-df__nav {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.ui-df__icon {
  width: 28px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-df-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-df__icon:hover:not(:disabled) {
  background: var(--ui-df-soft);
  color: var(--ui-df-ink);
}

.ui-df__icon:disabled {
  opacity: 0.35;
  cursor: default;
}

.ui-df__icon:focus-visible {
  outline: 2px solid var(--ui-df-focus);
  outline-offset: 1px;
}

.ui-df__actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ui-df__btn {
  height: 30px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: var(--ui-df-bg);
  box-shadow: inset 0 0 0 1px var(--ui-df-line);
  color: var(--ui-df-ink);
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

.ui-df__btn:hover {
  background: var(--ui-df-soft);
}

.ui-df__btn:active {
  transform: scale(0.98);
}

.ui-df__btn--primary {
  background: var(--ui-df-ink);
  color: var(--ui-df-bg);
  box-shadow: none;
}

.ui-df__btn--primary:hover {
  background: var(--ui-df-ink);
  opacity: 0.9;
}

.ui-df__btn:focus-visible {
  outline: 2px solid var(--ui-df-focus);
  outline-offset: 2px;
}

.ui-df__done-msg {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  color: var(--ui-df-ink);
}

.ui-df__ok {
  width: 16px;
  height: 16px;
  color: var(--ui-df-add-ink);
  flex: none;
}

.ui-df__ok path {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.ui-df[data-done="true"] .ui-df__ok path {
  animation: ui-df-draw 420ms var(--ui-df-ease) 220ms forwards;
}

.ui-df__body {
  padding: 16px 18px 18px;
}

.ui-df__text {
  margin: 0;
  font-size: 15px;
  line-height: 1.65;
  color: var(--ui-df-text);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ui-df__chg {
  border-radius: 5px;
  outline: none;
}

.ui-df__chg[data-state="pending"] {
  cursor: pointer;
}

.ui-df__chg[data-state="pending"]:focus-visible {
  box-shadow: 0 0 0 2px var(--ui-df-focus);
}

.ui-df__del,
.ui-df__ins {
  text-decoration: none;
  border-radius: 5px;
  padding: 1px 4px;
  font-size: 1em;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  transition:
    background-color 360ms ease,
    color 360ms ease,
    text-decoration-color 300ms ease,
    font-size 460ms var(--ui-df-ease),
    padding 460ms var(--ui-df-ease),
    margin 460ms var(--ui-df-ease),
    opacity 300ms ease;
}

.ui-df__del {
  background: var(--ui-df-del);
  color: var(--ui-df-del-ink);
  text-decoration: line-through;
  text-decoration-color: var(--ui-df-strike);
  text-decoration-thickness: 1.2px;
}

.ui-df__ins {
  background: var(--ui-df-add);
  color: var(--ui-df-add-ink);
}

.ui-df__del + .ui-df__ins {
  margin-left: 4px;
}

.ui-df__chg[data-state="pending"]:hover .ui-df__del,
.ui-df__chg[data-state="pending"][data-active="true"] .ui-df__del {
  background: var(--ui-df-del-strong);
}

.ui-df__chg[data-state="pending"]:hover .ui-df__ins,
.ui-df__chg[data-state="pending"][data-active="true"] .ui-df__ins {
  background: var(--ui-df-add-strong);
}

.ui-df__chg[data-state="accepted"] .ui-df__del {
  font-size: 0;
  padding: 0;
  margin: 0;
  opacity: 0;
  background: transparent;
  text-decoration-color: transparent;
}

.ui-df__chg[data-state="accepted"] .ui-df__ins {
  background: transparent;
  color: var(--ui-df-ink);
  padding: 0;
  margin: 0;
}

.ui-df__chg[data-state="rejected"] .ui-df__ins {
  font-size: 0;
  padding: 0;
  margin: 0;
  opacity: 0;
  background: transparent;
}

.ui-df__chg[data-state="rejected"] .ui-df__del {
  background: transparent;
  color: var(--ui-df-text);
  text-decoration-color: transparent;
  padding: 0;
  margin: 0;
}

.ui-df__pop {
  position: absolute;
  z-index: 15;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--ui-df-pop);
  color: var(--ui-df-pop-ink);
  box-shadow: 0 10px 24px -6px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.12);
  opacity: 0;
  visibility: hidden;
  transform: translateY(4px) scale(0.96);
  transform-origin: 50% 100%;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    transform 240ms var(--ui-df-ease),
    left 320ms var(--ui-df-ease),
    top 320ms var(--ui-df-ease),
    visibility 0s 240ms;
}

.ui-df__pop[data-below="true"] {
  transform-origin: 50% 0;
}

.ui-df__pop[data-below="true"]:not([data-open="true"]) {
  transform: translateY(-4px) scale(0.96);
}

.ui-df__pop[data-snap="true"] {
  transition-property: opacity, transform, visibility;
}

.ui-df__pop[data-open="true"] {
  opacity: 1;
  visibility: visible;
  transform: none;
  pointer-events: auto;
  transition:
    opacity 160ms ease,
    transform 280ms var(--ui-df-ease),
    left 320ms var(--ui-df-ease),
    top 320ms var(--ui-df-ease),
    visibility 0s;
}

.ui-df__sep {
  width: 1px;
  height: 16px;
  background: var(--ui-df-pop-sep);
  flex: none;
}

.ui-df__pbtn {
  height: 28px;
  padding: 0 7px 0 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.ui-df__pbtn:hover {
  background: var(--ui-df-pop-hover);
}

.ui-df__pbtn:focus-visible {
  outline: 2px solid var(--ui-df-pop-ink);
  outline-offset: -2px;
}

.ui-df__pbtn kbd {
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--ui-df-pop-kbd);
  color: inherit;
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ui-df__sr {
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

@keyframes ui-df-draw {
  to {
    stroke-dashoffset: 0;
  }
}

@container ui-df-card (max-width: 400px) {
  .ui-df__word {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }
}

@container ui-df-card (max-width: 360px) {
  .ui-df__nav {
    display: none;
  }
  .ui-df__head {
    padding-left: 12px;
  }
  .ui-df__body {
    padding: 14px 14px 16px;
  }
}

@media (pointer: coarse) {
  .ui-df__pbtn {
    height: 36px;
    padding: 0 12px;
  }
  .ui-df__pbtn kbd {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-df *,
  .ui-df *::before,
  .ui-df *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
  }
  .ui-df[data-done="true"] .ui-df__ok path {
    stroke-dashoffset: 0;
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

function composeResult(segments: DiffSegment[], decisions: Decision[]): string {
  let changeIdx = 0;
  let out = "";
  for (const seg of segments) {
    if (seg.type === "equal") {
      out += seg.text;
    } else {
      const dec = decisions[changeIdx++] ?? "pending";
      out += dec === "accepted" ? seg.insert : seg.remove;
    }
  }
  return out;
}

function describeSuggestion(index: number, total: number, remove: string, insert: string): string {
  const r = remove.trim();
  const ins = insert.trim();
  let detail: string;
  if (r && ins) detail = `replace “${r}” with “${ins}”`;
  else if (r) detail = `remove “${r}”`;
  else detail = `insert “${ins}”`;
  return `Suggestion ${index + 1} of ${total}: ${detail}. Press Y to accept, N to reject`;
}

function SparklesIcon() {
  return (
    <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true">
      <path d="M8 1.75c.3 2.9 1.35 3.95 4.25 4.25-2.9.3-3.95 1.35-4.25 4.25C7.7 7.35 6.65 6.3 3.75 6 6.65 5.7 7.7 4.65 8 1.75Z" />
      <path d="M12.5 10.25c.15 1.25.6 1.7 1.75 1.75-1.15.15-1.6.6-1.75 1.75-.15-1.15-.6-1.6-1.75-1.75 1.15-.05 1.6-.5 1.75-1.75Z" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 12.5 5.5 8 10 3.5" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

function CheckIcon({ className, size = 14 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3.75 8.4 6.6 11.1 12.25 5" pathLength={1} />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5.5 4 2.75 6.75 5.5 9.5" />
      <path d="M3 6.75h6.5a3.75 3.75 0 0 1 0 7.5H7.5" />
    </svg>
  );
}

export function InlineDiff({
  original = "",
  suggested = "",
  changes,
  onChange,
  onDone,
  label,
  ref,
  className,
}: InlineDiffProps) {
  ensureStyles();

  const segments = useMemo(
    () => (changes ? changes : diffWords(original, suggested)),
    [changes, original, suggested],
  );

  const changeCount = useMemo(
    () => segments.filter((s) => s.type === "change").length,
    [segments],
  );

  const [decisions, setDecisions] = useState<Decision[]>(() =>
    new Array<Decision>(changeCount).fill("pending"),
  );
  const [history, setHistory] = useState<Decision[][]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [popSnap, setPopSnap] = useState(false);
  const [popPos, setPopPos] = useState<{ left: number; top: number; below: boolean }>({
    left: 8,
    top: 8,
    below: false,
  });

  const cardRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const changeElsRef = useRef<Map<number, HTMLSpanElement>>(new Map());
  const reviewLayerRef = useRef<HTMLDivElement>(null);
  const doneLayerRef = useRef<HTMLDivElement>(null);
  const undoBtnRef = useRef<HTMLButtonElement>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const prevPopOpenRef = useRef(false);
  const lastDecisionAtRef = useRef(0);

  const cancelHoverClose = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const scheduleHoverClose = useCallback(() => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      const focused = document.activeElement;
      if (focused && cardRef.current?.contains(focused) && focused !== document.body) {
        return;
      }
      setActiveIndex(null);
    }, 150);
  }, [cancelHoverClose]);

  const decisionsRef = useRef(decisions);
  decisionsRef.current = decisions;
  const historyRef = useRef(history);
  historyRef.current = history;

  const prevSegmentsKeyRef = useRef<string>("");
  const segmentsKey = useMemo(
    () =>
      segments
        .map((s) => (s.type === "equal" ? `=${s.text}` : `~${s.remove}|${s.insert}`))
        .join("\u0000"),
    [segments],
  );

  useEffect(() => {
    if (prevSegmentsKeyRef.current && prevSegmentsKeyRef.current !== segmentsKey) {
      setDecisions(new Array<Decision>(changeCount).fill("pending"));
      setHistory([]);
      setActiveIndex(null);
    }
    prevSegmentsKeyRef.current = segmentsKey;
  }, [segmentsKey, changeCount]);

  const pendingIndices = useMemo(() => {
    const list: number[] = [];
    decisions.forEach((d, idx) => {
      if (d === "pending") list.push(idx);
    });
    return list;
  }, [decisions]);

  const pendingCount = pendingIndices.length;
  const isDone = changeCount > 0 && pendingCount === 0;

  useEffect(() => {
    const rev = reviewLayerRef.current;
    const dn = doneLayerRef.current;
    if (rev) {
      if (isDone) rev.setAttribute("inert", "");
      else rev.removeAttribute("inert");
    }
    if (dn) {
      if (!isDone) dn.setAttribute("inert", "");
      else dn.removeAttribute("inert");
    }
  }, [isDone]);

  const scrollIfNeeded = useCallback((el: HTMLElement | undefined) => {
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    if (rect.top < 16 || rect.bottom > window.innerHeight - 16) {
      el.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
  }, []);

  const applyDecision = useCallback(
    (nextDecisions: Decision[], message: string, focusNextFrom: number | null, userTriggered: boolean) => {
      lastDecisionAtRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
      const prev = decisionsRef.current;
      setHistory((h) => [...h, prev]);
      setDecisions(nextDecisions);

      const text = composeResult(segments, nextDecisions);
      onChange?.(text);

      const remaining: number[] = [];
      nextDecisions.forEach((d, idx) => {
        if (d === "pending") remaining.push(idx);
      });

      const suffix =
        remaining.length === 0
          ? "All changes reviewed."
          : `${remaining.length} ${remaining.length === 1 ? "suggestion" : "suggestions"} left.`;
      setAnnouncement(`${message} ${suffix}`);

      if (remaining.length === 0) {
        setActiveIndex(null);
        onDone?.(text);
        if (userTriggered) {
          requestAnimationFrame(() => {
            if (cardRef.current?.contains(document.activeElement) || document.activeElement === document.body) {
              undoBtnRef.current?.focus();
            }
          });
        }
        return;
      }

      if (focusNextFrom !== null && userTriggered) {
        const after = remaining.find((i) => i > focusNextFrom) ?? remaining[0];
        setActiveIndex(after);
        requestAnimationFrame(() => {
          const el = changeElsRef.current.get(after);
          el?.focus();
          scrollIfNeeded(el);
        });
      } else {
        setActiveIndex(null);
      }
    },
    [segments, onChange, onDone, scrollIfNeeded],
  );

  const decideOne = useCallback(
    (index: number, outcome: "accepted" | "rejected", userTriggered: boolean) => {
      const curr = decisionsRef.current;
      if (index < 0 || index >= curr.length || curr[index] !== "pending") return;
      const next = [...curr];
      next[index] = outcome;
      applyDecision(
        next,
        outcome === "accepted" ? "Accepted suggestion." : "Rejected suggestion.",
        index,
        userTriggered,
      );
    },
    [applyDecision],
  );

  const acceptAll = useCallback(
    (userTriggered: boolean) => {
      const curr = decisionsRef.current;
      if (!curr.includes("pending")) return;
      const next = curr.map((d) => (d === "pending" ? "accepted" : d));
      applyDecision(next, "Accepted all suggestions.", null, userTriggered);
    },
    [applyDecision],
  );

  const rejectAll = useCallback(
    (userTriggered: boolean) => {
      const curr = decisionsRef.current;
      if (!curr.includes("pending")) return;
      const next = curr.map((d) => (d === "pending" ? "rejected" : d));
      applyDecision(next, "Rejected all suggestions.", null, userTriggered);
    },
    [applyDecision],
  );

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const prev = h[h.length - 1];
    setHistory(h.slice(0, -1));
    setDecisions(prev);
    const text = composeResult(segments, prev);
    onChange?.(text);
    const left = prev.filter((d) => d === "pending").length;
    setAnnouncement(
      `Undid last decision. ${left} ${left === 1 ? "suggestion" : "suggestions"} left.`,
    );
  }, [segments, onChange]);

  const reset = useCallback(() => {
    const fresh = new Array<Decision>(changeCount).fill("pending");
    setDecisions(fresh);
    setHistory([]);
    setActiveIndex(null);
    onChange?.(composeResult(segments, fresh));
  }, [changeCount, segments, onChange]);

  useImperativeHandle(
    ref,
    () => ({
      highlight: (index) => {
        if (index === null) {
          setActiveIndex(null);
          return;
        }
        if (decisionsRef.current[index] === "pending") {
          setActiveIndex(index);
        }
      },
      accept: (index) => decideOne(index, "accepted", false),
      reject: (index) => decideOne(index, "rejected", false),
      acceptAll: () => acceptAll(false),
      rejectAll: () => rejectAll(false),
      undo,
      reset,
    }),
    [decideOne, acceptAll, rejectAll, undo, reset],
  );

  const updatePopPosition = useCallback(() => {
    if (activeIndex === null) return;
    const card = cardRef.current;
    const el = changeElsRef.current.get(activeIndex);
    const pop = popRef.current;
    if (!card || !el) return;

    const cardRect = card.getBoundingClientRect();
    const textRect = textRef.current?.getBoundingClientRect();
    const rects = el.getClientRects();
    const targetRect = rects.length > 0 ? rects[0] : el.getBoundingClientRect();
    const popW = pop ? pop.offsetWidth : 206;
    const popH = pop ? pop.offsetHeight : 34;

    const relTop = targetRect.top - cardRect.top;
    const relBottom = targetRect.bottom - cardRect.top;
    const relCenter = targetRect.left - cardRect.left + targetRect.width / 2;

    const safeTop = textRect ? textRect.top - cardRect.top - 4 : 8;
    const roomAbove = relTop - popH - 6 >= safeTop;
    const left = Math.max(8, Math.min(cardRect.width - popW - 8, relCenter - popW / 2));
    const top = roomAbove ? relTop - popH - 6 : relBottom + 6;
    const below = !roomAbove;

    setPopPos((prev) =>
      Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 && prev.below === below
        ? prev
        : { left, top, below },
    );
  }, [activeIndex]);

  const popOpen = activeIndex !== null && decisions[activeIndex] === "pending";

  useLayoutEffect(() => {
    if (popOpen && !prevPopOpenRef.current) {
      setPopSnap(true);
      updatePopPosition();
      requestAnimationFrame(() => setPopSnap(false));
    } else if (popOpen) {
      updatePopPosition();
    }
    prevPopOpenRef.current = popOpen;
  }, [popOpen, updatePopPosition, decisions]);

  useEffect(() => {
    if (!popOpen) return;
    const textEl = textRef.current;
    let ro: ResizeObserver | undefined;
    if (textEl && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => updatePopPosition());
      ro.observe(textEl);
    }

    let rafId = 0;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const elapsed = now - lastDecisionAtRef.current;
    if (elapsed < 560 && !prefersReducedMotion()) {
      const endAt = lastDecisionAtRef.current + 560;
      const tick = () => {
        updatePopPosition();
        const t = typeof performance !== "undefined" ? performance.now() : Date.now();
        if (t < endAt) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      ro?.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [popOpen, decisions, updatePopPosition]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onResize = () => updatePopPosition();
    const onPointerDown = (e: PointerEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setActiveIndex(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, updatePopPosition]);

  const stepHighlight = useCallback(
    (dir: -1 | 1) => {
      if (pendingIndices.length === 0) return;
      const focusedChange =
        activeIndex !== null &&
        document.activeElement === changeElsRef.current.get(activeIndex);

      let nextIdx: number;
      if (activeIndex === null) {
        nextIdx = dir === 1 ? pendingIndices[0] : pendingIndices[pendingIndices.length - 1];
      } else {
        const pos = pendingIndices.indexOf(activeIndex);
        if (pos === -1) {
          nextIdx = pendingIndices[0];
        } else {
          nextIdx = pendingIndices[(pos + dir + pendingIndices.length) % pendingIndices.length];
        }
      }

      setActiveIndex(nextIdx);
      const targetEl = changeElsRef.current.get(nextIdx);
      scrollIfNeeded(targetEl);
      if (focusedChange) {
        targetEl?.focus();
      }
    },
    [pendingIndices, activeIndex, scrollIfNeeded],
  );

  let changeCursor = 0;

  return (
    <div
      className={className ? `ui-df ${className}` : "ui-df"}
      data-done={isDone ? "true" : undefined}
    >
      {label && (
        <div className="ui-df__label">
          <SparklesIcon />
          <span>{label}</span>
        </div>
      )}

      <div ref={cardRef} className="ui-df__card">
        <div className="ui-df__head">
          <div
            ref={reviewLayerRef}
            className="ui-df__layer"
            data-show={!isDone ? "true" : undefined}
          >
            <span className="ui-df__count">
              <span className="ui-df__num">{pendingCount}</span>
              <span className="ui-df__word">
                {pendingCount === 1 ? "suggestion" : "suggestions"}
              </span>
            </span>

            <div className="ui-df__right">
              <div className="ui-df__nav">
                <button
                  type="button"
                  className="ui-df__icon"
                  aria-label="Previous suggestion"
                  disabled={pendingCount === 0}
                  onClick={() => stepHighlight(-1)}
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  className="ui-df__icon"
                  aria-label="Next suggestion"
                  disabled={pendingCount === 0}
                  onClick={() => stepHighlight(1)}
                >
                  <ChevronRightIcon />
                </button>
              </div>

              <div className="ui-df__actions">
                <button
                  type="button"
                  className="ui-df__btn"
                  onClick={() => rejectAll(true)}
                >
                  Reject all
                </button>
                <button
                  type="button"
                  className="ui-df__btn ui-df__btn--primary"
                  onClick={() => acceptAll(true)}
                >
                  Accept all
                </button>
              </div>
            </div>
          </div>

          <div
            ref={doneLayerRef}
            className="ui-df__layer"
            data-show={isDone ? "true" : undefined}
          >
            <span className="ui-df__done-msg">
              <CheckIcon className="ui-df__ok" size={16} />
              <span>All changes reviewed</span>
            </span>
            {history.length > 0 && (
              <button
                ref={undoBtnRef}
                type="button"
                className="ui-df__btn"
                onClick={undo}
              >
                <UndoIcon />
                <span>Undo</span>
              </button>
            )}
          </div>
        </div>

        <div className="ui-df__body">
          <p ref={textRef} className="ui-df__text">
            {segments.map((seg, segIdx) => {
              if (seg.type === "equal") {
                return <React.Fragment key={`eq-${segIdx}`}>{seg.text}</React.Fragment>;
              }
              const idx = changeCursor++;
              const state = decisions[idx] ?? "pending";
              const isPending = state === "pending";
              const isActive = isPending && activeIndex === idx;

              return (
                <span
                  key={`chg-${idx}`}
                  ref={(el) => {
                    if (el) changeElsRef.current.set(idx, el);
                    else changeElsRef.current.delete(idx);
                  }}
                  className="ui-df__chg"
                  data-state={state}
                  data-active={isActive ? "true" : undefined}
                  role={isPending ? "button" : undefined}
                  tabIndex={isPending ? 0 : undefined}
                  aria-label={
                    isPending
                      ? describeSuggestion(idx, changeCount, seg.remove, seg.insert)
                      : undefined
                  }
                  onMouseEnter={() => {
                    if (!isPending) return;
                    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
                    if (now - lastDecisionAtRef.current < 520) return;
                    cancelHoverClose();
                    setActiveIndex(idx);
                  }}
                  onMouseLeave={() => {
                    if (isPending) scheduleHoverClose();
                  }}
                  onClick={() => {
                    if (isPending) {
                      cancelHoverClose();
                      setActiveIndex(idx);
                    }
                  }}
                  onFocus={() => {
                    if (isPending) {
                      cancelHoverClose();
                      setActiveIndex(idx);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (!isPending) return;
                    if (e.key === "y" || e.key === "Y" || e.key === "Enter") {
                      e.preventDefault();
                      decideOne(idx, "accepted", true);
                    } else if (e.key === "n" || e.key === "N" || e.key === "Backspace") {
                      e.preventDefault();
                      decideOne(idx, "rejected", true);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setActiveIndex(null);
                    }
                  }}
                >
                  {seg.remove && (
                    <del
                      className="ui-df__del"
                      aria-hidden={state === "accepted" ? "true" : undefined}
                    >
                      {seg.remove}
                    </del>
                  )}
                  {seg.insert && (
                    <ins
                      className="ui-df__ins"
                      aria-hidden={state === "rejected" ? "true" : undefined}
                    >
                      {seg.insert}
                    </ins>
                  )}
                </span>
              );
            })}
          </p>
        </div>

        <div
          ref={popRef}
          className="ui-df__pop"
          data-open={popOpen ? "true" : undefined}
          data-below={popPos.below ? "true" : undefined}
          data-snap={popSnap ? "true" : undefined}
          style={{ left: popPos.left, top: popPos.top }}
          onMouseEnter={cancelHoverClose}
          onMouseLeave={scheduleHoverClose}
        >
          <button
            type="button"
            className="ui-df__pbtn"
            aria-label="Accept suggestion"
            tabIndex={popOpen ? 0 : -1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => activeIndex !== null && decideOne(activeIndex, "accepted", true)}
          >
            <CheckIcon />
            <span>Accept</span>
            <kbd>Y</kbd>
          </button>
          <span className="ui-df__sep" aria-hidden="true" />
          <button
            type="button"
            className="ui-df__pbtn"
            aria-label="Reject suggestion"
            tabIndex={popOpen ? 0 : -1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => activeIndex !== null && decideOne(activeIndex, "rejected", true)}
          >
            <CloseIcon />
            <span>Reject</span>
            <kbd>N</kbd>
          </button>
        </div>
      </div>

      <div className="ui-df__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default InlineDiff;
