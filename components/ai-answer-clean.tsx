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
const STYLE_ID = "ui-ansc-styles";

const CSS = `
.ui-ansc {
  --ui-ansc-card: var(--aui-surface, #ffffff);
  --ui-ansc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-ansc-strong: #000000;
  --ui-ansc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-ansc-muted: rgba(0, 0, 0, 0.45);
  --ui-ansc-faint: rgba(0, 0, 0, 0.27);
  --ui-ansc-icon: rgba(0, 0, 0, 0.447);
  --ui-ansc-line: rgba(0, 0, 0, 0.06);
  --ui-ansc-fill: rgba(0, 0, 0, 0.06);
  --ui-ansc-fill-strong: rgba(0, 0, 0, 0.1);
  --ui-ansc-wash: rgba(0, 0, 0, 0.015);
  --ui-ansc-accent: rgba(0, 96, 226, 0.765);
  --ui-ansc-ok: #1e8a4f;
  --ui-ansc-shine: rgba(255, 255, 255, 0.82);
  --ui-ansc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-ansc-shadow-lit: 0 0 0 0.5px rgba(0, 0, 0, 0.18), 0 2px 6px -1px rgba(0, 0, 0, 0.08);
  --ui-ansc-shadow-pop: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 12px 28px -10px rgba(0, 0, 0, 0.16), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-ansc-fav-ring: 0 0 0 0.5px rgba(0, 0, 0, 0.1);
  --ui-ansc-stop-hover: #f7f7f8;
  --ui-ansc-focus: rgba(0, 96, 226, 0.7);
  --ui-ansc-ease: cubic-bezier(0.22, 1, 0.36, 1);

  position: relative;
  width: 100%;
  max-width: 640px;
  container-type: inline-size;
  font-family: "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-ansc-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.ui-ansc *,
.ui-ansc *::before,
.ui-ansc *::after {
  box-sizing: border-box;
}

:where(.dark, [data-theme="dark"]) .ui-ansc {
  --ui-ansc-card: #1c1c1e;
  --ui-ansc-ink: rgba(255, 255, 255, 0.9);
  --ui-ansc-strong: #ffffff;
  --ui-ansc-text: rgba(255, 255, 255, 0.62);
  --ui-ansc-muted: rgba(255, 255, 255, 0.46);
  --ui-ansc-faint: rgba(255, 255, 255, 0.28);
  --ui-ansc-icon: rgba(255, 255, 255, 0.5);
  --ui-ansc-line: rgba(255, 255, 255, 0.08);
  --ui-ansc-fill: rgba(255, 255, 255, 0.08);
  --ui-ansc-fill-strong: rgba(255, 255, 255, 0.13);
  --ui-ansc-wash: rgba(255, 255, 255, 0.025);
  --ui-ansc-accent: #4fb0fe;
  --ui-ansc-ok: #5fc88a;
  --ui-ansc-shine: #ffffff;
  --ui-ansc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
  --ui-ansc-shadow-lit: 0 0 0 0.5px rgba(255, 255, 255, 0.22), 0 2px 8px 0 rgba(0, 0, 0, 0.5);
  --ui-ansc-shadow-pop: 0 0 0 0.5px rgba(255, 255, 255, 0.12), 0 12px 28px -10px rgba(0, 0, 0, 0.6);
  --ui-ansc-fav-ring: 0 0 0 0.5px rgba(255, 255, 255, 0.14);
  --ui-ansc-stop-hover: #232326;
  --ui-ansc-focus: rgba(77, 141, 255, 0.8);
}

.ui-ansc__card {
  position: relative;
}

.ui-ansc[data-framed="true"] .ui-ansc__card {
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--ui-ansc-card);
  box-shadow: var(--ui-ansc-shadow);
  overflow: visible;
}

.ui-ansc__body {
  overflow: hidden;
  transition: height 360ms var(--ui-ansc-ease);
}

.ui-ansc__inner {
  padding: 0;
}

.ui-ansc[data-framed="true"] .ui-ansc__inner {
  padding: 20px 20px 16px;
}

.ui-ansc__question {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  color: var(--ui-ansc-strong);
}

.ui-ansc__sources {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ui-ansc__sources[data-more="true"] {
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
}

.ui-ansc__source {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  min-height: 77px;
  padding: 8px 10px 9px;
  border-radius: 8px;
  background: var(--ui-ansc-card);
  box-shadow: var(--ui-ansc-shadow);
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  transition: box-shadow 160ms ease, background-color 160ms ease, transform 140ms ease;
  animation: ui-ansc-card 460ms var(--ui-ansc-ease) both;
}

.ui-ansc__source:hover,
.ui-ansc__source[data-lit="true"] {
  box-shadow: var(--ui-ansc-shadow-lit);
  background: var(--ui-ansc-card);
}

.ui-ansc__source:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: 2px;
}

.ui-ansc__site {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-text);
}

.ui-ansc__favicon {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  overflow: hidden;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--ui-ansc-card);
  box-shadow: var(--ui-ansc-fav-ring);
}

.ui-ansc__favicon svg {
  width: 100%;
  height: 100%;
  display: block;
}

.ui-ansc__site-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-ansc__num {
  flex: none;
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.5px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-ansc-faint);
}

.ui-ansc__title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-ansc-strong);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ui-ansc__rest {
  justify-content: space-between;
  min-width: 52px;
  cursor: default;
}

.ui-ansc__rest-count {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-ansc-strong);
}

.ui-ansc__rest-count--narrow {
  display: none;
}

.ui-ansc__rest-label {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-muted);
}

.ui-ansc__label {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 16px 0 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-text);
}

.ui-ansc__mark {
  width: 16px;
  height: 16px;
  flex: none;
  display: block;
  fill: var(--ui-ansc-accent);
}

.ui-ansc[data-phase="reading"] .ui-ansc__mark-big,
.ui-ansc[data-phase="writing"] .ui-ansc__mark-big {
  transform-origin: 6.5px 7px;
  animation: ui-ansc-breathe 1.4s ease-in-out infinite;
}

.ui-ansc[data-phase="reading"] .ui-ansc__mark-small,
.ui-ansc[data-phase="writing"] .ui-ansc__mark-small {
  transform-origin: 12px 11.8px;
  animation: ui-ansc-twinkle 1.4s ease-in-out infinite;
}

.ui-ansc__shimmer {
  position: relative;
  display: inline-block;
  color: var(--ui-ansc-text);
  background: linear-gradient(
    90deg,
    var(--ui-ansc-muted) 0%,
    var(--ui-ansc-muted) 35%,
    var(--ui-ansc-strong) 50%,
    var(--ui-ansc-muted) 65%,
    var(--ui-ansc-muted) 100%
  );
  background-size: 240% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: ui-ansc-sweep 1.6s linear infinite;
}

.ui-ansc__answer {
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-ansc-ink);
}

.ui-ansc__answer p {
  margin: 0 0 8px;
}

.ui-ansc__answer p:last-child,
.ui-ansc__answer ul:last-child {
  margin-bottom: 0;
}

.ui-ansc__answer ul {
  margin: 0 0 8px;
  padding: 0 0 0 18px;
}

.ui-ansc__answer li {
  margin: 0 0 4px;
  padding-left: 2px;
}

.ui-ansc__answer li:last-child {
  margin-bottom: 0;
}

.ui-ansc__answer li::marker {
  color: var(--ui-ansc-faint);
}

.ui-ansc__w {
  animation: ui-ansc-word 420ms var(--ui-ansc-ease) both;
}

.ui-ansc__w[data-static="true"] {
  animation: none;
}

.ui-ansc__w[data-bold="true"] {
  font-weight: 500;
  color: var(--ui-ansc-strong);
}

.ui-ansc__caret {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 4px;
  vertical-align: 1px;
  border-radius: 1.5px;
  background: var(--ui-ansc-accent);
  animation: ui-ansc-pulse 1s ease-in-out infinite;
}

.ui-ansc__cite {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 18px;
  padding: 0 6px;
  margin: 0 1px 0 3px;
  border: 0;
  border-radius: var(--aui-radius-sm, 5px);
  background: var(--ui-ansc-fill);
  box-shadow: inset 0 0 0 0.5px var(--ui-ansc-line);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  color: var(--ui-ansc-text);
  vertical-align: 1px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
  animation: ui-ansc-chip 380ms var(--ui-ansc-ease) both;
}

.ui-ansc__cite[data-static="true"] {
  animation: none;
}

.ui-ansc__cite:hover,
.ui-ansc__cite[data-lit="true"],
.ui-ansc__cite[data-open="true"] {
  background: var(--ui-ansc-fill-strong);
  color: var(--ui-ansc-ink);
}

.ui-ansc__cite:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: 1px;
}

.ui-ansc__cite-more {
  color: var(--ui-ansc-muted);
  font-variant-numeric: tabular-nums;
}

.ui-ansc__pop {
  position: absolute;
  z-index: 20;
  width: 300px;
  max-width: calc(100% - 16px);
  padding: 4px;
  border-radius: 10px;
  background: var(--aui-overlay, var(--ui-ansc-card));
  box-shadow: var(--ui-ansc-shadow-pop);
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: ui-ansc-pop 200ms var(--ui-ansc-ease) both;
}

.ui-ansc__pop-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px 9px;
  border-radius: 6px;
  text-decoration: none;
  color: inherit;
  transition: background-color 120ms ease;
}

.ui-ansc__pop-item:hover {
  background: var(--ui-ansc-wash);
}

.ui-ansc__pop-item:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: -2px;
}

.ui-ansc__pop-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-muted);
}

.ui-ansc__pop-domain {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-ansc__pop-title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-ansc-strong);
}

.ui-ansc__pop-snippet {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-text);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ui-ansc__follow {
  margin-top: 16px;
  animation: ui-ansc-fade 320ms var(--ui-ansc-ease) both;
}

.ui-ansc__follow-label {
  padding-bottom: 4px;
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ui-ansc-muted);
}

.ui-ansc__follow-item {
  width: 100%;
  min-height: 32px;
  padding: 6px 0;
  border: 0;
  border-top: 0.5px solid var(--ui-ansc-line);
  background: transparent;
  color: var(--ui-ansc-ink);
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  transition: color 140ms ease;
}

.ui-ansc__follow-item:hover {
  color: var(--ui-ansc-strong);
}

.ui-ansc__follow-item svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--ui-ansc-faint);
  transition: transform 160ms var(--ui-ansc-ease), color 140ms ease;
}

.ui-ansc__follow-item:hover svg {
  color: var(--ui-ansc-text);
  transform: translateX(2px);
}

.ui-ansc__follow-item:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: -2px;
  border-radius: 4px;
}

.ui-ansc__foot {
  height: 44px;
  padding: 0 12px 0 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-top: 0.5px solid var(--ui-ansc-line);
}

.ui-ansc:not([data-framed="true"]) .ui-ansc__foot {
  margin-top: 12px;
  padding: 0;
}

.ui-ansc__actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  animation: ui-ansc-fade 260ms var(--ui-ansc-ease) both;
}

.ui-ansc__action {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-ansc-icon);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}

.ui-ansc__action:hover {
  background: var(--ui-ansc-fill);
  color: var(--ui-ansc-ink);
}

.ui-ansc__action[aria-pressed="true"] {
  background: var(--ui-ansc-fill);
  box-shadow: inset 0 0 0 0.5px var(--ui-ansc-line);
  color: var(--ui-ansc-strong);
}

.ui-ansc__action:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: 1px;
}

.ui-ansc__ok {
  color: var(--ui-ansc-ok);
}

.ui-ansc__status {
  margin-left: auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ansc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-ansc__stop {
  height: 28px;
  padding: 0 10px 0 8px;
  border: 0;
  border-radius: 6px;
  background: var(--ui-ansc-card);
  box-shadow: var(--ui-ansc-shadow);
  color: var(--ui-ansc-strong);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.ui-ansc__stop:hover {
  background: var(--ui-ansc-stop-hover);
}

.ui-ansc__stop:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: 2px;
}

.ui-ansc__stop-sq {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: currentColor;
  flex: none;
}

.ui-ansc__reasons {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 320ms var(--ui-ansc-ease), opacity 220ms ease;
}

.ui-ansc__reasons[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}

.ui-ansc__reasons-inner {
  overflow: hidden;
  min-height: 0;
}

.ui-ansc__reasons-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 12px 10px 12px;
  border-top: 0.5px solid var(--ui-ansc-line);
}

.ui-ansc:not([data-framed="true"]) .ui-ansc__reasons-row {
  padding: 8px 0 4px;
}

.ui-ansc__reason {
  min-height: 28px;
  padding: 4px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  box-shadow: inset 0 0 0 0.5px var(--ui-ansc-line);
  color: var(--ui-ansc-text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ui-ansc__reason:hover {
  background: var(--ui-ansc-fill);
  color: var(--ui-ansc-strong);
}

.ui-ansc__reason:focus-visible {
  outline: 2px solid var(--ui-ansc-focus);
  outline-offset: 1px;
}

.ui-ansc__sr {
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

@keyframes ui-ansc-word {
  from {
    opacity: 0;
    filter: blur(3px);
  }
  to {
    opacity: 1;
    filter: none;
  }
}

@keyframes ui-ansc-card {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ansc-chip {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ansc-fade {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ansc-pop {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ui-ansc-pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.35;
    transform: scale(0.82);
  }
}

@keyframes ui-ansc-sweep {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}

@keyframes ui-ansc-breathe {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(0.86);
  }
}

@keyframes ui-ansc-twinkle {
  0%, 100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  50% {
    opacity: 0.3;
    transform: scale(0.6) rotate(45deg);
  }
}

@container (max-width: 480px) {
  .ui-ansc__sources {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ui-ansc__sources[data-more-narrow="true"] {
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
  }
  .ui-ansc__source[data-third="true"] {
    display: none;
  }
  .ui-ansc__rest[data-rest-only-narrow="true"] {
    display: flex;
  }
  .ui-ansc__rest-count--wide {
    display: none;
  }
  .ui-ansc__rest-count--narrow {
    display: inline;
  }
  .ui-ansc__source[data-lit-narrow="true"] {
    box-shadow: var(--ui-ansc-shadow-lit);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ansc *,
  .ui-ansc *::before,
  .ui-ansc *::after {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .ui-ansc__shimmer {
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
          // Ensure trailing space before chip is visually clean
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

    // Re-attach punctuation immediately following a citation without leading space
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

function CleanSparkMark() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} className="ui-ansc__mark" aria-hidden="true">
      <path
        className="ui-ansc__mark-big"
        d="M6.5 2.2c.2 0 .36.14.4.33.53 2.6 1.4 3.48 4 4.02a.4.4 0 0 1 0 .79c-2.6.53-3.47 1.4-4 4a.4.4 0 0 1-.8 0c-.53-2.6-1.4-3.47-4-4a.4.4 0 0 1 0-.79c2.6-.54 3.47-1.42 4-4.02a.4.4 0 0 1 .4-.33Z"
      />
      <path
        className="ui-ansc__mark-small"
        d="M12 9.6c.12 0 .22.08.25.2.28 1.3.72 1.75 2.03 2.03a.25.25 0 0 1 0 .49c-1.31.28-1.75.72-2.03 2.03a.25.25 0 0 1-.5 0c-.28-1.31-.72-1.75-2.03-2.03a.25.25 0 0 1 0-.49c1.31-.28 1.75-.73 2.03-2.03a.25.25 0 0 1 .25-.2Z"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" aria-hidden="true">
      <path d="M10.85 7.65a.5.5 0 0 1 0 .7L7.2 12a.5.5 0 0 1-.7-.7L9.79 8 6.5 4.7a.5.5 0 1 1 .7-.7l3.65 3.65Z" />
    </svg>
  );
}

function CopySolidIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" aria-hidden="true">
      <path d="M5.5 2A1.5 1.5 0 0 0 4 3.5V4h5A3 3 0 0 1 12 7v5h.5a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 12.5 2h-7ZM3.5 5A1.5 1.5 0 0 0 2 6.5v6A1.5 1.5 0 0 0 3.5 14H9a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 9 5H3.5Z" />
    </svg>
  );
}

function CheckSolidIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="currentColor" className="ui-ansc__ok" aria-hidden="true">
      <path d="M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z" />
    </svg>
  );
}

function RegenerateIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.46-3.54M13 2.5v2.5h-2.5" />
    </svg>
  );
}

function ThumbSolidIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={16}
      height={16}
      fill="currentColor"
      style={down ? { transform: "scaleY(-1)" } : undefined}
      aria-hidden="true"
    >
      <path d="M4.5 7v6.5H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1.5Zm1 6.5h5.95a1.5 1.5 0 0 0 1.47-1.2l.86-4.3A1.5 1.5 0 0 0 12.31 6.2H9.5l.42-2.08A1.4 1.4 0 0 0 7.3 3.1L5.5 6.8v6.7Z" />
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

  // Bidirectional highlight & citation popover state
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

  // Reset when answer changes to a genuinely different text (or on Regenerate)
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

  // Reading -> Writing phase transition
  useEffect(() => {
    if (phase !== "reading") return;
    const timer = window.setTimeout(() => {
      setPhase("writing");
    }, 950);
    return () => window.clearTimeout(timer);
  }, [phase, runNonce]);

  // Writing word-by-word stream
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

  // Smooth body height glide via ResizeObserver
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

  // Close citation popover on Escape or outside click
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
      const popWidth = Math.min(300, Math.max(220, rootRect.width - 16));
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
            // Trim trailing space right before punctuation-only token or handle naturally
            return (
              <span
                key={`${blockKey}-w-${tok.index}`}
                className="ui-ansc__w"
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
              className="ui-ansc__cite"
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
              {extra > 0 && <span className="ui-ansc__cite-more">+{extra}</span>}
            </button>
          );
        })}
        {showCaretHere && <span className="ui-ansc__caret" aria-hidden="true" />}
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
      className={className ? `ui-ansc ${className}` : "ui-ansc"}
      data-framed={framed ? "true" : undefined}
      data-phase={phase}
    >
      <div className="ui-ansc__card">
        <div ref={bodyRef} className="ui-ansc__body">
          <div ref={innerRef} className="ui-ansc__inner">
            {question && <h3 className="ui-ansc__question">{question}</h3>}

            {sources.length > 0 && (
              <div
                className="ui-ansc__sources"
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
                      className="ui-ansc__source"
                      href={src.href}
                      target={src.href ? "_blank" : undefined}
                      rel={src.href ? "noopener noreferrer" : undefined}
                      data-third={i === 2 ? "true" : undefined}
                      data-lit={isLit ? "true" : undefined}
                      style={{ animationDelay: `${delayMs}ms` }}
                      onMouseEnter={() => setHoveredSource(num)}
                      onMouseLeave={() => setHoveredSource(null)}
                    >
                      <span className="ui-ansc__site">
                        <span className="ui-ansc__favicon">
                          {src.icon ?? <DefaultFavicon name={src.name} />}
                        </span>
                        <span className="ui-ansc__site-name">{src.name}</span>
                        <span className="ui-ansc__num">{num}</span>
                      </span>
                      <span className="ui-ansc__title">{src.title}</span>
                    </Tag>
                  );
                })}

                {restNarrowCount > 0 && (
                  <div
                    className="ui-ansc__source ui-ansc__rest"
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
                    <span className="ui-ansc__rest-count ui-ansc__rest-count--wide">
                      +{restWideCount}
                    </span>
                    <span className="ui-ansc__rest-count ui-ansc__rest-count--narrow">
                      +{restNarrowCount}
                    </span>
                    <span className="ui-ansc__rest-label">more</span>
                  </div>
                )}
              </div>
            )}

            <div className="ui-ansc__label">
              <CleanSparkMark />
              {phase === "done" ? (
                <span>{phaseLabelText}</span>
              ) : (
                <span className="ui-ansc__shimmer" data-text={phaseLabelText}>
                  {phaseLabelText}
                </span>
              )}
            </div>

            {phase !== "reading" && (
              <div
                className="ui-ansc__answer"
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
                    <span className="ui-ansc__caret" aria-hidden="true" />
                  </p>
                )}
              </div>
            )}

            {phase === "done" && followUps && followUps.length > 0 && (
              <div className="ui-ansc__follow">
                <div className="ui-ansc__follow-label">Related</div>
                {followUps.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ui-ansc__follow-item"
                    onClick={() => onFollowUp?.(q)}
                  >
                    <span>{q}</span>
                    <ChevronRightIcon />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="ui-ansc__foot">
          {phase === "done" ? (
            <>
              <div className="ui-ansc__actions">
                <button
                  type="button"
                  className="ui-ansc__action"
                  aria-label="Copy answer"
                  onClick={handleCopy}
                >
                  {copied ? <CheckSolidIcon /> : <CopySolidIcon />}
                </button>
                <button
                  type="button"
                  className="ui-ansc__action"
                  aria-label="Regenerate"
                  onClick={handleRegenerate}
                >
                  <RegenerateIcon />
                </button>
                <button
                  type="button"
                  className="ui-ansc__action"
                  aria-label="Good answer"
                  aria-pressed={feedback === "up"}
                  onClick={handleFeedbackUp}
                >
                  <ThumbSolidIcon />
                </button>
                <button
                  type="button"
                  className="ui-ansc__action"
                  aria-label="Bad answer"
                  aria-pressed={feedback === "down"}
                  onClick={handleFeedbackDown}
                >
                  <ThumbSolidIcon down />
                </button>
              </div>
              <span className="ui-ansc__status" aria-live="polite">
                {footerStatusText}
              </span>
            </>
          ) : (
            <button
              type="button"
              className="ui-ansc__stop"
              onClick={handleStop}
            >
              <span className="ui-ansc__stop-sq" aria-hidden="true" />
              <span>Stop</span>
            </button>
          )}
        </div>

        <div className="ui-ansc__reasons" data-open={reasonsOpen ? "true" : "false"}>
          <div className="ui-ansc__reasons-inner">
            <div className="ui-ansc__reasons-row">
              {feedbackReasons.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className="ui-ansc__reason"
                  tabIndex={reasonsOpen ? 0 : -1}
                  onClick={() => handlePickReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {openCite && (
        <div
          id={popId}
          role="tooltip"
          className="ui-ansc__pop"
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
                className="ui-ansc__pop-item"
                href={src.href}
                target={src.href ? "_blank" : undefined}
                rel={src.href ? "noopener noreferrer" : undefined}
              >
                <span className="ui-ansc__pop-meta">
                  <span className="ui-ansc__favicon">
                    {src.icon ?? <DefaultFavicon name={src.name} />}
                  </span>
                  <span className="ui-ansc__pop-domain">
                    {domainOf(src.href, src.name)}
                  </span>
                  <span className="ui-ansc__num">{num}</span>
                </span>
                <span className="ui-ansc__pop-title">{src.title}</span>
                {src.snippet && (
                  <p className="ui-ansc__pop-snippet">{src.snippet}</p>
                )}
              </Tag>
            );
          })}
        </div>
      )}

      <div className="ui-ansc__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default AIAnswer;
