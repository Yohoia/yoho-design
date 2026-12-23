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

export interface AnswerSource {
  title: string;
  /** Short label on the citation chip */
  name: string;
  href?: string;
  icon?: React.ReactNode;
  snippet?: string;
}

export interface AIAnswerProps {
  /** Shown as the title above the sources */
  question?: string;
  /** Each `{ title, name, href?, icon?, snippet? }`; `name` is the short label on the citation chip */
  sources?: AnswerSource[];
  /** Blank lines make paragraphs, lines starting with `"- "` a list, `**bold**`, `[1]` or `[1,3]` cite sources (1-based). It may grow while streaming; a different text starts over */
  answer: string;
  /** More text is still coming from your model – keeps the cursor going once it has caught up */
  streaming?: boolean;
  /** Stream the text in; `false` shows it at once */
  animate?: boolean;
  /** Words per second while streaming in */
  speed?: number;
  /** Related questions shown below the finished answer */
  followUps?: string[];
  /** A follow-up was clicked */
  onFollowUp?: (question: string) => void;
  /** Regenerate was clicked – the answer streams in again; pass a new answer to replace it */
  onRegenerate?: () => void;
  /** Stop was clicked while writing – cancel your request here */
  onStop?: () => void;
  /** Thumbs up, or thumbs down with the reason that was picked */
  onFeedback?: (value: "up" | "down", reason?: string) => void;
  /** Reasons offered after a thumbs down */
  feedbackReasons?: string[];
  /** Called with the copied text: the answer without markup plus a numbered source list */
  onCopy?: (text: string) => void;
  /** Puts the answer on its own white card with hairline shadows. Off, it has no background, shadow or padding and takes on the thread, panel or sheet it sits in */
  framed?: boolean;
  /** Extra class on the root */
  className?: string;
}

const DEFAULT_REASONS = ["Not accurate", "Wrong source", "Too long", "Out of date"];
const STYLE_ID = "ui-ans-styles";

