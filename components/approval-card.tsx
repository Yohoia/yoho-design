/**
 * @component ApprovalCard (Classic)
 * @description An agent asks before it acts – risk badge, preview, Approve and Deny with shortcuts, a pausing countdown, and a smooth morph into a resolved row.
 */
import React, {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export type ApprovalRisk = "low" | "medium" | "high";
export type ApprovalStatus = "pending" | "approved" | "denied";
export type ApprovalActionsPlacement = "card" | "tray";

export interface ApprovalDetail {
  label: string;
  value: React.ReactNode;
}

export interface ApprovalCardHandle {
  approve: () => void;
  deny: () => void;
  reset: () => void;
}

export interface ApprovalCardProps {
  /** The action, e.g. "Send campaign email" – also the card's accessible name */
  title: string;
  /** One line of context below the title; truncates */
  description?: React.ReactNode;
  /** Tinted badge in the header (gray, amber, red); leave out to hide it */
  risk?: ApprovalRisk;
  /** Icon in the 32px header tile; SVGs get a 16px stroke style */
  icon?: React.ReactNode;
  /** Key-value rows in the preview panel */
  details?: ApprovalDetail[];
  /** Custom content above the details, e.g. recipients or a diff – children work the same */
  preview?: React.ReactNode;
  /** Used as the preview when preview isn't set */
  children?: React.ReactNode;
  /** Controlled status; setting it back to "pending" starts a fresh request */
  status?: ApprovalStatus;
  /** Starting status when uncontrolled */
  defaultStatus?: ApprovalStatus;
  /** Called on Approve or ⌘/Ctrl+Enter. Return a promise to show a spinner and lock the card; a rejection keeps it pending */
  onApprove?: (info: { always: boolean }) => void | Promise<unknown>;
  /** Called on Deny, Escape, or when the countdown runs out */
  onDeny?: (info: { reason: "user" | "timeout" }) => void;
  /** Shows an Edit button before Deny */
  onEdit?: () => void;
  /** Seconds until the request expires; shown as quiet countdown text next to the buttons, amber in the last 10 seconds, paused while hovered or focused */
  expiresIn?: number;
  /** Called when the countdown runs out, right before onDeny({ reason: "timeout" }) */
  onExpire?: () => void;
  /** Show the "Always allow this action" checkbox */
  allowAlways?: boolean;
  /** Label of the checkbox */
  alwaysLabel?: string;
  /** Primary button label */
  approveLabel?: string;
  /** Quiet button label */
  denyLabel?: string;
  /** Edit button label */
  editLabel?: string;
  /** Show the ⌘↵ / Esc hints on the buttons – the shortcuts work either way */
  shortcuts?: boolean;
  /** Small label on the gray tray above the card, e.g. "Step 4 · gmail.send" */
  label?: React.ReactNode;
  /** Where the buttons sit: on a gray tray below the card (Classic default) or inside the white card */
  actions?: ApprovalActionsPlacement;
  /** Extra class on the root */
  className?: string;
  /** Optional imperative handle for demo/orchestrator triggers */
  ref?: React.Ref<ApprovalCardHandle>;
}

const STYLE_ID = "ui-ap-styles";

const CSS = `
.ui-ap {
  --ui-ap-tray: var(--aui-subtle, #f0f0f0);
  --ui-ap-bg: var(--aui-surface, #ffffff);
  --ui-ap-ink: var(--aui-ink, #171717);
  --ui-ap-text: var(--aui-muted, #6b6b6b);
  --ui-ap-muted: var(--aui-muted, #8a8a8a);
  --ui-ap-line: var(--aui-border, #ececec);
  --ui-ap-soft: #fafafa;
  --ui-ap-tile: #f4f4f4;
  --ui-ap-hover: #e4e4e5;
  --ui-ap-primary: var(--aui-primary, #171717);
  --ui-ap-primary-hover: #2e2e2e;
  --ui-ap-primary-ink: var(--aui-on-primary, #ffffff);
  --ui-ap-primary-kbd: rgba(255, 255, 255, 0.14);
  --ui-ap-primary-kbd-ink: rgba(255, 255, 255, 0.72);
  --ui-ap-kbd: rgba(0, 0, 0, 0.055);
  --ui-ap-box: var(--aui-border-strong, #d4d4d4);
  --ui-ap-box-hover: #b5b5b5;
  --ui-ap-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-ap-timer-low: var(--aui-warning, #b25e00);
  --ui-ap-low-bg: #f2f2f2;
  --ui-ap-low-ink: #6b6b6b;
  --ui-ap-med-bg: #fbf5e2;
  --ui-ap-med-ink: #8f6c00;
  --ui-ap-high-bg: #fdedeb;
  --ui-ap-high-ink: var(--aui-danger, #c4320a);
  --ui-ap-ok-bg: #e9f6ee;
  --ui-ap-ok-ink: var(--aui-success, #1e8a4f);
  --ui-ap-no-bg: #f2f2f2;
  --ui-ap-no-ink: #6b6b6b;
  --ui-ap-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  position: relative;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  container-type: inline-size;
  padding: 4px;
  border-radius: calc(var(--aui-radius-lg, 16px) + 4px);
  background: var(--ui-ap-tray);
  color: var(--ui-ap-text);
  font-family: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  line-height: 1.45;
  letter-spacing: -0.006em;
  text-align: left;
  -webkit-font-smoothing: antialiased;
  transition: height 520ms var(--ui-ap-ease);
}
.ui-ap *, .ui-ap *::before, .ui-ap *::after { box-sizing: border-box; }
.ui-ap__card {
  position: relative;
  border-radius: var(--aui-radius-lg, 16px);
  background: var(--ui-ap-bg);
  box-shadow: var(--aui-shadow-card, 0 0 0 1px var(--ui-ap-line), 0 1px 2px rgba(0, 0, 0, 0.04));
}
.ui-ap__pending > .ui-ap__card { padding: 16px; }
.ui-ap__pending[data-leaving] {
  position: absolute;
  top: 4px;
  left: 4px;
  right: 4px;
  pointer-events: none;
  animation: ui-ap-out 280ms var(--ui-ap-ease) both;
}
.ui-ap__pending[data-entering] {
  animation: ui-ap-in 420ms var(--ui-ap-ease) 80ms both;
}
.ui-ap[data-busy] .ui-ap__pending { pointer-events: none; }
.ui-ap__head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
}
.ui-ap__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--ui-ap-tile);
  box-shadow: inset 0 0 0 1px var(--ui-ap-line);
  color: var(--ui-ap-ink);
}
.ui-ap__icon svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ui-ap__titles { min-width: 0; padding-top: 1px; }
.ui-ap__title {
  margin: 0;
  overflow: hidden;
  color: var(--ui-ap-ink);
  font-size: 14px;
  font-weight: 550;
  line-height: 20px;
  letter-spacing: -0.011em;
  text-align: start;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-ap__desc {
  margin: 1px 0 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  text-align: start;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-ap__risk {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  margin-top: 1px;
  padding: 0 9px 0 8px;
  border-radius: 999px;
  background: var(--ui-ap-low-bg);
  color: var(--ui-ap-low-ink);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}
.ui-ap__risk-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.8;
}
.ui-ap__risk-word { white-space: pre; }
.ui-ap__risk[data-risk="medium"] { background: var(--ui-ap-med-bg); color: var(--ui-ap-med-ink); }
.ui-ap__risk[data-risk="high"] { background: var(--ui-ap-high-bg); color: var(--ui-ap-high-ink); }
.ui-ap__preview {
  display: grid;
  gap: 12px;
  max-height: 360px;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin-top: 14px;
  padding: 12px;
  border-radius: calc(var(--aui-radius-lg, 16px) - 6px);
  background: var(--ui-ap-soft);
  box-shadow: inset 0 0 0 1px var(--ui-ap-line);
}
.ui-ap__custom { min-width: 0; }
.ui-ap__custom + .ui-ap__details {
  padding-top: 12px;
  border-top: 1px solid var(--ui-ap-line);
}
.ui-ap__details {
  display: grid;
  grid-template-columns: fit-content(min(40%, 180px)) minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
}
.ui-ap__detail { display: contents; }
.ui-ap__detail dt {
  min-width: 0;
  overflow: hidden;
  color: var(--ui-ap-muted);
  overflow-wrap: normal;
  text-overflow: ellipsis;
}
.ui-ap__detail dd {
  min-width: 0;
  margin: 0;
  overflow-x: auto;
  color: var(--ui-ap-ink);
  text-align: start;
  overflow-wrap: anywhere;
}
.ui-ap__always {
  display: flex;
  width: fit-content;
  max-width: 100%;
  margin-top: 14px;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  cursor: pointer;
  user-select: none;
}
.ui-ap__always-label { min-width: 0; overflow-wrap: anywhere; }
.ui-ap__box {
  position: relative;
  display: grid;
  flex: none;
  margin-top: 1.5px;
  width: 16px;
  height: 16px;
}
.ui-ap__box input {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  margin: 0;
  border-radius: 5px;
  background: var(--ui-ap-bg);
  box-shadow: inset 0 0 0 1px var(--ui-ap-box);
  cursor: pointer;
  transition: background-color 160ms ease, box-shadow 160ms ease;
}
.ui-ap__box input:hover { box-shadow: inset 0 0 0 1px var(--ui-ap-box-hover); }
.ui-ap__box input:checked {
  background: var(--ui-ap-primary);
  box-shadow: inset 0 0 0 1px var(--ui-ap-primary);
}
.ui-ap__box input:focus-visible { outline: 2px solid var(--ui-ap-focus); outline-offset: 2px; }
.ui-ap__box svg {
  position: absolute;
  inset: 0;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: var(--ui-ap-primary-ink);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 160ms ease, transform 260ms var(--ui-ap-ease);
  pointer-events: none;
}
.ui-ap__box input:checked + svg { opacity: 1; transform: none; }
.ui-ap__label {
  overflow: hidden;
  padding: 6px 8px 4px;
  color: var(--ui-ap-muted);
  font-size: 12.5px;
  line-height: 16px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-ap[data-label] .ui-ap__pending[data-leaving] { top: 30px; }
.ui-ap[data-actions="card"] {
  padding: 0;
  border-radius: var(--aui-radius-lg, 16px);
  background: transparent;
}
.ui-ap[data-actions="card"] .ui-ap__pending[data-leaving] { top: 0; left: 0; right: 0; }
.ui-ap__card > .ui-ap__foot { min-height: 0; margin-top: 14px; padding: 0; }
.ui-ap__card > .ui-ap__foot .ui-ap__always { margin-top: 0; }
.ui-ap__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  min-height: 44px;
  padding: 6px 2px 2px 10px;
}
.ui-ap__expires {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--ui-ap-muted);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition: color 300ms ease;
}
.ui-ap__expires svg {
  width: 14px;
  height: 14px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ui-ap__expires[data-low] { color: var(--ui-ap-timer-low); }
.ui-ap__actions {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
  margin-left: auto;
}
.ui-ap__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--aui-radius, 10px);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 160ms ease, box-shadow 160ms ease, transform 160ms var(--ui-ap-ease), opacity 160ms ease;
}
.ui-ap__btn:active,
.ui-ap__btn[data-pressed] { transform: scale(0.97); }
.ui-ap__btn:focus-visible { outline: 2px solid var(--ui-ap-focus); outline-offset: 2px; }
.ui-ap__btn--primary {
  padding-right: 8px;
  background: var(--ui-ap-primary);
  color: var(--ui-ap-primary-ink);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
}
.ui-ap__btn--primary:hover,
.ui-ap__btn--primary[data-pressed] { background: var(--ui-ap-primary-hover); }
.ui-ap__btn--quiet {
  padding-right: 8px;
  background: transparent;
  color: var(--ui-ap-ink);
}
.ui-ap__btn--quiet:hover,
.ui-ap__btn--quiet[data-pressed] { background: var(--ui-ap-hover); }
.ui-ap__btn--ghost { background: transparent; color: var(--ui-ap-text); }
.ui-ap__btn--ghost:hover { background: var(--ui-ap-hover); color: var(--ui-ap-ink); }
.ui-ap[data-busy] .ui-ap__btn:not(.ui-ap__approve),
.ui-ap[data-busy] .ui-ap__always { opacity: 0.5; }
.ui-ap[data-busy] .ui-ap__approve { cursor: progress; }
.ui-ap__kbd {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: calc(var(--aui-radius-sm, 7px) - 1px);
  background: var(--ui-ap-kbd);
  color: var(--ui-ap-muted);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}
.ui-ap__btn--primary .ui-ap__kbd {
  background: var(--ui-ap-primary-kbd);
  color: var(--ui-ap-primary-kbd-ink);
}
.ui-ap__spinner {
  width: 20px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-dasharray: 26 38;
  transform-origin: 50% 50%;
  animation: ui-ap-spin 800ms linear infinite;
}
.ui-ap__resolved {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 12px 14px;
  outline: none;
  animation: ui-ap-in 420ms var(--ui-ap-ease) 120ms both;
}
.ui-ap__resolved:focus-visible { outline: 2px solid var(--ui-ap-focus); outline-offset: -2px; }
.ui-ap__mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--ui-ap-ok-bg);
  color: var(--ui-ap-ok-ink);
  animation: ui-ap-pop 460ms var(--ui-ap-ease) 140ms both;
}
.ui-ap__resolved[data-status="denied"] .ui-ap__mark {
  background: var(--ui-ap-no-bg);
  color: var(--ui-ap-no-ink);
}
.ui-ap__mark svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ui-ap__mark path {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: ui-ap-draw 420ms var(--ui-ap-ease) 300ms forwards;
}
.ui-ap__row-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--ui-ap-ink);
  font-size: 13.5px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-ap__row-status {
  flex: none;
  color: var(--ui-ap-muted);
  white-space: nowrap;
}
.ui-ap__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
@container (max-width: 400px) {
  .ui-ap__actions { flex: 1 1 100%; margin-left: 0; }
  .ui-ap__foot { padding-left: 2px; }
  .ui-ap__expires { padding-left: 8px; }
  .ui-ap__actions .ui-ap__btn { flex: 1 1 0; padding: 0 10px; }
  .ui-ap__kbd { display: none; }
}
@container (max-width: 340px) {
  .ui-ap__pending > .ui-ap__card { padding: 14px; }
  .ui-ap__head { gap: 10px; }
  .ui-ap__risk-word { display: none; }
  .ui-ap__row-time { display: none; }
  .ui-ap__details { column-gap: 12px; }
}
@media (hover: none) {
  .ui-ap__kbd { display: none; }
}
@keyframes ui-ap-out {
  to { opacity: 0; transform: translateY(-6px) scale(0.985); filter: blur(2px); }
}
@keyframes ui-ap-in {
  from { opacity: 0; transform: translateY(4px); filter: blur(2px); }
  to { opacity: 1; transform: none; filter: none; }
}
@keyframes ui-ap-pop {
  from { opacity: 0; transform: scale(0.5); }
  to { opacity: 1; transform: none; }
}
@keyframes ui-ap-draw {
  to { stroke-dashoffset: 0; }
}
@keyframes ui-ap-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .ui-ap, .ui-ap *, .ui-ap *::before, .ui-ap *::after {
    animation-duration: 1ms !important;
    animation-delay: 0ms !important;
    transition-duration: 1ms !important;
  }
  .ui-ap__spinner { animation: ui-ap-spin 1.6s linear infinite !important; }
  .ui-ap__mark path { stroke-dashoffset: 0; }
}
:where(.dark, [data-theme="dark"]) .ui-ap {
  --ui-ap-tray: var(--aui-subtle, #111113);
  --ui-ap-bg: var(--aui-surface, #19191b);
  --ui-ap-ink: var(--aui-ink, #ededed);
  --ui-ap-text: var(--aui-muted, #a1a1a1);
  --ui-ap-muted: var(--aui-muted, #8b8b92);
  --ui-ap-line: var(--aui-border, #2a2a2e);
  --ui-ap-soft: #1f1f22;
  --ui-ap-tile: #1f1f22;
  --ui-ap-hover: #222225;
  --ui-ap-primary: var(--aui-primary, #ededed);
  --ui-ap-primary-hover: #ffffff;
  --ui-ap-primary-ink: var(--aui-on-primary, #19191b);
  --ui-ap-primary-kbd: rgba(0, 0, 0, 0.08);
  --ui-ap-primary-kbd-ink: rgba(25, 25, 27, 0.6);
  --ui-ap-kbd: rgba(255, 255, 255, 0.07);
  --ui-ap-box: var(--aui-border-strong, rgba(255, 255, 255, 0.2));
  --ui-ap-box-hover: rgba(255, 255, 255, 0.32);
  --ui-ap-focus: var(--aui-focus, rgba(77, 141, 255, 0.8));
  --ui-ap-timer-low: var(--aui-amber, #e6c24d);
  --ui-ap-low-bg: rgba(255, 255, 255, 0.07);
  --ui-ap-low-ink: #a1a1a1;
  --ui-ap-med-bg: color-mix(in srgb, var(--aui-amber, #e6c24d) 12%, transparent);
  --ui-ap-med-ink: var(--aui-amber, #e6c24d);
  --ui-ap-high-bg: color-mix(in srgb, var(--aui-red, #ff6b5f) 12%, transparent);
  --ui-ap-high-ink: var(--aui-danger, #ff8a7a);
  --ui-ap-ok-bg: color-mix(in srgb, var(--aui-green, #7dcf9f) 13%, transparent);
  --ui-ap-ok-ink: var(--aui-green, #5fc88a);
  --ui-ap-no-bg: rgba(255, 255, 255, 0.07);
  --ui-ap-no-ink: #a1a1a1;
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

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return true;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? `0${rem}` : rem}`;
}