const CSS = `
.ui-ans {
  --ui-ans-tray: #f0f0f0;
  --ui-ans-card: #ffffff;
  --ui-ans-line: #ececec;
  --ui-ans-ink: #171717;
  --ui-ans-text: #404040;
  --ui-ans-muted: #8f8f8f;
  --ui-ans-faint: #b5b5b5;
  --ui-ans-chip: #f4f4f5;
  --ui-ans-chip-hover: #ebebec;
  --ui-ans-hover: #e4e4e5;
  --ui-ans-lit: #171717;
  --ui-ans-lit-text: #ffffff;
  --ui-ans-lit-ring: #cfcfd3;
  --ui-ans-ok: #1e8a4f;
  --ui-ans-cloud-top: #7dc5fe;
  --ui-ans-cloud-bottom: #0190fe;
  --ui-ans-focus: #171717;
  --ui-ans-shadow-pop: 0 0 0 1px #e4e4e7, 0 12px 28px -10px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.05);
  --ui-ans-ease: cubic-bezier(0.22, 1, 0.36, 1);

  position: relative;
  width: 100%;
  max-width: 640px;
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.65;
  letter-spacing: -0.006em;
  color: var(--ui-ans-text);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-ans *,
.ui-ans *::before,
.ui-ans *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-ans {
  --ui-ans-tray: #111113;
  --ui-ans-card: #19191b;
  --ui-ans-line: #2a2a2e;
  --ui-ans-ink: #ededed;
  --ui-ans-text: #c8c8cc;
  --ui-ans-muted: #8b8b92;
  --ui-ans-faint: #5c5c63;
  --ui-ans-chip: #232326;
  --ui-ans-chip-hover: #2b2b2f;
  --ui-ans-hover: #222225;
  --ui-ans-lit: #ededed;
  --ui-ans-lit-text: #19191b;
  --ui-ans-lit-ring: #4a4a50;
  --ui-ans-ok: #5fc88a;
  --ui-ans-cloud-top: #0070d6;
  --ui-ans-cloud-bottom: #4fb0fe;
  --ui-ans-focus: #ededed;
  --ui-ans-shadow-pop: 0 0 0 1px #2a2a2e, 0 14px 32px -8px rgba(0, 0, 0, 0.65);
}

.ui-ans[data-framed="true"] {
  padding: 4px;
  border-radius: calc(var(--aui-radius-lg, 16px) + 4px);
  background: var(--ui-ans-tray);
}

.ui-ans__card {
  position: relative;
}

.ui-ans[data-framed="true"] .ui-ans__card {
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--ui-ans-card);
  box-shadow: 0 0 0 1px var(--ui-ans-line), 0 1px 2px rgba(0, 0, 0, 0.04);
}

.ui-ans__body {
  overflow: hidden;
  transition: height 360ms var(--ui-ans-ease);
}

.ui-ans__inner {
  padding: 0;
}

.ui-ans[data-framed="true"] .ui-ans__inner {
  padding: 22px 24px 20px;
}

.ui-ans__question {
  margin: 0 0 16px;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.012em;
  color: var(--ui-ans-ink);
}

.ui-ans__sources {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ui-ans__sources[data-more="true"] {
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
}

.ui-ans__source {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 80px;
  padding: 10px 12px 11px;
  border-radius: 12px;
  background: var(--ui-ans-chip);
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  transition: background-color 150ms ease, box-shadow 150ms ease;
  animation: ui-ans-card 460ms var(--ui-ans-ease) both;
}

.ui-ans__source:hover {
  background: var(--ui-ans-chip-hover);
}

.ui-ans__source[data-lit="true"] {
  background: var(--ui-ans-chip-hover);
  box-shadow: inset 0 0 0 1px var(--ui-ans-lit-ring);
}

.ui-ans__source:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: 2px;
}

.ui-ans__site {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ans-muted);
}

.ui-ans__favicon {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  overflow: hidden;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--ui-ans-card);
  box-shadow: 0 0 0 1px var(--ui-ans-line);
}

.ui-ans__favicon svg {
  width: 100%;
  height: 100%;
  display: block;
}

.ui-ans__site-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-ans__num {
  flex: none;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-ans-faint);
}

.ui-ans__title {
  font-size: 12.5px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--ui-ans-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ui-ans__rest {
  justify-content: space-between;
  min-width: 56px;
  cursor: default;
}

.ui-ans__rest-count {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-ans-ink);
}

.ui-ans__rest-count--narrow {
  display: none;
}

.ui-ans__rest-label {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ans-muted);
}

.ui-ans__label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 10px;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-ans-muted);
}

.ui-ans__mark {
  width: 27px;
  height: 24px;
  flex: none;
  display: block;
  overflow: visible;
}

.ui-ans__eyes {
  animation: ui-ans-look 7s ease-in-out infinite;
}

.ui-ans[data-phase="reading"] .ui-ans__eyes {
  animation: ui-ans-scan 1.4s ease-in-out infinite;
}

.ui-ans[data-phase="writing"] .ui-ans__eyes {
  animation: ui-ans-follow 1.9s ease-in-out infinite;
}

.ui-ans__eye-l {
  transform-origin: 105.5px 121.5px;
  animation: ui-ans-blink 7s ease-in-out infinite;
}

.ui-ans__eye-r {
  transform-origin: 136.5px 121.5px;
  animation: ui-ans-blink-r 7s ease-in-out infinite;
}

.ui-ans__shimmer {
  display: inline-block;
  color: var(--ui-ans-muted);
  background: linear-gradient(
    90deg,
    var(--ui-ans-muted) 0%,
    var(--ui-ans-muted) 35%,
    var(--ui-ans-ink) 50%,
    var(--ui-ans-muted) 65%,
    var(--ui-ans-muted) 100%
  );
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-ans-sweep 1.6s linear infinite;
}

.ui-ans__answer {
  font-size: 15px;
  line-height: 1.65;
  color: var(--ui-ans-text);
}

.ui-ans__answer p {
  margin: 0 0 12px;
}

.ui-ans__answer p:last-child,
.ui-ans__answer ul:last-child {
  margin-bottom: 0;
}

.ui-ans__answer ul {
  margin: 0 0 12px;
  padding: 0 0 0 20px;
}

.ui-ans__answer li {
  margin: 0 0 6px;
  padding-left: 2px;
}

.ui-ans__answer li:last-child {
  margin-bottom: 0;
}

.ui-ans__answer li::marker {
  color: var(--ui-ans-faint);
}

.ui-ans__w {
  animation: ui-ans-word 420ms var(--ui-ans-ease) both;
}

.ui-ans__w[data-static="true"] {
  animation: none;
}

.ui-ans__w[data-bold="true"] {
  font-weight: 600;
  color: var(--ui-ans-ink);
}

.ui-ans__caret {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-left: 5px;
  vertical-align: 1px;
  border-radius: 50%;
  background: var(--ui-ans-ink);
  animation: ui-ans-pulse 1s ease-in-out infinite;
}

.ui-ans__cite {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
  padding: 0 7px;
  margin: 0 1px 0 3px;
  border: 0;
  border-radius: 6px;
  background: var(--ui-ans-chip);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  color: var(--ui-ans-text);
  vertical-align: 1px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
  animation: ui-ans-chip 380ms var(--ui-ans-ease) both;
}

.ui-ans__cite[data-static="true"] {
  animation: none;
}

.ui-ans__cite:hover {
  background: var(--ui-ans-chip-hover);
  color: var(--ui-ans-ink);
}

.ui-ans__cite[data-lit="true"],
.ui-ans__cite[data-open="true"] {
  background: var(--ui-ans-lit);
  color: var(--ui-ans-lit-text);
}

.ui-ans__cite[data-lit="true"] .ui-ans__cite-more,
.ui-ans__cite[data-open="true"] .ui-ans__cite-more {
  color: var(--ui-ans-lit-text);
  opacity: 0.72;
}

.ui-ans__cite:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: 1px;
}

.ui-ans__cite-more {
  color: var(--ui-ans-muted);
  font-variant-numeric: tabular-nums;
}

.ui-ans__pop {
  position: absolute;
  z-index: 20;
  width: 310px;
  max-width: calc(100% - 16px);
  padding: 5px;
  border-radius: 14px;
  background: var(--ui-ans-card);
  box-shadow: var(--ui-ans-shadow-pop);
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: ui-ans-pop 200ms var(--ui-ans-ease) both;
}

.ui-ans__pop-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px 10px;
  border-radius: 10px;
  text-decoration: none;
  color: inherit;
  transition: background-color 120ms ease;
}

.ui-ans__pop-item:hover {
  background: var(--ui-ans-chip);
}

.ui-ans__pop-item:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: -2px;
}

.ui-ans__pop-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ans-muted);
}

.ui-ans__pop-domain {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-ans__pop-title {
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--ui-ans-ink);
}

.ui-ans__pop-snippet {
  margin: 2px 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--ui-ans-muted);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ui-ans__follow {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid var(--ui-ans-line);
  animation: ui-ans-fade 320ms var(--ui-ans-ease) both;
}

.ui-ans__follow-label {
  padding-bottom: 4px;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--ui-ans-faint);
}

.ui-ans__follow-item {
  width: 100%;
  min-height: 40px;
  padding: 8px 0;
  border: 0;
  border-bottom: 1px solid var(--ui-ans-line);
  background: transparent;
  color: var(--ui-ans-ink);
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.45;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  transition: color 140ms ease;
}

.ui-ans__follow-item:last-child {
  border-bottom: 0;
}

.ui-ans__follow-item svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--ui-ans-faint);
  transition: transform 160ms var(--ui-ans-ease), color 140ms ease;
}

.ui-ans__follow-item:hover svg {
  color: var(--ui-ans-ink);
  transform: translateX(3px);
}

.ui-ans__follow-item:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: -2px;
  border-radius: 6px;
}

.ui-ans__foot {
  height: 42px;
  padding: 0 8px 0 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ui-ans:not([data-framed="true"]) .ui-ans__foot {
  margin-top: 12px;
  padding: 0;
}

.ui-ans__actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  animation: ui-ans-fade 260ms var(--ui-ans-ease) both;
}

.ui-ans__action {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ui-ans-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-ans__action:hover {
  background: var(--ui-ans-hover);
  color: var(--ui-ans-ink);
}

.ui-ans__action[aria-pressed="true"] {
  color: var(--ui-ans-ink);
  background: var(--ui-ans-hover);
}

.ui-ans__action[aria-pressed="true"] svg path {
  fill: currentColor;
  fill-opacity: 0.12;
}

.ui-ans__action:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: 1px;
}

.ui-ans__ok {
  color: var(--ui-ans-ok);
}

.ui-ans__status {
  margin-left: auto;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-ans-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-ans__stop {
  height: 30px;
  padding: 0 12px 0 10px;
  border: 0;
  border-radius: 9px;
  background: var(--ui-ans-card);
  box-shadow: 0 0 0 1px var(--ui-ans-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  color: var(--ui-ans-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.ui-ans__stop:hover {
  background: var(--ui-ans-chip);
}

.ui-ans__stop:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: 2px;
}

.ui-ans__stop-sq {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: currentColor;
  flex: none;
}

.ui-ans__reasons {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 320ms var(--ui-ans-ease), opacity 220ms ease;
}

.ui-ans__reasons[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}

.ui-ans__reasons-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-ans__reasons-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 8px 8px;
}

.ui-ans__reason {
  min-height: 30px;
  padding: 4px 11px;
  border: 0;
  border-radius: 8px;
  background: var(--ui-ans-card);
  box-shadow: 0 0 0 1px var(--ui-ans-line);
  color: var(--ui-ans-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-ans__reason:hover {
  background: var(--ui-ans-chip-hover);
  color: var(--ui-ans-ink);
}

.ui-ans__reason:focus-visible {
  outline: 2px solid var(--ui-ans-focus);
  outline-offset: 1px;
}

.ui-ans__sr {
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

@keyframes ui-ans-word {
  from {
    opacity: 0;
    filter: blur(3px);
  }
  to {
    opacity: 1;
    filter: none;
  }
}

@keyframes ui-ans-card {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ans-chip {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ans-fade {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ans-pop {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ans-pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.35;
    transform: scale(0.82);
  }
}

@keyframes ui-ans-sweep {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@keyframes ui-ans-look {
  0%, 30%, 100% { transform: translate(0, 0); }
  40%, 52% { transform: translate(-7px, 1px); }
  62%, 74% { transform: translate(7px, -1px); }
  84% { transform: translate(0, 0); }
}

@keyframes ui-ans-scan {
  0%, 100% { transform: translate(-9px, -2px); }
  50% { transform: translate(9px, -2px); }
}

@keyframes ui-ans-follow {
  0% { transform: translate(-8px, 3px); }
  60% { transform: translate(8px, 3px); }
  80% { transform: translate(-8px, 5px); }
  100% { transform: translate(-8px, 3px); }
}

@keyframes ui-ans-blink {
  0%, 44%, 48%, 94%, 98%, 100% { transform: scaleY(1); }
  46%, 96% { transform: scaleY(0.1); }
}

@keyframes ui-ans-blink-r {
  0%, 44%, 48%, 94%, 98%, 100% { transform: scaleY(1); }
  46%, 96% { transform: scaleY(0.1); }
}

@container (max-width: 480px) {
  .ui-ans__sources {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ui-ans__sources[data-more-narrow="true"] {
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
  }
  .ui-ans__source[data-third="true"] {
    display: none;
  }
  .ui-ans__rest[data-rest-only-narrow="true"] {
    display: flex;
  }
  .ui-ans__rest-count--wide {
    display: none;
  }
  .ui-ans__rest-count--narrow {
    display: inline;
  }
  .ui-ans__source[data-lit-narrow="true"] {
    background: var(--ui-ans-chip-hover);
    box-shadow: inset 0 0 0 1px var(--ui-ans-lit-ring);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ans *,
  .ui-ans *::before,
  .ui-ans *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-ans__shimmer {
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

function domainOf(href?: string, fallback?: string): string {
  if (!href) return fallback ?? "";
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return fallback ?? href;
  }
}

type InlineToken =
  | { kind: "word"; text: string; bold: boolean; index: number }
  | { kind: "cite"; indices: number[]; index: number };

type AnswerBlock =
  | { kind: "p"; tokens: InlineToken[] }
  | { kind: "ul"; items: InlineToken[][] };

function parseAnswer(raw: string, maxSource: number): { blocks: AnswerBlock[]; totalTokens: number } {
  let cursor = 0;

  const tokenizeInline = (line: string): InlineToken[] => {
    const out: InlineToken[] = [];
    const segmentRe = /(\*\*[^*]+\*\*|\[\s*\d+(?:\s*,\s*\d+)*\s*\])/g;
    let last = 0;
    let match: RegExpExecArray | null;

    const pushWords = (chunk: string, bold: boolean) => {
      const pieces = chunk.match(/\s*\S+\s*/g);
      if (!pieces) return;
      for (const piece of pieces) {
        out.push({ kind: "word", text: piece, bold, index: cursor++ });
      }
    };

    while ((match = segmentRe.exec(line)) !== null) {
      if (match.index > last) {
        pushWords(line.slice(last, match.index), false);
      }
      const token = match[0];
      if (token.startsWith("**") && token.endsWith("**")) {
        pushWords(token.slice(2, -2), true);
      } else if (token.startsWith("[") && token.endsWith("]")) {
        const nums = token
          .slice(1, -1)
          .split(",")
          .map((n) => parseInt(n.trim(), 10))
          .filter((n) => Number.isFinite(n) && n >= 1 && (maxSource === 0 || n <= maxSource));
        if (nums.length > 0 && maxSource > 0) {
          out.push({ kind: "cite", indices: nums, index: cursor++ });
        } else {
          pushWords(token, false);
        }
      }
      last = match.index + token.length;
    }

    if (last < line.length) {
      pushWords(line.slice(last), false);
    }

    return out;
  };

  const blocks: AnswerBlock[] = [];
  const rawBlocks = raw.trim().split(/\n\s*\n/).filter(Boolean);

  for (const rawBlock of rawBlocks) {
    const lines = rawBlock.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
      blocks.push({
        kind: "ul",
        items: lines.map((l) => tokenizeInline(l.slice(2))),
      });
    } else {
      blocks.push({
        kind: "p",
        tokens: tokenizeInline(lines.join(" ")),
      });
    }
  }

  return { blocks, totalTokens: cursor };
}

function buildCopyText(answer: string, sources: AnswerSource[]): string {
  const clean = answer
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+\[/g, " [")
    .trim();
  if (sources.length === 0) return clean;
  const list = sources
    .map((s, i) => `${i + 1}. ${s.title}${s.href ? ` (${s.href})` : ""}`)
    .join("\n");
  return `${clean}\n\nSources:\n${list}`;
}

function DefaultFavicon({ name }: { name: string }) {
  const letter = (name.trim()[0] ?? "S").toUpperCase();
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" fill="#f3f3f4" />
      <text
        x="12"
        y="16"
        textAnchor="middle"
        fontSize="12"
        fontWeight="600"
        fill="#52525b"
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
      >
        {letter}
      </text>
    </svg>
  );
}

function ClassicCloudMark() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gooId = `ans-goo-${uid}`;
  const gradId = `ans-grad-${uid}`;
  return (
    <svg viewBox="30 40 180 160" width={27} height={24} className="ui-ans__mark" aria-hidden="true">
      <defs>
        <filter id={gooId} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="3.5" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -12" />
        </filter>
        <linearGradient id={gradId} x1="0" y1="50" x2="0" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ui-ans-cloud-top)" />
          <stop offset="100%" stopColor="var(--ui-ans-cloud-bottom)" />
        </linearGradient>
      </defs>
      <g filter={`url(#${gooId})`} fill={`url(#${gradId})`}>
        <circle cx="115" cy="93" r="43" />
        <circle cx="163" cy="111" r="39" />
        <circle cx="156" cy="155" r="31" />
        <circle cx="107" cy="155" r="35" />
        <circle cx="72" cy="126" r="34" />
        <rect x="80" y="100" width="80" height="65" />
      </g>
      <g className="ui-ans__eyes">
        <rect className="ui-ans__eye-l" x="96.5" y="106" width="18" height="31" rx="9" fill="#ffffff" />
        <rect className="ui-ans__eye-r" x="127.5" y="106" width="18" height="31" rx="9" fill="#ffffff" />
      </g>
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CopyOutlineIcon() {
  return (
    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM15 8V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H9" />
    </svg>
  );
}

function CheckOutlineIcon() {
  return (
    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="ui-ans__ok" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

function RegenerateOutlineIcon() {
  return (
    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5" />
    </svg>
  );
}

function ThumbOutlineIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={17}
      height={17}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={down ? { transform: "scaleY(-1)" } : undefined}
      aria-hidden="true"
    >
      <path d="M7 10v10M7 10l3.6-6.3a1.9 1.9 0 0 1 3.5 1.3L13.3 9H18a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 16.6 20H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z" />
    </svg>
  );
}

export function AIAnswer({
  question,
  sources = [],
  answer,
  streaming = false,
  animate = true,
  speed = 38,
  followUps,
  onFollowUp,
  onRegenerate,
  onStop,
  onFeedback,
  feedbackReasons = DEFAULT_REASONS,
  onCopy,
  framed = false,
  className,
}: AIAnswerProps) {
  ensureStyles();

  const reactId = useId();
  const popId = `${reactId}-pop`;

  const parsed = useMemo(() => parseAnswer(answer, sources.length), [answer, sources.length]);
  const shouldAnimate = animate && !prefersReducedMotion();

  const [runNonce, setRunNonce] = useState(0);
  const [phase, setPhase] = useState<"reading" | "writing" | "done">(() =>
    shouldAnimate ? (sources.length > 0 ? "reading" : "writing") : "done",
  );
  const [shownCount, setShownCount] = useState<number>(() =>
    shouldAnimate ? 0 : parsed.totalTokens,
  );
  const [durationSec, setDurationSec] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);

  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [reasonsOpen, setReasonsOpen] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const [openCite, setOpenCite] = useState<{
    key: string;
    indices: number[];
    top: number;
    left: number;
  } | null>(null);
  const [hoveredSource, setHoveredSource] = useState<number | "rest" | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const prevAnswerRef = useRef<string>(answer);
  const startTimeRef = useRef<number>(Date.now());
  const closePopTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const cancelClosePop = () => {
    if (closePopTimerRef.current !== null) {
      window.clearTimeout(closePopTimerRef.current);
      closePopTimerRef.current = null;
    }
  };

  const scheduleClosePop = () => {
    cancelClosePop();
    closePopTimerRef.current = window.setTimeout(() => {
      setOpenCite(null);
    }, 130);
  };

  useEffect(() => {
    const prev = prevAnswerRef.current;
    const isAppend = prev.length > 0 && answer.startsWith(prev);
    prevAnswerRef.current = answer;

    if (!isAppend) {
      setStopped(false);
      setCopied(false);
      setFeedback(null);
      setReasonsOpen(false);
      setStatusNote(null);
      setOpenCite(null);
      startTimeRef.current = Date.now();
      if (!shouldAnimate) {
        setPhase("done");
        setShownCount(parsed.totalTokens);
        setDurationSec(null);
      } else {
        setShownCount(0);
        setDurationSec(null);
        setPhase(sources.length > 0 ? "reading" : "writing");
      }
    }
  }, [answer, runNonce, shouldAnimate, sources.length, parsed.totalTokens]);

  useEffect(() => {
    if (phase !== "reading") return;
    const timer = window.setTimeout(() => {
      setPhase("writing");
    }, 950);
    return () => window.clearTimeout(timer);
  }, [phase, runNonce]);

  useEffect(() => {
    if (phase !== "writing" || stopped) return;
    if (!shouldAnimate) {
      setShownCount(parsed.totalTokens);
      if (!streaming) setPhase("done");
      return;
    }

    if (shownCount >= parsed.totalTokens) {
      if (!streaming) {
        const elapsed = Math.max(0.4, (Date.now() - startTimeRef.current) / 1000);
        setDurationSec(elapsed.toFixed(1));
        setPhase("done");
        setAnnouncement("Answer complete");
      }
      return;
    }

    const intervalMs = Math.max(12, Math.round(1000 / Math.max(1, speed)));
    const timer = window.setTimeout(() => {
      setShownCount((n) => Math.min(parsed.totalTokens, n + 1));
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [phase, shownCount, parsed.totalTokens, streaming, speed, shouldAnimate, stopped]);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    const body = bodyRef.current;
    if (!inner || !body) return;
    const update = () => {
      body.style.height = `${inner.offsetHeight}px`;
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!openCite) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenCite(null);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenCite(null);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openCite]);

  const openPopoverForChip = useCallback(
    (key: string, indices: number[], el: HTMLButtonElement) => {
      cancelClosePop();
      const root = rootRef.current;
      if (!root) return;
      const rootRect = root.getBoundingClientRect();
      const chipRect = el.getBoundingClientRect();
      const popWidth = Math.min(310, Math.max(220, rootRect.width - 16));
      const desiredLeft = chipRect.left - rootRect.left + chipRect.width / 2 - popWidth / 2;
      const left = Math.max(8, Math.min(rootRect.width - popWidth - 8, desiredLeft));
      const top = chipRect.bottom - rootRect.top + 8;
      setOpenCite({ key, indices, top, left });
    },
    [],
  );

  const litSourceSet = useMemo(() => {
    const set = new Set<number>();
    if (openCite) {
      for (const idx of openCite.indices) set.add(idx);
    }
    return set;
  }, [openCite]);

  const isChipLit = useCallback(
    (indices: number[]) => {
      if (hoveredSource === null) return false;
      if (hoveredSource === "rest") {
        return indices.some((idx) => idx > 3);
      }
      return indices.includes(hoveredSource);
    },
    [hoveredSource],
  );

  const handleCopy = useCallback(() => {
    const plain = buildCopyText(answer, sources);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(plain).catch(() => {});
    }
    onCopy?.(plain);
    setCopied(true);
    setStatusNote("Copied");
    setAnnouncement("Copied answer to clipboard");
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      setStatusNote(null);
    }, 2000);
  }, [answer, sources, onCopy]);

  const handleRegenerate = useCallback(() => {
    setRunNonce((n) => n + 1);
    setStopped(false);
    setCopied(false);
    setFeedback(null);
    setReasonsOpen(false);
    setStatusNote(null);
    setOpenCite(null);
    startTimeRef.current = Date.now();
    if (shouldAnimate) {
      setShownCount(0);
      setDurationSec(null);
      setPhase(sources.length > 0 ? "reading" : "writing");
    }
    setAnnouncement("Regenerating answer");
    onRegenerate?.();
  }, [shouldAnimate, sources.length, onRegenerate]);

  const handleStop = useCallback(() => {
    setStopped(true);
    setPhase("done");
    setStatusNote("Stopped");
    setAnnouncement("Stopped generating");
    onStop?.();
  }, [onStop]);

  const handleFeedbackUp = useCallback(() => {
    const next = feedback === "up" ? null : "up";
    setFeedback(next);
    setReasonsOpen(false);
    if (next === "up") {
      onFeedback?.("up");
      setStatusNote("Thanks for the feedback");
      setAnnouncement("Marked as good answer");
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => setStatusNote(null), 2400);
    }
  }, [feedback, onFeedback]);

  const handleFeedbackDown = useCallback(() => {
    const next = feedback === "down" ? null : "down";
    setFeedback(next);
    setReasonsOpen(next === "down");
    if (next === "down") {
      onFeedback?.("down");
      setAnnouncement("Marked as bad answer. Choose a reason below.");
    }
  }, [feedback, onFeedback]);

  const handlePickReason = useCallback(
    (reason: string) => {
      setReasonsOpen(false);
      onFeedback?.("down", reason);
      setStatusNote("Thanks for the feedback");
      setAnnouncement(`Feedback sent: ${reason}`);
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => setStatusNote(null), 2400);
    },
    [onFeedback],
  );

  const renderInlineTokens = (tokens: InlineToken[], blockKey: string, isLastBlock: boolean) => {
    const visible = tokens.filter((t) => t.index < shownCount);
    if (visible.length === 0) return null;

    const showCaretHere =
      phase === "writing" &&
      isLastBlock &&
      (visible[visible.length - 1]?.index === shownCount - 1 || shownCount === 0);

    return (
      <>
        {visible.map((tok, idx) => {
          if (tok.kind === "word") {
            return (
              <span
                key={`${blockKey}-w-${tok.index}`}
                className="ui-ans__w"
                data-bold={tok.bold ? "true" : undefined}
                data-static={!shouldAnimate ? "true" : undefined}
              >
                {tok.text}
              </span>
            );
          }

          const cited = tok.indices
            .map((n) => ({ num: n, src: sources[n - 1] }))
            .filter((item): item is { num: number; src: AnswerSource } => Boolean(item.src));
          if (cited.length === 0) return null;

          const chipKey = `${blockKey}-c-${tok.index}-${idx}`;
          const first = cited[0].src;
          const extra = cited.length - 1;
          const isOpen = openCite?.key === chipKey;
          const lit = isChipLit(tok.indices);
          const ariaLabel = `Source: ${cited.map((c) => c.src.name).join(", ")}`;

          return (
            <button
              key={chipKey}
              type="button"
              className="ui-ans__cite"
              aria-label={ariaLabel}
              aria-describedby={isOpen ? popId : undefined}
              data-open={isOpen ? "true" : undefined}
              data-lit={lit ? "true" : undefined}
              data-static={!shouldAnimate ? "true" : undefined}
              onMouseEnter={(e) => openPopoverForChip(chipKey, tok.indices, e.currentTarget)}
              onMouseLeave={scheduleClosePop}
              onFocus={(e) => openPopoverForChip(chipKey, tok.indices, e.currentTarget)}
              onBlur={scheduleClosePop}
              onClick={(e) => {
                if (isOpen) setOpenCite(null);
                else openPopoverForChip(chipKey, tok.indices, e.currentTarget);
              }}
            >
              <span>{first.name}</span>
              {extra > 0 && <span className="ui-ans__cite-more">+{extra}</span>}
            </button>
          );
        })}
        {showCaretHere && <span className="ui-ans__caret" aria-hidden="true" />}
      </>
    );
  };

  const visibleBlocks = useMemo(() => {
    return parsed.blocks.filter((b) => {
      if (b.kind === "p") return b.tokens.some((t) => t.index < shownCount);
      return b.items.some((item) => item.some((t) => t.index < shownCount));
    });
  }, [parsed.blocks, shownCount]);

  const wideSources = sources.slice(0, 3);
  const restWideCount = Math.max(0, sources.length - 3);
  const restNarrowCount = Math.max(0, sources.length - 2);
  const restLitWide = Array.from(litSourceSet).some((n) => n > 3);
  const restLitNarrow = Array.from(litSourceSet).some((n) => n > 2);

  const phaseLabelText =
    phase === "reading"
      ? `Reading ${sources.length} ${sources.length === 1 ? "source" : "sources"}`
      : phase === "writing"
        ? "Writing"
        : "Answer";

  const footerStatusText =
    statusNote ??
    (phase === "done" && durationSec ? `Answered in ${durationSec}s` : "");

  return (
    <div
      ref={rootRef}
      className={className ? `ui-ans ${className}` : "ui-ans"}
      data-framed={framed ? "true" : undefined}
      data-phase={phase}
    >
      <div className="ui-ans__card">
        <div ref={bodyRef} className="ui-ans__body">
          <div ref={innerRef} className="ui-ans__inner">
            {question && <h3 className="ui-ans__question">{question}</h3>}

            {sources.length > 0 && (
              <div
                className="ui-ans__sources"
                data-more={restWideCount > 0 ? "true" : undefined}
                data-more-narrow={restNarrowCount > 0 ? "true" : undefined}
              >
                {wideSources.map((src, i) => {
                  const num = i + 1;
                  const delayMs = 120 + i * 90;
                  const isLit = litSourceSet.has(num);
                  const Tag = src.href ? "a" : "div";
                  return (
                    <Tag
                      key={`${src.name}-${num}`}
                      className="ui-ans__source"
                      href={src.href}
                      target={src.href ? "_blank" : undefined}
                      rel={src.href ? "noopener noreferrer" : undefined}
                      data-third={i === 2 ? "true" : undefined}
                      data-lit={isLit ? "true" : undefined}
                      style={{ animationDelay: `${delayMs}ms` }}
                      onMouseEnter={() => setHoveredSource(num)}
                      onMouseLeave={() => setHoveredSource(null)}
                    >
                      <span className="ui-ans__site">
                        <span className="ui-ans__favicon">
                          {src.icon ?? <DefaultFavicon name={src.name} />}
                        </span>
                        <span className="ui-ans__site-name">{src.name}</span>
                        <span className="ui-ans__num">{num}</span>
                      </span>
                      <span className="ui-ans__title">{src.title}</span>
                    </Tag>
                  );
                })}

                {restNarrowCount > 0 && (
                  <div
                    className="ui-ans__source ui-ans__rest"
                    data-rest-only-narrow={restWideCount === 0 ? "true" : undefined}
                    data-lit={restLitWide ? "true" : undefined}
                    data-lit-narrow={restLitNarrow ? "true" : undefined}
                    style={{
                      animationDelay: "390ms",
                      display: restWideCount === 0 ? "none" : undefined,
                    }}
                    onMouseEnter={() => setHoveredSource("rest")}
                    onMouseLeave={() => setHoveredSource(null)}
                  >
                    <span className="ui-ans__rest-count ui-ans__rest-count--wide">
                      +{restWideCount}
                    </span>
                    <span className="ui-ans__rest-count ui-ans__rest-count--narrow">
                      +{restNarrowCount}
                    </span>
                    <span className="ui-ans__rest-label">more</span>
                  </div>
                )}
              </div>
            )}

            <div className="ui-ans__label">
              <ClassicCloudMark />
              {phase === "done" ? (
                <span>{phaseLabelText}</span>
              ) : (
                <span className="ui-ans__shimmer" data-text={phaseLabelText}>
                  {phaseLabelText}
                </span>
              )}
            </div>

            {phase !== "reading" && (
              <div
                className="ui-ans__answer"
                aria-busy={phase === "writing"}
              >
                {visibleBlocks.map((block, bIdx) => {
                  const isLastBlock = bIdx === visibleBlocks.length - 1;
                  if (block.kind === "p") {
                    return (
                      <p key={`p-${bIdx}`}>
                        {renderInlineTokens(block.tokens, `p-${bIdx}`, isLastBlock)}
                      </p>
                    );
                  }
                  const visibleItems = block.items.filter((item) =>
                    item.some((t) => t.index < shownCount),
                  );
                  return (
                    <ul key={`ul-${bIdx}`}>
                      {visibleItems.map((item, iIdx) => (
                        <li key={`li-${bIdx}-${iIdx}`}>
                          {renderInlineTokens(
                            item,
                            `li-${bIdx}-${iIdx}`,
                            isLastBlock && iIdx === visibleItems.length - 1,
                          )}
                        </li>
                      ))}
                    </ul>
                  );
                })}
                {visibleBlocks.length === 0 && phase === "writing" && (
                  <p>
                    <span className="ui-ans__caret" aria-hidden="true" />
                  </p>
                )}
              </div>
            )}

            {phase === "done" && followUps && followUps.length > 0 && (
              <div className="ui-ans__follow">
                <div className="ui-ans__follow-label">Related</div>
                {followUps.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ui-ans__follow-item"
                    onClick={() => onFollowUp?.(q)}
                  >
                    <span>{q}</span>
                    <ArrowRightIcon />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="ui-ans__foot">
        {phase === "done" ? (
          <>
            <div className="ui-ans__actions">
              <button
                type="button"
                className="ui-ans__action"
                aria-label="Copy answer"
                onClick={handleCopy}
              >
                {copied ? <CheckOutlineIcon /> : <CopyOutlineIcon />}
              </button>
              <button
                type="button"
                className="ui-ans__action"
                aria-label="Regenerate"
                onClick={handleRegenerate}
              >
                <RegenerateOutlineIcon />
              </button>
              <button
                type="button"
                className="ui-ans__action"
                aria-label="Good answer"
                aria-pressed={feedback === "up"}
                onClick={handleFeedbackUp}
              >
                <ThumbOutlineIcon />
              </button>
              <button
                type="button"
                className="ui-ans__action"
                aria-label="Bad answer"
                aria-pressed={feedback === "down"}
                onClick={handleFeedbackDown}
              >
                <ThumbOutlineIcon down />
              </button>
            </div>
            <span className="ui-ans__status" aria-live="polite">
              {footerStatusText}
            </span>
          </>
        ) : (
          <button
            type="button"
            className="ui-ans__stop"
            onClick={handleStop}
          >
            <span className="ui-ans__stop-sq" aria-hidden="true" />
            <span>Stop</span>
          </button>
        )}
      </div>

      <div className="ui-ans__reasons" data-open={reasonsOpen ? "true" : "false"}>
        <div className="ui-ans__reasons-inner">
          <div className="ui-ans__reasons-row">
            {feedbackReasons.map((reason) => (
              <button
                key={reason}
                type="button"
                className="ui-ans__reason"
                tabIndex={reasonsOpen ? 0 : -1}
                onClick={() => handlePickReason(reason)}
              >
                {reason}
              </button>
            ))}
          </div>
        </div>
      </div>

      {openCite && (
        <div
          id={popId}
          role="tooltip"
          className="ui-ans__pop"
          style={{ top: openCite.top, left: openCite.left }}
          onMouseEnter={cancelClosePop}
          onMouseLeave={scheduleClosePop}
        >
          {openCite.indices.map((num) => {
            const src = sources[num - 1];
            if (!src) return null;
            const Tag = src.href ? "a" : "div";
            return (
              <Tag
                key={`pop-${num}`}
                className="ui-ans__pop-item"
                href={src.href}
                target={src.href ? "_blank" : undefined}
                rel={src.href ? "noopener noreferrer" : undefined}
              >
                <span className="ui-ans__pop-meta">
                  <span className="ui-ans__favicon">
                    {src.icon ?? <DefaultFavicon name={src.name} />}
                  </span>
                  <span className="ui-ans__pop-domain">
                    {domainOf(src.href, src.name)}
                  </span>
                  <span className="ui-ans__num">{num}</span>
                </span>
                <span className="ui-ans__pop-title">{src.title}</span>
                {src.snippet && (
                  <p className="ui-ans__pop-snippet">{src.snippet}</p>
                )}
              </Tag>
            );
          })}
        </div>
      )}

      <div className="ui-ans__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AIAnswer;