function riskLabel(risk: ApprovalRisk): string {
  if (risk === "high") return "High";
  if (risk === "medium") return "Medium";
  return "Low";
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 5 6.5v5.2c0 4.3 3 7.8 7 8.8 4-1 7-4.5 7-8.8V6.5l-7-3Z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx={8} cy={8} r={6} />
      <path d="M8 4.8V8l2.2 1.4" />
    </svg>
  );
}

function CheckboxTick() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 8.3 6.8 11 12 5.2" />
    </svg>
  );
}

function ApprovedMarkIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4.2 8.4 6.9 11 11.8 5.6" pathLength={1} />
    </svg>
  );
}

function DeniedMarkIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5.2 5.2 10.8 10.8M10.8 5.2 5.2 10.8" pathLength={1} />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg className="ui-ap__spinner" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx={8} cy={8} r={5.5} />
    </svg>
  );
}

export function ApprovalCard({
  title,
  description,
  risk,
  icon,
  details,
  preview,
  children,
  status: controlledStatus,
  defaultStatus = "pending",
  onApprove,
  onDeny,
  onEdit,
  expiresIn,
  onExpire,
  allowAlways = true,
  alwaysLabel = "Always allow this action",
  approveLabel = "Approve",
  denyLabel = "Deny",
  editLabel = "Edit",
  shortcuts = true,
  label,
  actions = "tray",
  className,
  ref,
}: ApprovalCardProps) {
  ensureStyles();

  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const expId = `${uid}-exp`;

  const rootRef = useRef<HTMLDivElement>(null);
  const resolvedRef = useRef<HTMLDivElement>(null);
  const lastHeightRef = useRef<number | null>(null);
  const morphTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const [uncontrolledStatus, setUncontrolledStatus] = useState<ApprovalStatus>(defaultStatus);
  const status = controlledStatus ?? uncontrolledStatus;

  const [always, setAlways] = useState(false);
  const [resolvedAlways, setResolvedAlways] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState<"approve" | "deny" | null>(null);
  const [leavingPending, setLeavingPending] = useState(false);
  const [enteringPending, setEnteringPending] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [remaining, setRemaining] = useState<number | null>(() =>
    typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0 ? Math.ceil(expiresIn) : null,
  );
  const [paused, setPaused] = useState(false);

  const prevStatusRef = useRef<ApprovalStatus>(status);
  const alwaysRef = useRef(always);
  alwaysRef.current = always;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (morphTimerRef.current !== null) window.clearTimeout(morphTimerRef.current);
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (status === "pending") {
      if (typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0) {
        setRemaining(Math.ceil(expiresIn));
      } else {
        setRemaining(null);
      }
    }
  }, [expiresIn, status]);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (prevStatusRef.current === status) {
      lastHeightRef.current = el.getBoundingClientRect().height;
      return;
    }

    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = status;

    const fromH = lastHeightRef.current ?? el.getBoundingClientRect().height;
    const focusWasInside = Boolean(
      typeof document !== "undefined" &&
        document.activeElement &&
        el.contains(document.activeElement),
    );

    if (prevStatus === "pending" && status !== "pending") {
      setLeavingPending(true);
      setEnteringPending(false);
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setLeavingPending(false);
      }, 310);

      el.style.height = "auto";
      const cardEl = el.querySelector(".ui-ap__resolved") as HTMLElement | null;
      const padV = actions === "tray" ? 8 : 0;
      const labelEl = el.querySelector(".ui-ap__label") as HTMLElement | null;
      const labelH = labelEl ? labelEl.getBoundingClientRect().height : 0;
      const targetH = (cardEl ? cardEl.getBoundingClientRect().height : 48) + padV + labelH;

      el.style.height = `${fromH}px`;
      void el.offsetHeight;
      el.style.height = `${targetH}px`;

      if (morphTimerRef.current !== null) window.clearTimeout(morphTimerRef.current);
      morphTimerRef.current = window.setTimeout(() => {
        if (el) {
          el.style.height = "";
          lastHeightRef.current = el.getBoundingClientRect().height;
        }
      }, 540);

      if (focusWasInside) {
        requestAnimationFrame(() => resolvedRef.current?.focus());
      }
    } else if (prevStatus !== "pending" && status === "pending") {
      setLeavingPending(false);
      setEnteringPending(true);
      setBusy(false);
      setAlways(false);
      setResolvedAlways(false);

      el.style.height = "auto";
      const targetH = el.getBoundingClientRect().height;
      el.style.height = `${fromH}px`;
      void el.offsetHeight;
      el.style.height = `${targetH}px`;

      if (morphTimerRef.current !== null) window.clearTimeout(morphTimerRef.current);
      morphTimerRef.current = window.setTimeout(() => {
        if (el) {
          el.style.height = "";
          lastHeightRef.current = el.getBoundingClientRect().height;
        }
        if (mountedRef.current) setEnteringPending(false);
      }, 540);
    }
  }, [status, actions]);

  const setStatusSafe = useCallback(
    (next: ApprovalStatus) => {
      if (controlledStatus === undefined) {
        setUncontrolledStatus(next);
      }
    },
    [controlledStatus],
  );

  const triggerApprove = useCallback(
    async (visualPress = false) => {
      if (statusRef.current !== "pending" || busyRef.current) return;
      if (visualPress) {
        setPressed("approve");
        if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
        await new Promise<void>((resolve) => {
          pressTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current) setPressed(null);
            resolve();
          }, 260);
        });
        if (!mountedRef.current || statusRef.current !== "pending") return;
      }

      const useAlways = allowAlways && alwaysRef.current;
      try {
        const res = onApprove?.({ always: useAlways });
        if (res && typeof (res as Promise<unknown>).then === "function") {
          setBusy(true);
          await res;
          if (!mountedRef.current) return;
          setBusy(false);
        }
        setResolvedAlways(useAlways);
        setAnnouncement(`Approved: ${title}`);
        setStatusSafe("approved");
      } catch {
        if (mountedRef.current) {
          setBusy(false);
        }
      }
    },
    [allowAlways, onApprove, setStatusSafe, title],
  );

  const triggerDeny = useCallback(
    (reason: "user" | "timeout" = "user", visualPress = false) => {
      if (statusRef.current !== "pending" || busyRef.current) return;
      const run = () => {
        if (!mountedRef.current || statusRef.current !== "pending") return;
        if (reason === "timeout") {
          onExpire?.();
        }
        onDeny?.({ reason });
        setResolvedAlways(false);
        setAnnouncement(`Denied: ${title}`);
        setStatusSafe("denied");
      };
      if (visualPress) {
        setPressed("deny");
        if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
        pressTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setPressed(null);
          run();
        }, 200);
      } else {
        run();
      }
    },
    [onDeny, onExpire, setStatusSafe, title],
  );

  useImperativeHandle(
    ref,
    () => ({
      approve: () => {
        void triggerApprove(true);
      },
      deny: () => triggerDeny("user", true),
      reset: () => {
        setBusy(false);
        setPressed(null);
        setAlways(false);
        setResolvedAlways(false);
        setStatusSafe("pending");
      },
    }),
    [triggerApprove, triggerDeny, setStatusSafe],
  );

  useEffect(() => {
    if (status !== "pending" || remaining === null || paused || busy) return;
    if (remaining <= 0) {
      triggerDeny("timeout", false);
      return;
    }
    const id = window.setTimeout(() => {
      setRemaining((r) => (r === null ? null : Math.max(0, r - 1)));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [status, remaining, paused, busy, triggerDeny]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (status !== "pending" || busy) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void triggerApprove(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      triggerDeny("user", true);
    }
  };

  const previewNode = preview !== undefined ? preview : children;
  const hasPreview = Boolean(previewNode) || Boolean(details && details.length > 0);
  const mac = isMacPlatform();
  const approveHint = mac ? "⌘↵" : "Ctrl↵";
  const showFooterInCard = actions === "card";

  const describedBy = [
    description ? descId : null,
    remaining !== null && status === "pending" ? expId : null,
  ]
    .filter(Boolean)
    .join(" ") || undefined;

  const renderAlwaysCheckbox = () =>
    allowAlways ? (
      <label className="ui-ap__always">
        <span className="ui-ap__box">
          <input
            type="checkbox"
            checked={always}
            disabled={busy}
            onChange={(e) => setAlways(e.target.checked)}
          />
          <CheckboxTick />
        </span>
        <span className="ui-ap__always-label">{alwaysLabel}</span>
      </label>
    ) : null;

  const renderFooter = (inCard: boolean) => (
    <div className="ui-ap__foot">
      {inCard ? (
        remaining !== null ? (
          <span className="ui-ap__expires" data-low={remaining <= 10 ? "" : undefined} aria-hidden="true">
            <ClockIcon />
            <span>Expires in {formatCountdown(remaining)}</span>
          </span>
        ) : (
          renderAlwaysCheckbox()
        )
      ) : (
        remaining !== null && (
          <span className="ui-ap__expires" data-low={remaining <= 10 ? "" : undefined} aria-hidden="true">
            <ClockIcon />
            <span>Expires in {formatCountdown(remaining)}</span>
          </span>
        )
      )}

      <div className="ui-ap__actions">
        {onEdit && (
          <button
            type="button"
            className="ui-ap__btn ui-ap__btn--ghost"
            aria-disabled={busy || undefined}
            onClick={() => !busy && onEdit()}
          >
            {editLabel}
          </button>
        )}
        <button
          type="button"
          className="ui-ap__btn ui-ap__btn--quiet ui-ap__deny"
          aria-keyshortcuts="Escape"
          aria-disabled={busy || undefined}
          data-pressed={pressed === "deny" ? "" : undefined}
          onClick={() => triggerDeny("user", false)}
        >
          {denyLabel}
          {shortcuts && (
            <kbd className="ui-ap__kbd" aria-hidden="true">
              Esc
            </kbd>
          )}
        </button>
        <button
          type="button"
          className="ui-ap__btn ui-ap__btn--primary ui-ap__approve"
          aria-keyshortcuts="Meta+Enter Control+Enter"
          aria-disabled={busy || undefined}
          data-pressed={pressed === "approve" ? "" : undefined}
          onClick={() => void triggerApprove(false)}
        >
          {approveLabel}
          {busy ? (
            <SpinnerIcon />
          ) : (
            shortcuts && (
              <kbd className="ui-ap__kbd" aria-hidden="true">
                {approveHint}
              </kbd>
            )
          )}
        </button>
      </div>
    </div>
  );

  const renderPendingBlock = (leaving: boolean) => (
    <div
      className="ui-ap__pending"
      data-leaving={leaving ? "" : undefined}
      data-entering={!leaving && enteringPending ? "" : undefined}
      aria-hidden={leaving ? "true" : undefined}
    >
      <div className="ui-ap__card">
        <div className="ui-ap__head">
          <span className="ui-ap__icon" aria-hidden="true">
            {icon ?? <ShieldIcon />}
          </span>
          <div className="ui-ap__titles">
            <h3 className="ui-ap__title" dir="auto" title={title} id={leaving ? undefined : titleId}>
              {title}
            </h3>
            {description && (
              <p
                className="ui-ap__desc"
                dir="auto"
                title={typeof description === "string" ? description : undefined}
                id={leaving ? undefined : descId}
              >
                {description}
              </p>
            )}
          </div>
          {risk && (
            <span className="ui-ap__risk" data-risk={risk}>
              <span className="ui-ap__risk-dot" aria-hidden="true" />
              {riskLabel(risk)}
              <span className="ui-ap__risk-word"> risk</span>
            </span>
          )}
        </div>

        {hasPreview && (
          <div className="ui-ap__preview">
            {previewNode && <div className="ui-ap__custom">{previewNode}</div>}
            {details && details.length > 0 && (
              <dl className="ui-ap__details">
                {details.map((d, i) => (
                  <div key={`${d.label}-${i}`} className="ui-ap__detail">
                    <dt dir="auto" title={d.label}>
                      {d.label}
                    </dt>
                    <dd dir="auto">{d.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}

        {(!showFooterInCard || remaining !== null) && renderAlwaysCheckbox()}
        {showFooterInCard && renderFooter(true)}
      </div>

      {!showFooterInCard && renderFooter(false)}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={className ? `ui-ap ${className}` : "ui-ap"}
      role="group"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      aria-busy={busy || undefined}
      data-status={status}
      data-actions={actions}
      data-busy={busy ? "" : undefined}
      data-label={label ? "" : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {label && <div className="ui-ap__label">{label}</div>}

      {(status === "pending" || leavingPending) && renderPendingBlock(status !== "pending")}

      {status !== "pending" && (
        <div
          ref={resolvedRef}
          className="ui-ap__card ui-ap__resolved"
          data-status={status}
          tabIndex={-1}
        >
          <span className="ui-ap__mark" aria-hidden="true">
            {status === "approved" ? <ApprovedMarkIcon /> : <DeniedMarkIcon />}
          </span>
          <span className="ui-ap__row-title" dir="auto" title={title} id={titleId}>
            {title}
          </span>
          <span className="ui-ap__row-status">
            {status === "approved" ? "Approved" : "Denied"}
            {status === "approved" && resolvedAlways && (
              <span className="ui-ap__row-extra"> · Always</span>
            )}
            <span className="ui-ap__row-time"> · just now</span>
          </span>
        </div>
      )}

      {remaining !== null && status === "pending" && (
        <span id={expId} className="ui-ap__sr">
          Expires in {remaining} {remaining === 1 ? "second" : "seconds"} unless approved. Countdown pauses while focused or hovered.
        </span>
      )}

      <span className="ui-ap__sr" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}

export default ApprovalCard;
