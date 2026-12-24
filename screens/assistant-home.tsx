/**
 * @component AssistantHome
 * @description AI assistant start page: greeting, prompt box with tools, connected apps and suggestions.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from "react";

export interface AssistantHomeUser {
  name: string;
  email?: string;
  avatar?: string;
}

export interface AssistantHomeProps {
  /** Called with the label of a sidebar item or project */
  onNavigate?: (label: string) => void;
  /** Workspace name in the sidebar */
  workspace?: string;
  /** Account at the bottom of the sidebar */
  user?: AssistantHomeUser;
  /** While your data loads: quick prompts and tray app logos show gray placeholders */
  loading?: boolean;
  /** Layout framing: "inset" (default) or "flat" */
  layout?: "inset" | "flat";
  /** Extra class on the root */
  className?: string;
}

interface SidebarChat {
  id: string;
  title: string;
  pinned?: boolean;
  folderId?: string;
  unread?: boolean;
}

type ActiveView = "start" | "folders" | "integrations" | "thread" | "members" | "billing" | "profile";

interface SidebarFolder {
  id: string;
  name: string;
  scope: "Shared" | "Private";
  fileCount: number;
}

interface FolderFileItem {
  id: string;
  folderId: string;
  name: string;
  type: "PDF" | "XLS" | "DOC";
  updated: string;
  tabKind: WorkspaceTabKind;
  tabTitle: string;
}

interface TemplateItem {
  id: string;
  title: string;
  badge: "PDF" | "XLS" | "DOC";
  kindLabel: "PDF" | "Spreadsheet" | "Document";
  owner: string;
  scope: "Shared" | "Private";
  mine: boolean;
  tabKind: WorkspaceTabKind;
  tabTitle: string;
}

interface IntegrationItem {
  id: string;
  name: string;
  desc: string;
  category: "Popular" | "Google" | "Communication";
  overflow?: boolean;
  color: string;
  mark: string;
}

interface PresetThread {
  intro?: string;
  agents?: { name: string; status: "done" | "working"; detail: string }[];
  turns: ChatTurn[];
  openBrief?: boolean;
  suggestedArtifact?: { kind: WorkspaceTabKind; title: string; label: string };
}

interface NewsItem {
  id: string;
  title: string;
}

interface GuideTask {
  id: string;
  label: string;
  done?: boolean;
}

interface GuideGroup {
  id: string;
  title: string;
  tasks: GuideTask[];
}

interface ChatTurn {
  id: string;
  userText: string;
  thinkingDone: boolean;
  thinkingOpen: boolean;
  thinkingDuration: string;
  steps: string[];
  activeStep: number;
  fullParagraphs: string[];
  shownWords: number;
}

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

type WorkspaceTabKind =
  | "new"
  | "brief-summer"
  | "doc-checklist"
  | "doc-tokens"
  | "doc-paper"
  | "sheet-budget"
  | "tool-terminal"
  | "tool-browser"
  | "tool-notes";

interface WorkspaceTab {
  id: string;
  kind: WorkspaceTabKind;
  title: string;
  meta?: string;
}

interface CmdItem {
  id: string;
  group: "Suggestions" | "Share" | "General" | "Go to";
  title: string;
  hint?: string;
  kbd?: string[];
  icon: string;
}

const STYLE_ID = "ui-assistant-home-styles";

const CSS = `
.ui-as {
  --tray: #f4f4f4;
  --card: var(--aui-surface, #ffffff);
  --page: var(--aui-subtle, #f8f8f8);
  --side-tint: var(--aui-subtle, #fcfcfc);
  --panel: var(--aui-surface, #ffffff);
  --radius-panel: calc(var(--aui-radius-lg, 10px) + 2px);
  --frame-gap: 8px;
  --as-head-h: 48px;
  --as-head-edge: 1px;
  --line: var(--aui-border, rgba(0, 0, 0, 0.06));
  --line-soft: var(--aui-border, rgba(0, 0, 0, 0.04));
  --strong: var(--aui-ink, #000000);
  --ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --faint: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --placeholder: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --chip: var(--aui-subtle, rgba(0, 0, 0, 0.04));
  --chip-hover: rgba(0, 0, 0, 0.06);
  --hover: rgba(0, 0, 0, 0.03);
  --accent: var(--aui-info, #0070d6);
  --ui-as-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --button: var(--aui-primary, rgba(0, 0, 0, 0.88));
  --button-hover: rgba(0, 0, 0, 0.78);
  --accent-soft: rgba(0, 96, 226, 0.08);
  --shadow: 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --card-shadow: var(--aui-shadow-card, 0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.06)), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  --card-shadow-hover: 0 0 0 0.5px var(--aui-border-strong, rgba(0, 0, 0, 0.1)), 0 2px 6px -1px rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --frame: rgba(0, 0, 0, 0.02);
  --line-strong: var(--aui-border-strong, rgba(0, 0, 0, 0.1));
  --edge-active: var(--aui-border-strong, rgba(0, 0, 0, 0.14));
  --subtle: var(--aui-subtle, #fafafa);
  --disabled: #dcdcdc;
  --on-ink: #ffffff;
  --ink-hover: #3a3a3a;
  --select: rgba(0, 0, 0, 0.055);
  --logo-bg: #ffffff;
  --ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  --font: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  --asw-out: cubic-bezier(0.23, 1, 0.32, 1);
  --asw-grid: rgba(0, 0, 0, 0.08);
  --asw-rim: rgba(0, 0, 0, 0.025);
  --asw-sel-bg: rgba(0, 96, 226, 0.07);
  --asw-sel-head: rgba(0, 96, 226, 0.1);
  --asw-err: #c4320a;
  --asw-file-doc: #0190fe;
  --asw-file-sheet: #5fc88a;
  --asw-file-code: #f28a2e;
  --asw-file-folder: #e8b000;
  --asw-file-image: #ee3e9e;
  font-family: var(--font);
  font-size: 13px;
  color: var(--text);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
:where(.dark, [data-theme="dark"]) .ui-as,
.ui-as[data-appearance="dark"] {
  --tray: #1d1d20;
  --card: #1b1b1e;
  --page: #0e0e10;
  --side-tint: #111113;
  --panel: #141416;
  --line: rgba(255, 255, 255, 0.08);
  --line-soft: rgba(255, 255, 255, 0.05);
  --strong: #ffffff;
  --ink: rgba(255, 255, 255, 0.9);
  --text: rgba(255, 255, 255, 0.62);
  --muted: rgba(255, 255, 255, 0.45);
  --faint: rgba(255, 255, 255, 0.28);
  --placeholder: rgba(255, 255, 255, 0.28);
  --chip: rgba(255, 255, 255, 0.06);
  --chip-hover: rgba(255, 255, 255, 0.09);
  --hover: rgba(255, 255, 255, 0.05);
  --accent: #4fb0fe;
  --ui-as-focus: rgba(77, 141, 255, 0.8);
  --button: #f4f4f5;
  --button-hover: #ffffff;
  --accent-soft: rgba(79, 176, 254, 0.16);
  --shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
  --card-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px rgba(0, 0, 0, 0.4);
  --card-shadow-hover: 0 0 0 0.5px rgba(255, 255, 255, 0.16), 0 2px 6px rgba(0, 0, 0, 0.4);
  --frame: rgba(255, 255, 255, 0.03);
  --line-strong: rgba(255, 255, 255, 0.14);
  --edge-active: rgba(255, 255, 255, 0.18);
  --subtle: #18181b;
  --disabled: #3a3a3f;
  --on-ink: #111113;
  --ink-hover: #d4d4d8;
  --select: rgba(255, 255, 255, 0.08);
  --logo-bg: #2a2a2e;
  --asw-grid: rgba(255, 255, 255, 0.09);
  --asw-rim: rgba(255, 255, 255, 0.03);
  --asw-sel-bg: rgba(79, 176, 254, 0.13);
  --asw-sel-head: rgba(79, 176, 254, 0.2);
  --asw-err: #ff6b5f;
  --asw-file-doc: #4fb0fe;
  --asw-file-sheet: #7dcf9f;
  --asw-file-code: #f2a15c;
  --asw-file-folder: #e6c24d;
  --asw-file-image: #f06db5;
  color-scheme: dark;
}
.ui-as[data-appearance="light"] {
  --tray: #f4f4f4;
  --card: #ffffff;
  --page: #f8f8f8;
  --side-tint: #fcfcfc;
  --panel: #ffffff;
  --line: rgba(0, 0, 0, 0.06);
  --line-soft: rgba(0, 0, 0, 0.04);
  --strong: #000000;
  --ink: rgba(0, 0, 0, 0.88);
  --text: rgba(0, 0, 0, 0.61);
  --muted: rgba(0, 0, 0, 0.45);
  --faint: rgba(0, 0, 0, 0.27);
  --placeholder: rgba(0, 0, 0, 0.27);
  --chip: rgba(0, 0, 0, 0.04);
  --chip-hover: rgba(0, 0, 0, 0.06);
  --hover: rgba(0, 0, 0, 0.03);
  --accent: #0070d6;
  --accent-soft: rgba(0, 96, 226, 0.08);
  --card-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --line-strong: rgba(0, 0, 0, 0.1);
  --subtle: #fafafa;
  --disabled: #dcdcdc;
  --on-ink: #ffffff;
  --select: rgba(0, 0, 0, 0.055);
  --asw-grid: rgba(0, 0, 0, 0.08);
  --asw-rim: rgba(0, 0, 0, 0.025);
  --asw-sel-bg: rgba(0, 96, 226, 0.07);
  --asw-sel-head: rgba(0, 96, 226, 0.1);
  color-scheme: light;
}
.ui-as, .ui-as *, .ui-as *::before, .ui-as *::after { box-sizing: border-box; }
:where(.ui-as) button { appearance: none; margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
:where(.ui-as) svg { display: block; flex: none; }
.ui-as :where(:focus-visible) { outline: 2px solid var(--ui-as-focus); outline-offset: 2px; }
.ui-as textarea:focus-visible, .ui-as input:focus-visible { outline: none; }

/* ---------- App Grid & Resizers ---------- */
.ui-as-app {
  container: ui-as / inline-size;
  position: relative;
  display: grid;
  --side-col: var(--side-w, 272px);
  --panel-col: 0px;
  grid-template-columns: var(--side-col) minmax(0, 1fr) var(--panel-col);
  height: 100%;
  min-height: 560px;
  background: var(--page);
  overflow: hidden;
  transition: grid-template-columns 420ms var(--ease);
}
.ui-as-app[data-panel="open"] { --panel-col: var(--panel-w, 360px); }
.ui-as-app[data-collapsed] { --side-col: 48px; }
.ui-as-app[data-resizing] { transition: none; cursor: col-resize; user-select: none; }
.ui-as-app[data-resizing] :is(.ui-as-main, .ui-as-side, .ui-as-panel) { transition: none; }

.ui-as-app[data-layout="flat"] { --frame-gap: 0px; --as-head-edge: 0px; }
.ui-as-app[data-layout="flat"] > * { --frame-gap: 0px; --as-head-edge: 0px; }
.ui-as-app[data-layout="flat"] > .ui-as-main { margin: 0; border: 0; border-left: 1px solid var(--line); border-radius: 0; background: var(--panel); }
.ui-as-app[data-layout="flat"][data-panel="open"] > .ui-as-main { border-right: 1px solid var(--line); }
.ui-as-app[data-layout="flat"] > .ui-as-panel { width: var(--panel-w, 360px); margin: 0; border: 0; border-radius: 0; }
.ui-as-app[data-layout="flat"] > .ui-as-panel-open { right: 12px; }
.ui-as-app[data-layout="flat"] > .ui-as-side { padding: 10px; }
.ui-as-app[data-layout="flat"] > .ui-as-panel[data-ws] > .ui-as-panel__body { border-radius: 0; box-shadow: 0 -1px 0 var(--line); }

.ui-as-resizer {
  position: absolute;
  z-index: 15;
  top: var(--frame-gap);
  bottom: var(--frame-gap);
  width: 12px;
  cursor: col-resize;
  touch-action: none;
  outline: none;
}
.ui-as-resizer[data-edge="left"] { left: calc(var(--side-w, 272px) - 6px); }
.ui-as-resizer[data-edge="right"] { right: calc(var(--panel-w, 360px) - var(--frame-gap) / 2 - 6px); }
.ui-as-app[data-collapsed] > .ui-as-resizer[data-edge="left"] { display: none; }
.ui-as-app[data-panel="closed"] > .ui-as-resizer[data-edge="right"] { display: none; }
.ui-as-resizer::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 6px;
  width: 1px;
  background: linear-gradient(to bottom, transparent, var(--edge-active) 22%, var(--edge-active) 78%, transparent);
  opacity: 0;
  transition: opacity 180ms ease;
}
.ui-as-resizer:hover::after { opacity: 1; transition-delay: 100ms; }
.ui-as-resizer[data-dragging]::after { opacity: 1; transition-delay: 0ms; }

/* ---------- Left Sidebar ---------- */
.ui-as-side {
  position: relative;
  display: flex;
  flex-direction: column;
  width: var(--side-w, 272px);
  min-height: 0;
  padding: 10px 8px 8px 10px;
  transition: opacity 260ms ease, translate 420ms var(--ease);
}
.ui-as-app[data-collapsed] > .ui-as-side { width: 100%; overflow: hidden; }
.ui-as-app[data-collapsed] > .ui-as-side > * { flex-shrink: 0; width: calc(var(--side-w, 272px) - 20px); }
.ui-as-app[data-collapsed] :is(.ui-as-side__name, .ui-as-side__workspace > svg, .ui-as-side__text, .ui-as-user__name, .ui-as-user > svg, .ui-as-side__search > span, .ui-as-side__search > kbd) { display: none; }
.ui-as-app[data-collapsed] :is(.ui-as-side__item, .ui-as-side__search, .ui-as-side__workspace, .ui-as-user-menu > .ui-as-user) { flex: none; width: fit-content; }
.ui-as-app[data-collapsed] .ui-as-side__search { padding-right: 8px; }
.ui-as-app[data-collapsed] .ui-as-side__label { color: transparent; white-space: nowrap; overflow: hidden; background: linear-gradient(var(--line-strong), var(--line-strong)) 0 50% / 28px 0.5px no-repeat; }
.ui-as-app[data-collapsed] .ui-as-side__foot > :not(.ui-as-user-menu) { display: none; }
.ui-as-app[data-collapsed] .ui-as-side__head { position: relative; }
.ui-as-app[data-collapsed] .ui-as-side__tools { position: absolute; top: 0; left: 0; opacity: 0; transition: opacity 140ms ease; }
.ui-as-app[data-collapsed] .ui-as-side__tools .ui-as-icon-btn { width: 30px; }
.ui-as-app[data-collapsed] > .ui-as-side:hover .ui-as-side__tools,
.ui-as-app[data-collapsed] .ui-as-side__head:has(:focus-visible) .ui-as-side__tools { opacity: 1; }
.ui-as-app[data-collapsed] > .ui-as-side:hover .ui-as-side__logo,
.ui-as-app[data-collapsed] .ui-as-side__head:has(:focus-visible) .ui-as-side__logo { opacity: 0; }
.ui-as-app[data-collapsed] .ui-as-side__logo { transition: opacity 140ms ease; }
.ui-as-app[data-collapsed] :is(.ui-as-chats, .ui-as-chat-folder__chats, .ui-as-chat-row, .ui-as-chat-row__tools, .ui-as-chat-pinned) { display: none; }

.ui-as-side__head { display: flex; align-items: center; justify-content: space-between; gap: 4px; height: 28px; }
.ui-as-side__head > .ui-as-anchor { display: flex; min-width: 0; }
.ui-as-anchor { position: relative; display: inline-flex; }
.ui-as-side__workspace {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  height: 30px;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  text-align: left;
  transition: background-color 140ms ease;
}
.ui-as-side__workspace:hover { background: var(--hover); }
.ui-as-side__workspace > svg { color: var(--faint); }
.ui-as-side__name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-as-side__logo {
  display: grid;
  place-items: center;
  flex: none;
  width: 18px;
  height: 18px;
  margin-right: 1px;
  border-radius: 5px;
  background: #0a0b0e;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.08), 0 1px 1px rgba(0, 0, 0, 0.12);
  color: #ffffff;
}
.ui-as-side__logo svg { width: 10px; height: 10px; }
.ui-as-side__tools { display: flex; flex: none; gap: 2px; }

.ui-as-icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--muted);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-icon-btn:hover { background: var(--hover); color: var(--ink); }

.ui-as-side__search {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  margin-top: 12px;
  padding: 0 6px 0 8px;
  border-radius: 8px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  font-size: 13px;
  color: var(--muted);
  text-align: left;
  transition: box-shadow 140ms ease, color 140ms ease;
}
.ui-as-side__search svg { color: var(--faint); }
.ui-as-side__search:hover { box-shadow: var(--card-shadow-hover); color: var(--text); }
.ui-as-side__search kbd {
  margin-left: auto;
  padding: 0 5px;
  border-radius: 4px;
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font: inherit;
  font-size: 11px;
  line-height: 18px;
  color: var(--faint);
}

.ui-as-side__nav {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  margin-top: 12px;
  padding-bottom: 12px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
.ui-as-side__nav::-webkit-scrollbar { display: none; }
.ui-as-side__group { display: flex; flex-direction: column; flex-shrink: 0; }
.ui-as-side__group + .ui-as-side__group { margin-top: 10px; }
.ui-as-side__group + .ui-as-side__group > .ui-as-side__label:first-child { margin-top: 6px; }
.ui-as-side__label { margin: 16px 0 4px; padding: 0 6px; font-size: 12.5px; line-height: 16px; color: var(--faint); }
.ui-as-side__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--text);
  text-align: left;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-side__item svg { flex: none; color: var(--muted); }
.ui-as-side__text { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-as-side__item:hover { background: var(--hover); color: var(--ink); }
.ui-as-side__item[aria-current="page"] { background: var(--select); color: var(--ink); font-weight: 500; }
.ui-as-side__item[aria-current="page"] svg { color: var(--ink); }

.ui-as-chats, .ui-as-chat-pinned { margin-top: 6px; }
.ui-as-chat-folder-row { position: relative; display: flex; flex: none; }
.ui-as-chat-folder__chats { display: flex; flex-direction: column; }
.ui-as-chat-row { position: relative; display: flex; flex: none; }
.ui-as-chat-row > .ui-as-chat-row__link { padding-left: 6px; }
.ui-as-chat-row[data-indent] > .ui-as-chat-row__link { padding-left: 30px; }
.ui-as-chat-row__link .ui-as-side__text { flex: 1; }
.ui-as-chat-row:is(:hover, :has(:focus-visible), [data-menu]) .ui-as-chat-row__link { padding-right: 54px; background: var(--hover); color: var(--ink); }
.ui-as-chat-row__dot { flex: none; width: 6px; height: 6px; margin-left: 6px; border-radius: 50%; background: var(--accent); }
.ui-as-chat-row__tools { position: absolute; top: 3px; right: 4px; display: flex; gap: 2px; opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
.ui-as-chat-row:is(:hover, :has(:focus-visible), [data-menu]) .ui-as-chat-row__tools { opacity: 1; pointer-events: auto; }
.ui-as-chat-row__tool {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  color: var(--muted);
  transition: background-color 120ms ease, color 120ms ease;
}
.ui-as-chat-row__tool:hover, .ui-as-chat-row__tool[aria-expanded="true"] { background: var(--chip); color: var(--ink); }
.ui-as-chat-row__rename {
  width: 100%;
  height: 30px;
  padding: 0 8px 0 5px;
  border: 0;
  border-radius: 8px;
  background: var(--card);
  box-shadow: inset 0 0 0 1px var(--line-strong);
  font: inherit;
  font-size: 13px;
  color: var(--ink);
}
.ui-as-chat-row[data-indent] .ui-as-chat-row__rename { padding-left: 29px; }

/* ---------- Sidebar Foot: News, Guide & User ---------- */
.ui-as-side__foot { display: flex; flex: none; flex-direction: column; gap: 8px; margin-top: auto; }

.ui-as-news { position: relative; padding-top: 30px; }
.ui-as-news[data-count="1"] { padding-top: 0; }
.ui-as-news__card {
  position: relative;
  z-index: 1;
  padding: 10px 10px 0;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
}
.ui-as-news__card--back {
  position: absolute;
  z-index: 0;
  top: 0;
  left: 10px;
  right: 10px;
  height: 48px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 9px 9px 0;
  background: var(--card);
  color: var(--faint);
}
.ui-as-news[data-count="1"] .ui-as-news__card--back { display: none; }
.ui-as-news__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ui-as-news__kicker { min-width: 0; overflow: hidden; font-size: 11.5px; line-height: 15px; font-weight: 500; color: var(--accent); white-space: nowrap; text-overflow: ellipsis; }
.ui-as-news__close { display: grid; place-items: center; flex: none; width: 18px; height: 18px; margin: -2px -2px 0 0; border-radius: 6px; color: var(--faint); }
.ui-as-news__close:hover { background: var(--hover); color: var(--ink); }
.ui-as-news__title { display: block; margin-top: 4px; font-size: 13px; line-height: 18px; font-weight: 500; color: var(--ink); }
.ui-as-news__more {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: calc(100% + 20px);
  height: 34px;
  margin: 10px -10px 0;
  padding: 0 10px;
  border-top: 1px solid var(--line-soft);
  border-radius: 0 0 12px 12px;
  font-size: 12.5px;
  color: var(--muted);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-news__more:hover { background: var(--subtle); color: var(--ink); }

.ui-as-guide-slot { position: relative; flex: none; height: 70px; }
.ui-as-guide {
  position: absolute;
  z-index: 6;
  right: 0;
  bottom: 0;
  left: 0;
  overflow: hidden;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  transition: height 480ms var(--ease), box-shadow 200ms ease;
}
.ui-as-guide:not([data-open]):hover { box-shadow: 0 0 0 1px var(--line-strong), 0 2px 6px rgba(0, 0, 0, 0.05); }
.ui-as-guide[data-open] { box-shadow: 0 0 0 0.5px var(--line-strong), 0 8px 24px -10px rgba(0, 0, 0, 0.14); }
.ui-as-guide__inner { height: 100%; overflow-y: auto; scrollbar-width: none; }
.ui-as-guide__inner::-webkit-scrollbar { display: none; }
.ui-as-steps { display: grid; gap: 3px; width: 100%; padding: 10px 10px 9px; text-align: left; }
.ui-as-steps__title { display: flex; align-items: center; justify-content: space-between; font-size: 13px; line-height: 18px; font-weight: 500; color: var(--ink); }
.ui-as-steps__title svg { color: var(--faint); }
.ui-as-steps__sub { font-size: 12.5px; line-height: 17px; color: var(--muted); }
.ui-as-steps__cheer { color: var(--accent); }
.ui-as-steps__bar { height: 4px; margin-top: 6px; overflow: hidden; border-radius: 2px; background: var(--tray); }
.ui-as-steps__bar i { display: block; min-width: 6px; height: 100%; border-radius: inherit; background: var(--accent); transition: width 600ms var(--ease); }

/* Embedded Setup Guide inside Getting Started card */
.ui-as-sg { zoom: 0.86; padding: 12px 6px 6px; font-size: 13px; line-height: 20px; color: var(--ink); }
.ui-as-sg__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 6px 8px; }
.ui-as-sg__title { margin: 0; font-size: 15px; font-weight: 500; line-height: 22px; color: var(--strong); }
.ui-as-sg__close { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; color: var(--muted); }
.ui-as-sg__close:hover { background: var(--hover); color: var(--ink); }
.ui-as-sg__progress { display: flex; align-items: center; gap: 10px; padding: 0 6px 10px; }
.ui-as-sg__track { display: block; flex: 1; height: 4px; overflow: hidden; border-radius: 2px; background: var(--chip); }
.ui-as-sg__fill { display: block; height: 100%; border-radius: inherit; background: var(--accent); transform-origin: left center; transition: transform 500ms var(--ease); }
.ui-as-sg__count { flex: none; font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums; color: var(--muted); }
.ui-as-sg__groups { display: grid; gap: 2px; padding-top: 4px; border-top: 0.5px solid var(--line); }
.ui-as-sg__group { border-radius: 8px; transition: background-color 180ms ease; }
.ui-as-sg__group[data-open] { background: var(--hover); }
.ui-as-sg__ghead { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 7px 8px; border-radius: 8px; text-align: left; }
.ui-as-sg__ghead:hover { background: var(--hover); }
.ui-as-sg__gtitle { font-size: 13px; font-weight: 500; color: var(--strong); }
.ui-as-sg__gtitle[data-done] { color: var(--muted); text-decoration: line-through; }
.ui-as-sg__chev { width: 14px; height: 14px; color: var(--muted); transition: transform 240ms var(--ease); }
.ui-as-sg__group[data-open] .ui-as-sg__chev { transform: rotate(180deg); }
.ui-as-sg__tasks { list-style: none; margin: 0; padding: 0 4px 6px; display: grid; gap: 1px; }
.ui-as-sg__task { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 6px; border-radius: 6px; text-align: left; font-size: 13px; color: var(--ink); }
.ui-as-sg__task:hover:not(:disabled) { background: var(--hover); }
.ui-as-sg__task[data-state="done"], .ui-as-sg__task[data-state="locked"] { color: var(--muted); }
.ui-as-sg__task[data-state="locked"] { cursor: default; }
.ui-as-sg__task[data-state="done"] span:last-child { text-decoration: line-through; }
.ui-as-sg__mark { display: grid; place-items: center; flex: none; width: 15px; height: 15px; border-radius: 50%; }
.ui-as-sg__task[data-state="current"] .ui-as-sg__mark { box-shadow: inset 0 0 0 1px var(--line-strong); }
.ui-as-sg__task[data-state="done"] .ui-as-sg__mark { color: var(--accent); }
.ui-as-sg__task[data-state="locked"] .ui-as-sg__mark { color: var(--faint); }

.ui-as-user-menu { display: flex; }
.ui-as-user-menu > .ui-as-user { flex: 1; min-width: 0; }
.ui-as-user {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
  text-align: left;
  transition: background-color 140ms ease;
}
.ui-as-user:hover { background: var(--hover); }
.ui-as-user__name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-as-user > svg { margin-left: auto; color: var(--faint); }
.ui-as-user__initials {
  display: grid;
  place-items: center;
  flex: none;
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: var(--accent-soft);
  font-size: 9.5px;
  font-weight: 500;
  color: var(--accent);
}
.ui-as-user img { width: 21px; height: 21px; border-radius: 50%; object-fit: cover; flex: none; }

/* ---------- Dropdown & Submenu System ---------- */
.ui-as-popover {
  position: absolute;
  z-index: 55;
  animation: ui-as-pop-in 150ms var(--ease) both;
}
.ui-as-popover--down { top: calc(100% + 6px); left: 0; }
.ui-as-popover--up { bottom: calc(100% + 6px); left: 0; }
.ui-as-popover--up-right { bottom: calc(100% + 6px); right: 0; }
.ui-as-popover--down-right { top: calc(100% + 6px); right: 0; }
@keyframes ui-as-pop-in { from { opacity: 0; transform: translateY(4px) scale(0.98); } to { opacity: 1; transform: none; } }

.ui-as-menu {
  min-width: 192px;
  padding: 4px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: 0 0 0 0.5px var(--line-strong), 0 12px 32px -8px rgba(0, 0, 0, 0.16);
}
.ui-as-ws-menu .ui-as-menu { width: 240px; }
.ui-as-user-menu .ui-as-menu { width: 244px; }
.ui-as-chat-menu { width: 232px; }
.ui-as-account { display: flex; align-items: center; gap: 10px; padding: 8px 10px 10px; margin-bottom: 4px; border-bottom: 1px solid var(--line); }
.ui-as-account .ui-as-user__initials { width: 30px; height: 30px; font-size: 11px; }
.ui-as-account__text { display: grid; min-width: 0; }
.ui-as-account__text b { overflow: hidden; font-size: 13px; font-weight: 500; line-height: 18px; white-space: nowrap; text-overflow: ellipsis; color: var(--ink); }
.ui-as-account__text small { overflow: hidden; font-size: 12px; line-height: 16px; white-space: nowrap; text-overflow: ellipsis; color: var(--muted); }
.ui-as-menu__title { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px 4px; font-size: 12px; font-weight: 500; color: var(--faint); }
.ui-as-menu__title-link { font-size: 12px; font-weight: 400; color: var(--muted); }
.ui-as-menu__title-link:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 2px; }
.ui-as-menu__list { display: grid; gap: 1px; }
.ui-as-menu__item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--text);
  text-align: left;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}
.ui-as-menu__item[data-rich] { min-height: 44px; padding: 6px 10px; align-items: center; }
.ui-as-menu__item:hover { background: var(--hover); color: var(--ink); }
.ui-as-menu__item[aria-checked="true"] { color: var(--ink); font-weight: 500; }
.ui-as-menu__item[aria-checked="true"] small { font-weight: 400; }
.ui-as-menu__item[data-danger] { color: #e5484d; }
.ui-as-menu__item > svg { flex: none; color: var(--muted); }
.ui-as-menu__item[data-danger] > svg { color: #e5484d; }
.ui-as-menu__label { display: grid; flex: 1; gap: 1px; min-width: 0; }
.ui-as-menu__label small { font-size: 12px; line-height: 16px; color: var(--faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ui-as-menu__inline-desc { font-weight: 400; color: var(--faint); margin-left: 6px; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; }
.ui-as-menu__logo { display: grid; flex: none; place-items: center; width: 16px; height: 16px; }
.ui-as-menu__logo > svg { width: 15px; height: 15px; }
.ui-as-flag { flex: none; width: 16px; height: 11px; overflow: hidden; border-radius: 2.5px; box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.14); }
.ui-as-menu__kbd { flex: none; margin-left: auto; padding-left: 14px; font: inherit; font-size: 11.5px; letter-spacing: 0.04em; color: var(--faint); }
.ui-as-menu__check { flex: none; margin-left: auto; color: var(--ink) !important; }
.ui-as-menu__chev { flex: none; margin-left: auto; color: var(--faint) !important; }
.ui-as-menu__sep { display: block; height: 1px; margin: 4px 6px; background: var(--line); }

/* Hover / focus submenus */
.ui-as-menu__sub { position: relative; display: block; }
.ui-as-menu__subpanel {
  position: absolute;
  z-index: 10;
  top: -4px;
  left: calc(100% + 4px);
  min-width: 196px;
  visibility: hidden;
  opacity: 0;
  transition: opacity 120ms ease, visibility 0s 120ms;
}
.ui-as-menu__subpanel::before { content: ""; position: absolute; top: 0; bottom: 0; left: -8px; width: 8px; }
.ui-as-menu__sub:is(:hover, :focus-within, [data-open]) > .ui-as-menu__subpanel {
  visibility: visible;
  opacity: 1;
  transition: opacity 120ms ease;
}
.ui-as-menu__sub:is(:hover, :focus-within, [data-open]) > .ui-as-menu__item { background: var(--hover); color: var(--ink); }

/* ---------- Main Pane & Start / Chat Phases ---------- */
.ui-as-main {
  container: ui-as-main / inline-size;
  position: relative;
  grid-column: 2;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  margin: var(--frame-gap) var(--frame-gap) var(--frame-gap) 0;
  overflow: hidden;
  overscroll-behavior: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  background: var(--panel);
  transition: margin-left 420ms var(--ease);
}
.ui-as-app[data-panel="open"] > .ui-as-main { margin-right: 0; }

.ui-as-panel-open {
  position: absolute;
  z-index: 20;
  top: calc(var(--frame-gap) + var(--as-head-edge) + (var(--as-head-h) - 28px) / 2);
  right: calc(var(--frame-gap) + 9px);
  visibility: hidden;
  opacity: 0;
  transition: opacity 200ms ease, visibility 0s 200ms;
}
.ui-as-app[data-panel="closed"] > .ui-as-panel-open {
  visibility: visible;
  opacity: 1;
  transition: opacity 260ms ease 160ms, visibility 0s;
}

.ui-as-start {
  container: ui-start / inline-size;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: min(672px, calc(100% - 48px));
  min-height: 0;
  margin: 0 auto;
  padding: 64px 0;
}
.ui-as-start__title {
  margin: 0;
  font-size: 28px;
  line-height: 34px;
  font-weight: 500;
  letter-spacing: -0.025em;
  color: var(--ink);
  text-align: center;
  text-wrap: balance;
  transition: opacity 180ms ease, transform 180ms ease;
}
.ui-as-start__composer { position: relative; width: 100%; margin-top: 30px; }
.ui-as-start[data-phase="leaving"] .ui-as-start__title { opacity: 0; transform: translateY(-8px); }
.ui-as-start[data-phase="leaving"] .ui-as-chips { opacity: 0; transform: translateY(8px); }
.ui-as-start[data-phase="chat"] {
  width: 100%;
  flex: 1;
  min-height: 0;
  padding: 0;
  justify-content: flex-end;
  overflow: hidden;
}
.ui-as-start__thread { flex: 1; width: 100%; min-height: 0; overflow-y: auto; padding: 64px 32px 24px; }
.ui-as-start__column { display: flex; flex-direction: column; gap: 22px; max-width: 672px; margin: 0 auto; }
.ui-as-start[data-phase="chat"] .ui-as-start__composer { flex: none; width: min(672px, calc(100% - 64px)); margin: 0 0 24px; }

/* ---------- Integrated Clean Composer (.ui-ccc inside AssistantHome) ---------- */
.ui-as .ui-ccc {
  position: relative;
  width: 100%;
  padding: 4px;
  border-radius: 18px;
  background: var(--tray);
}
.ui-as .ui-ccc__body {
  border-radius: 14px;
  background: var(--card);
  box-shadow: var(--card-shadow);
}
.ui-as .ui-ccc__write { padding: 14px 10px 8px 14px; }
.ui-as .ui-ccc__field { min-height: 40px; }
.ui-as .ui-ccc__message {
  display: block;
  width: 100%;
  min-height: 40px;
  max-height: 160px;
  margin: 0;
  padding: 0;
  border: 0;
  resize: none;
  background: transparent;
  font: inherit;
  font-size: 14px;
  line-height: 20px;
  color: var(--ink);
  outline: none;
}
.ui-as .ui-ccc__message::placeholder { color: var(--placeholder); }
.ui-as .ui-ccc__tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  margin-left: -6px;
}
.ui-as .ui-ccc__group { display: flex; align-items: center; gap: 2px; min-width: 0; }
.ui-as .ui-ccc__group--end { gap: 4px; margin-left: auto; }
.ui-as .ui-ccc__icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--muted);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as .ui-ccc__icon-btn:hover { background: var(--hover); color: var(--ink); }
.ui-as .ui-ccc__icon-btn svg { width: 16px; height: 16px; fill: currentColor; }
.ui-as .ui-ccc__icon-btn--stroke svg { fill: none; }
.ui-as .ui-ccc__approval {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--text);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as .ui-ccc__approval:hover { background: var(--hover); color: var(--ink); }
.ui-as .ui-ccc__approval[data-danger] { color: #d92d20; }
.ui-as .ui-ccc__approval-icon { display: grid; place-items: center; width: 15px; height: 15px; color: var(--muted); }
.ui-as .ui-ccc__approval[data-danger] .ui-ccc__approval-icon { color: #d92d20; }
.ui-as .ui-ccc__approval-icon svg { width: 15px; height: 15px; }
.ui-as .ui-ccc__plan-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  margin-left: 4px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11.5px;
  font-weight: 500;
}
.ui-as .ui-ccc__model {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
  transition: background-color 140ms ease;
}
.ui-as .ui-ccc__model:hover { background: var(--hover); }
.ui-as .ui-ccc__chevron { display: grid; place-items: center; width: 14px; height: 14px; color: var(--faint); }
.ui-as .ui-ccc__chevron svg { width: 14px; height: 14px; }
.ui-as .ui-ccc__send {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--on-ink);
  transition: background-color 160ms ease, transform 140ms var(--ease);
}
.ui-as .ui-ccc__send:disabled { background: var(--disabled); color: var(--muted); cursor: default; }
.ui-as .ui-ccc__send:not(:disabled):active { transform: scale(0.94); }
.ui-as .ui-ccc__send svg { width: 15px; height: 15px; }

/* Voice recording strip */
.ui-as-voice {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ui-as-voice__bars {
  display: flex;
  align-items: center;
  gap: 2.5px;
  height: 18px;
  padding: 0 6px;
}
.ui-as-voice__bars i {
  display: block;
  width: 2px;
  height: 6px;
  border-radius: 2px;
  background: var(--accent);
  animation: ui-as-voice-wave 900ms ease-in-out infinite alternate;
}
@keyframes ui-as-voice-wave { from { height: 4px; opacity: 0.45; } to { height: 16px; opacity: 1; } }

/* Composer Plus Full-Width Menu & Approval Menu */
.ui-as-plus-pop {
  position: absolute;
  z-index: 60;
  left: 0;
  right: 0;
  bottom: calc(100% + 8px);
  max-height: 340px;
  overflow-y: auto;
  padding: 6px;
  border-radius: 14px;
  background: var(--card);
  box-shadow: 0 0 0 0.5px var(--line-strong), 0 16px 36px -10px rgba(0, 0, 0, 0.18);
  animation: ui-as-pop-in 150ms var(--ease) both;
}
.ui-as-approval-pop { width: 420px; max-width: calc(100vw - 48px); }
.ui-as-model-pop { width: 248px; }

.ui-as-composer__tray {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 37px;
  padding: 0 8px 0 6px;
}
.ui-as-tray-link {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 26px;
  padding: 0 9px 0 7px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--muted);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-tray-link:hover { background: var(--hover); color: var(--ink); }
.ui-as-tray-link__folder { flex: none; width: 16px; height: 16px; }
.ui-as-tray-link--apps { flex: none; gap: 10px; }
.ui-as-apps { display: flex; align-items: center; gap: 6px; }
.ui-as-apps svg { width: 13px; height: 13px; }

/* ---------- Quick Chips & Skeletons ---------- */
.ui-as-chips { display: grid; gap: 7px; margin-top: 18px; transition: opacity 180ms ease, transform 180ms ease; }
.ui-as-chips__row { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.ui-as-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  height: 32px;
  padding: 0 12px 0 11px;
  border-radius: 16px;
  font-size: 12px;
  color: var(--text);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-chip svg { flex: none; color: var(--text); }
.ui-as-chip span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-as-chip:hover { background: var(--hover); color: var(--ink); }

.ui-sklc.ui-as-skel {
  display: inline-block;
  border-radius: 999px;
  background: var(--chip-hover);
  animation: ui-as-skel-pulse 1.6s ease-in-out infinite;
}
@keyframes ui-as-skel-pulse { 50% { opacity: 0.45; } }

/* ---------- Chat Thread Messages & Thinking ---------- */
.ui-as-msg-user {
  align-self: flex-end;
  max-width: 80%;
  margin: 0;
  padding: 9px 14px;
  border-radius: 16px;
  background: var(--chip);
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  animation: ui-as-msg-in 480ms var(--ease) both;
}
.ui-as-msg {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink);
  min-width: 0;
  overflow-wrap: anywhere;
  animation: ui-as-msg-in 480ms var(--ease) 120ms both;
}
.ui-as-msg__p { max-width: 100%; margin: 0; }
.ui-as-msg[data-instant], .ui-as-msg-user[data-instant] { animation: none; }
@keyframes ui-as-msg-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

.ui-as-msg__thinking.ui-thinkc { zoom: 0.92; width: calc(100% + 8px); max-width: 448px; margin-left: -8px; font-size: 13px; line-height: 20px; }
.ui-as .ui-thinkc__head { display: flex; width: fit-content; align-items: center; gap: 10px; height: 36px; padding: 0 8px; border-radius: 8px; text-align: left; }
.ui-as .ui-thinkc__mark { display: grid; grid-template-columns: repeat(3, 3px); grid-auto-rows: 3px; gap: 1.5px; place-content: center; width: 16px; height: 16px; }
.ui-as .ui-thinkc__mark i { border-radius: 0.75px; background: var(--accent); animation: ui-thinkc-pixel 1.2s ease-in-out infinite both; }
.ui-as .ui-thinkc[data-done="true"] .ui-thinkc__mark i { animation: none; opacity: 0.9; }
.ui-as .ui-thinkc__title { font-weight: 500; color: var(--ink); }
.ui-as .ui-thinkc__chevron { display: grid; place-items: center; width: 16px; height: 16px; margin-left: -4px; color: var(--muted); opacity: 0; transition: opacity 150ms ease; }
.ui-as .ui-thinkc__head:is(:hover, :focus-visible) .ui-thinkc__chevron { opacity: 0.7; }
.ui-as .ui-thinkc__chevron svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; transform: rotate(-90deg); transition: transform 240ms var(--ease); }
.ui-as .ui-thinkc__head[aria-expanded="true"] .ui-thinkc__chevron svg { transform: none; }
.ui-as .ui-thinkc__body { display: grid; grid-template-rows: 1fr; transition: grid-template-rows 340ms var(--ease), opacity 240ms ease; }
.ui-as .ui-thinkc__body[data-open="false"] { grid-template-rows: 0fr; opacity: 0; }
.ui-as .ui-thinkc__clip { min-height: 0; overflow: hidden; }
.ui-as .ui-thinkc__list { margin: 0; padding: 6px 8px 0; list-style: none; }
.ui-as .ui-thinkc__item { position: relative; display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 10px; padding-bottom: 10px; }
.ui-as .ui-thinkc__item:not(:last-child)::before { content: ""; position: absolute; left: 7.5px; top: 20px; bottom: 2px; width: 1px; background: var(--line); }
.ui-as .ui-thinkc__node { display: grid; place-items: center; width: 16px; height: 20px; }
.ui-as .ui-thinkc__dot { width: 5px; height: 5px; border-radius: 50%; background: var(--faint); }
.ui-as .ui-thinkc__item[data-active] .ui-thinkc__dot { width: 6px; height: 6px; border-radius: 1.5px; background: var(--accent); animation: ui-thinkc-pixel 1s ease-in-out infinite; }
.ui-as .ui-thinkc__check { width: 16px; height: 16px; }
.ui-as .ui-thinkc__check circle { fill: var(--accent); }
.ui-as .ui-thinkc__check path { fill: none; stroke: #ffffff; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.ui-as .ui-thinkc__label { color: var(--text); }
.ui-as .ui-thinkc__item[data-kind="done"] .ui-thinkc__label { font-weight: 500; color: var(--ink); }
@keyframes ui-thinkc-pixel { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

/* ---------- Right Workspace Panel (.ui-as-panel[data-ws]) ---------- */
.ui-as-panel {
  grid-column: 3;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  width: calc(var(--panel-w, 360px) - 1.5 * var(--frame-gap));
  min-height: 0;
  margin: var(--frame-gap) var(--frame-gap) var(--frame-gap) calc(var(--frame-gap) / 2);
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  --asw-tray: linear-gradient(rgba(0, 0, 0, 0.012), rgba(0, 0, 0, 0.012)), var(--panel);
  background: var(--asw-tray);
  transition: opacity 260ms ease, translate 420ms var(--ease), visibility 0s;
}
:where(.dark, [data-theme="dark"]) .ui-as-panel,
.ui-as[data-appearance="dark"] .ui-as-panel {
  --asw-tray: linear-gradient(rgba(0, 0, 0, 0.12), rgba(0, 0, 0, 0.12)), var(--panel);
}
.ui-as-app[data-panel="closed"] > .ui-as-panel {
  visibility: hidden;
  opacity: 0;
  translate: 16px 0;
  transition: opacity 200ms ease, translate 420ms var(--ease), visibility 0s 420ms;
}
.ui-as-panel__head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: var(--as-head-h);
  padding: 0 6px 0 4px;
}
.ui-as-panel__body {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 0;
  padding: 16px 14px 14px;
  border-radius: 10px 10px 0 0;
  background: var(--card);
  box-shadow: 0 -0.5px 0 var(--line), 0 -1px 2px rgba(0, 0, 0, 0.03);
}

.ui-asw-bar { display: flex; flex: 1 1 auto; align-items: center; gap: 2px; min-width: 0; }
.ui-asw-ptabs { display: flex; align-items: center; gap: 2px; min-width: 0; padding: 2px; overflow-x: auto; scrollbar-width: none; }
.ui-asw-ptabs::-webkit-scrollbar { display: none; }
.ui-asw-ptab-wrap { position: relative; display: flex; flex: 0 1 auto; min-width: 88px; border-radius: 7px; transition: background-color 140ms ease; }
.ui-asw-ptab { display: inline-flex; align-items: center; gap: 6px; width: 100%; min-width: 0; max-width: 156px; height: 28px; padding: 0 24px 0 10px; border-radius: 7px; font-size: 13px; color: var(--muted); transition: color 140ms ease; }
.ui-asw-ptab > svg { flex: none; color: var(--muted); }
.ui-asw-ptab-wrap:hover > .ui-asw-ptab { color: var(--ink); }
.ui-asw-ptab-wrap:not([data-on]):hover { background: var(--hover); }
.ui-asw-ptab-wrap[data-on] { background: var(--card); box-shadow: var(--card-shadow); }
.ui-asw-ptab-wrap[data-on] > .ui-asw-ptab { color: var(--ink); }
.ui-asw-ptab__name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-asw-ptab__close { position: absolute; top: 6px; right: 5px; display: grid; place-items: center; width: 16px; height: 16px; border-radius: 4px; color: var(--muted); opacity: 0; transition: opacity 120ms ease, background-color 120ms ease; }
.ui-asw-ptab-wrap:is(:hover, [data-on], :focus-within) > .ui-asw-ptab__close { opacity: 1; }
.ui-asw-ptab__close:hover { background: var(--hover); color: var(--ink); }
.ui-asw-ptab-new { display: grid; flex: none; place-items: center; width: 28px; height: 28px; border-radius: 7px; color: var(--muted); }
.ui-asw-ptab-new:hover { background: var(--hover); color: var(--ink); }

.ui-asw { display: flex; flex-direction: column; gap: 22px; padding: 0 2px; }
.ui-asw__address {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong), var(--shadow);
  color: var(--faint);
  cursor: text;
}
.ui-asw__address input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; font-size: 13px; color: var(--ink); }
.ui-asw__address input::placeholder { color: var(--placeholder); }
.ui-asw__section { display: flex; flex-direction: column; gap: 8px; }
.ui-asw__label { margin: 0; padding: 0 4px; font-size: 12px; line-height: 16px; font-weight: 500; color: var(--muted); }
.ui-asw__list { display: flex; flex-direction: column; padding: 4px; border-radius: 12px; background: var(--card); box-shadow: inset 0 0 0 0.5px var(--line-strong), var(--shadow); }
.ui-asw__row { position: relative; display: flex; align-items: center; border-radius: 8px; transition: background-color 140ms ease; }
.ui-asw__row + .ui-asw__row::before { content: ""; position: absolute; top: -0.5px; left: 44px; right: 8px; height: 1px; background: var(--line-soft); }
.ui-asw__row:hover { background: var(--hover); }
.ui-asw__open { display: flex; flex: 1; min-width: 0; align-items: center; gap: 10px; height: 40px; padding: 0 8px; border-radius: 8px; text-align: left; }
.ui-asw__source { height: 48px; }
.ui-asw__tile { display: grid; flex: none; place-items: center; width: 26px; height: 26px; border-radius: 7px; background: var(--chip); color: var(--text); }
.ui-asw__tile--mark { font-size: 11.5px; font-weight: 500; color: var(--muted); }
.ui-asw__text { display: flex; flex: 1; min-width: 0; flex-direction: column; }
.ui-asw__name { overflow: hidden; font-size: 13px; line-height: 18px; font-weight: 450; color: var(--ink); white-space: nowrap; text-overflow: ellipsis; }
.ui-asw__meta { overflow: hidden; font-size: 12px; line-height: 16px; color: var(--muted); white-space: nowrap; text-overflow: ellipsis; }
.ui-asw__kbd { flex: none; padding: 1px 6px; border-radius: 6px; background: var(--chip); font: inherit; font-size: 11px; line-height: 18px; color: var(--muted); transition: opacity 120ms ease; }
.ui-asw__more { position: absolute; top: 50%; right: 6px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; color: var(--muted); opacity: 0; translate: 0 -50%; transition: opacity 120ms ease, background-color 120ms ease; }
.ui-asw__row:is(:hover, :focus-within) .ui-asw__more { opacity: 1; }
.ui-asw__row:is(:hover, :focus-within) .ui-asw__kbd { opacity: 0; }
.ui-asw__more:hover { background: var(--chip); color: var(--ink); }

/* Workspace Artifact Views */
.ui-asw-art { display: flex; flex-direction: column; gap: 14px; padding: 2px 2px 12px; }
.ui-asw-art__head { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ui-asw-art__glyph { display: grid; flex: none; place-items: center; width: 28px; height: 28px; border-radius: 7px; background: var(--chip); color: var(--asw-file-doc); }
.ui-asw-art__glyph[data-type="sheet"] { color: var(--asw-file-sheet); }
.ui-asw-art__glyph[data-type="code"] { color: var(--asw-file-code); }
.ui-asw-art__title { display: grid; min-width: 0; }
.ui-asw-art__title b { overflow: hidden; font-size: 13px; font-weight: 500; line-height: 18px; white-space: nowrap; text-overflow: ellipsis; color: var(--ink); }
.ui-asw-art__title span { overflow: hidden; font-size: 12px; line-height: 16px; white-space: nowrap; text-overflow: ellipsis; color: var(--muted); }

.ui-asw-tb { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; margin: 0 -16px; padding: 0 12px 8px; box-shadow: inset 0 -0.5px 0 var(--line); }
.ui-asw-tb__group { display: inline-flex; align-items: center; gap: 2px; }
.ui-asw-tool { display: inline-flex; align-items: center; justify-content: center; gap: 2px; min-width: 26px; height: 26px; padding: 0 4px; border-radius: 6px; font-size: 12px; font-weight: 500; color: var(--muted); transition: background-color 120ms ease, color 120ms ease; }
.ui-asw-tool:hover { background: var(--hover); color: var(--ink); }
.ui-asw-tool[aria-pressed="true"], .ui-asw-tool[aria-expanded="true"] { background: var(--chip); color: var(--ink); }

.ui-asw-doc { min-height: 220px; padding: 4px 0 12px; font-size: 13px; line-height: 20px; color: var(--text); outline: none; }
.ui-asw-doc h1 { margin: 0 0 8px; font-size: 17px; font-weight: 500; line-height: 24px; color: var(--ink); }
.ui-asw-doc p { margin: 0 0 10px; }
.ui-asw-doc ul.ui-asw-bullets { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.ui-asw-doc code { padding: 1px 4px; border-radius: 4px; background: var(--chip); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--ink); }
.ui-asw-checklist { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ui-asw-checkitem { display: flex; align-items: flex-start; gap: 9px; width: 100%; text-align: left; font-size: 13px; line-height: 20px; color: var(--ink); }
.ui-asw-checkitem[data-done="true"] { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--faint); }
.ui-asw-checkitem__box { display: grid; place-items: center; flex: none; width: 14px; height: 14px; margin-top: 3px; border-radius: 4px; background: var(--card); box-shadow: inset 0 0 0 1px var(--line-strong); }
.ui-asw-checkitem[data-done="true"] .ui-asw-checkitem__box { background: var(--ink); box-shadow: none; color: var(--card); }
.ui-asw-dc__foot { margin: 8px -16px 0; padding: 8px 16px 0; font-size: 12px; line-height: 16px; color: var(--faint); font-variant-numeric: tabular-nums; box-shadow: inset 0 0.5px 0 var(--line); }

/* Sheet artifact */
.ui-asw-sh { display: flex; flex-direction: column; min-width: 0; }
.ui-asw-sh__bar { display: grid; grid-template-columns: 52px 22px minmax(0, 1fr); align-items: center; height: 28px; margin: 8px 0 10px; border-radius: 6px; box-shadow: inset 0 0 0 0.5px var(--line-strong); font-size: 12px; }
.ui-asw-sh__bar input { min-width: 0; height: 100%; padding: 0 8px; border: 0; background: none; font: inherit; color: var(--ink); outline: none; }
.ui-asw-sh__ref { box-shadow: inset -0.5px 0 0 var(--line-strong); text-align: center; color: var(--muted); }
.ui-asw-sh__fx { font-style: italic; text-align: center; color: var(--faint); }
.ui-asw-sh__wrap { margin: 0 -16px; overflow-x: auto; background: var(--card); }
.ui-asw-sh__grid { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
.ui-asw-sh__grid :is(th, td) { height: 26px; padding: 0 8px; white-space: nowrap; box-shadow: inset -0.5px -0.5px 0 var(--asw-grid); }
.ui-asw-sh__col, .ui-asw-sh__row, .ui-asw-sh__corner { background: var(--asw-rim); font-size: 11px; font-weight: 400; text-align: center; color: var(--faint); }
.ui-asw-sh__col[data-on], .ui-asw-sh__row[data-on] { background: var(--asw-sel-head); color: var(--ink); }
.ui-asw-sh__cell { position: relative; color: var(--ink); cursor: cell; }
.ui-asw-sh__cell[data-num] { text-align: right; }
.ui-asw-sh__cell[data-bold] { font-weight: 500; }
.ui-asw-sh__cell[data-sel] { background: var(--asw-sel-bg); box-shadow: inset 0 0 0 1.5px var(--accent); }
.ui-asw-sh__handle { position: absolute; right: -2px; bottom: -2px; width: 5px; height: 5px; background: var(--accent); box-shadow: 0 0 0 1px var(--card); }
.ui-asw-sh__status { display: flex; justify-content: flex-end; align-items: center; gap: 14px; height: 28px; margin: 0 -16px; padding: 0 16px; font-size: 12px; color: var(--muted); box-shadow: inset 0 0.5px 0 var(--asw-grid); }
.ui-asw-sh__status b { font-weight: 500; color: var(--ink); }

.ui-asw-term { padding: 12px; border-radius: 10px; background: var(--chip); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 19px; color: var(--ink); margin: 0; }
.ui-asw-notes { width: 100%; min-height: 240px; border: 0; resize: vertical; background: transparent; font: inherit; font-size: 13px; line-height: 20px; color: var(--ink); outline: none; }

/* ---------- Rich Command Palette (.ui-as-cmd > .ui-cmc) ---------- */
.ui-as-cmd {
  position: absolute;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: min(12vh, 96px) 16px 16px;
  background: rgba(0, 0, 0, 0.12);
  animation: ui-as-cmd-fade 180ms ease both;
}
:where(.dark, [data-theme="dark"]) .ui-as-cmd,
.ui-as[data-appearance="dark"] .ui-as-cmd { background: rgba(0, 0, 0, 0.45); }
.ui-cmc {
  width: 100%;
  max-width: 560px;
  overflow: hidden;
  border-radius: 14px;
  background: var(--card);
  box-shadow: 0 0 0 0.5px var(--line-strong), 0 24px 48px -12px rgba(0, 0, 0, 0.24);
  animation: ui-as-cmd-in 220ms var(--ease) both;
}
.ui-cmc__search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 12px 0 14px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
}
.ui-cmc__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  outline: none;
}
.ui-cmc__search input::placeholder { color: var(--placeholder); }
.ui-cmc__enter {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  background: var(--chip);
  color: var(--muted);
  font-size: 11px;
}
.ui-cmc__list {
  height: 356px;
  overflow-y: auto;
  padding: 6px;
  scrollbar-width: thin;
}
.ui-cmc__group { margin-bottom: 6px; }
.ui-cmc__group-label {
  padding: 8px 10px 4px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--faint);
}
.ui-cmc__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--ink);
  text-align: left;
  transition: background-color 100ms ease;
}
.ui-cmc__item[data-active="true"], .ui-cmc__item:hover { background: var(--hover); }
.ui-cmc__item[data-active="true"] { background: var(--select); }
.ui-cmc__icon { display: grid; place-items: center; flex: none; width: 18px; height: 18px; color: var(--muted); }
.ui-cmc__icon svg { width: 15px; height: 15px; }
.ui-cmc__title { font-weight: 500; color: var(--ink); white-space: nowrap; }
.ui-cmc__hint { color: var(--muted); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ui-cmc__keys { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; flex: none; }
.ui-cmc__keys kbd {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--chip);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font: inherit;
  font-size: 11px;
  color: var(--muted);
}
.ui-cmc__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 14px;
  border-top: 1px solid var(--line);
  background: var(--subtle);
  font-size: 11.5px;
  color: var(--muted);
}
.ui-cmc__foot-item { display: inline-flex; align-items: center; gap: 5px; }
.ui-cmc__foot kbd {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font: inherit;
  font-size: 10.5px;
  color: var(--text);
}
@keyframes ui-as-cmd-fade { from { opacity: 0; } }
@keyframes ui-as-cmd-in { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }

/* ---------- Destination Pages (Files, Integrations, Thread, Settings) ---------- */
.ui-as-page {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 34px 42px 56px;
}
.ui-as-page__inner {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.ui-as-page__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ui-as-page__crumb {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--muted);
  margin-bottom: 4px;
}
.ui-as-page__crumb button {
  color: var(--muted);
  border-radius: 5px;
  padding: 2px 5px;
  margin-left: -5px;
  transition: background-color 120ms ease, color 120ms ease;
}
.ui-as-page__crumb button:hover { background: var(--hover); color: var(--ink); }
.ui-as-page__title {
  margin: 0;
  font-size: 24px;
  line-height: 30px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.ui-as-page__sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 20px;
  color: var(--muted);
}
.ui-as-page__link {
  color: var(--accent);
  font-weight: 450;
  margin-left: 4px;
}
.ui-as-page__link:hover { text-decoration: underline; }

.ui-as-sec {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ui-as-sec__label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--muted);
}
.ui-as-sec__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--chip);
  font-size: 11px;
  font-weight: 500;
  color: var(--text);
}
.ui-as-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.ui-as-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: var(--chip);
}
.ui-as-seg__btn {
  height: 26px;
  padding: 0 11px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 450;
  color: var(--muted);
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.ui-as-seg__btn:hover { color: var(--ink); }
.ui-as-seg__btn[data-on] {
  background: var(--card);
  color: var(--ink);
  font-weight: 500;
  box-shadow: var(--card-shadow);
}
.ui-as-toolbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ui-as-input {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 10px;
  border-radius: 8px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  color: var(--muted);
}
.ui-as-input input {
  width: 152px;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 12.5px;
  color: var(--ink);
}
.ui-as-input input::placeholder { color: var(--placeholder); }
.ui-as-btn-sm {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font-size: 12.5px;
  font-weight: 450;
  color: var(--text);
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-as-btn-sm:hover { background: var(--hover); color: var(--ink); }
.ui-as-btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--button);
  color: var(--on-ink);
  font-size: 12.5px;
  font-weight: 500;
  transition: background-color 140ms ease;
}
.ui-as-btn-primary:hover { background: var(--button-hover); }

/* Inline Create Folder Bar */
.ui-as-create-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--subtle);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
}
.ui-as-create-bar input {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0 9px;
  border: 0;
  border-radius: 6px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font: inherit;
  font-size: 13px;
  color: var(--ink);
}

/* Folder Cards Grid / List */
.ui-as-folder-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.ui-as-folder-grid[data-view="list"] {
  grid-template-columns: 1fr;
  gap: 6px;
}
.ui-as-folder-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  text-align: left;
  transition: box-shadow 150ms ease, background-color 150ms ease, transform 150ms var(--ease);
}
.ui-as-folder-card:hover {
  box-shadow: var(--card-shadow-hover);
  transform: translateY(-1px);
}
.ui-as-folder-grid[data-view="list"] .ui-as-folder-card {
  flex-direction: row;
  align-items: center;
  padding: 10px 14px;
}
.ui-as-folder-card__icon {
  width: 34px;
  height: 34px;
  flex: none;
}
.ui-as-folder-grid[data-view="list"] .ui-as-folder-card__icon {
  width: 24px;
  height: 24px;
}
.ui-as-folder-card__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ui-as-folder-card__meta b {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-as-folder-card__meta span {
  font-size: 12px;
  color: var(--muted);
}

/* File Templates Grid */
.ui-as-template-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
.ui-as-template {
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
  border-radius: 12px;
  transition: transform 150ms var(--ease);
}
.ui-as-template:hover { transform: translateY(-2px); }
.ui-as-doc-thumb {
  position: relative;
  height: 142px;
  padding: 16px 16px 14px;
  border-radius: 12px;
  background: var(--subtle);
  box-shadow: var(--card-shadow);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: box-shadow 150ms ease;
}
.ui-as-template:hover .ui-as-doc-thumb { box-shadow: var(--card-shadow-hover); }
.ui-as-doc-sheet {
  position: relative;
  flex: 1;
  padding: 12px 12px 10px;
  border-radius: 7px;
  background: var(--card);
  box-shadow: 0 0 0 0.5px var(--line-strong), 0 4px 12px -6px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ui-as-doc-line {
  height: 5px;
  border-radius: 999px;
  background: var(--chip-hover);
}
.ui-as-doc-line--head {
  height: 7px;
  width: 56%;
  background: var(--line-strong);
  margin-bottom: 2px;
}
.ui-as-doc-badge {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #ffffff;
}
.ui-as-doc-badge[data-kind="PDF"] { background: #e5484d; }
.ui-as-doc-badge[data-kind="XLS"] { background: #2eb67d; }
.ui-as-doc-badge[data-kind="DOC"] { background: #2b7fff; }
.ui-as-template__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 2px;
}
.ui-as-template__info b {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
}
.ui-as-template__info span {
  font-size: 12px;
  color: var(--muted);
}

/* Folder File List inside opened folder */
.ui-as-file-list {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  overflow: hidden;
}
.ui-as-file-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  text-align: left;
  transition: background-color 120ms ease;
}
.ui-as-file-row + .ui-as-file-row { border-top: 1px solid var(--line-soft); }
.ui-as-file-row:hover { background: var(--hover); }
.ui-as-file-row__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 22px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  flex: none;
}
.ui-as-file-row__badge[data-kind="PDF"] { background: #e5484d; }
.ui-as-file-row__badge[data-kind="XLS"] { background: #2eb67d; }
.ui-as-file-row__badge[data-kind="DOC"] { background: #2b7fff; }
.ui-as-file-row__name { flex: 1; font-size: 13.5px; font-weight: 500; color: var(--ink); }
.ui-as-file-row__meta { font-size: 12px; color: var(--muted); }

/* Integrations Directory */
.ui-as-int-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.ui-as-int-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  transition: box-shadow 140ms ease;
}
.ui-as-int-card:hover { box-shadow: var(--card-shadow-hover); }
.ui-as-int-card__icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: var(--subtle);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  flex: none;
  font-size: 13px;
  font-weight: 700;
}
.ui-as-int-card__icon svg { width: 18px; height: 18px; }
.ui-as-int-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.ui-as-int-card__text b {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink);
}
.ui-as-int-card__text span {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-as-int-toggle {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--chip);
  color: var(--text);
  flex: none;
  transition: background-color 140ms ease, color 140ms ease, transform 120ms var(--ease);
}
.ui-as-int-toggle:hover { background: var(--chip-hover); color: var(--ink); }
.ui-as-int-toggle[data-connected="true"] {
  background: var(--ink);
  color: var(--on-ink);
}
.ui-as-int-toggle:active { transform: scale(0.92); }
.ui-as-int-more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  height: 30px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--muted);
  transition: background-color 120ms ease, color 120ms ease;
}
.ui-as-int-more:hover { background: var(--hover); color: var(--ink); }

/* Thread Header & Agents Strip */
.ui-as-thread-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: var(--as-head-h);
  padding: 0 46px 0 18px;
  border-bottom: 1px solid var(--line-soft);
}
.ui-as-thread-head__left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  color: var(--muted);
}
.ui-as-thread-head__home {
  padding: 3px 6px;
  border-radius: 6px;
  color: var(--muted);
  transition: background-color 120ms ease, color 120ms ease;
}
.ui-as-thread-head__home:hover { background: var(--hover); color: var(--ink); }
.ui-as-thread-head__title {
  color: var(--ink);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-as-agents-box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--subtle);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
}
.ui-as-agents-box__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
}
.ui-as-agents-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.ui-as-agent-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  font-size: 12px;
  font-weight: 450;
  color: var(--ink);
  transition: box-shadow 130ms ease, background-color 130ms ease;
}
.ui-as-agent-pill:hover { box-shadow: var(--card-shadow-hover); }
.ui-as-agent-pill[data-selected="true"] { box-shadow: inset 0 0 0 1px var(--accent), var(--shadow); }
.ui-as-agent-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2eb67d;
}
.ui-as-agent-dot[data-working="true"] {
  background: var(--accent);
  animation: ui-thinkc-pixel 1.1s ease-in-out infinite;
}
.ui-as-agent-detail {
  font-size: 12.5px;
  line-height: 18px;
  color: var(--text);
  padding-top: 2px;
}
.ui-as-orch-bar {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px 5px;
  font-size: 11.5px;
  color: var(--muted);
}
.ui-as-orch-bar b { font-weight: 500; color: var(--ink); }
.ui-as-art-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}
.ui-as-art-chip:hover { box-shadow: var(--card-shadow-hover); }

/* Right Workspace: Summer Launch Brief Tab */
.ui-asw-brief { display: flex; flex-direction: column; gap: 16px; }
.ui-asw-brief__tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--line);
  margin: -6px -14px 0;
  padding: 0 14px;
}
.ui-asw-brief__tab {
  position: relative;
  height: 32px;
  padding: 0 8px;
  font-size: 12.5px;
  font-weight: 450;
  color: var(--muted);
}
.ui-asw-brief__tab[data-on] { color: var(--ink); font-weight: 500; }
.ui-asw-brief__tab[data-on]::after {
  content: "";
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: -1px;
  height: 1.5px;
  background: var(--ink);
  border-radius: 2px;
}
.ui-asw-brief__hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  background: var(--subtle);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
}
.ui-asw-brief__hero b { display: block; font-size: 13.5px; font-weight: 550; color: var(--ink); }
.ui-asw-brief__hero span { font-size: 12px; color: var(--muted); }
.ui-asw-brief__pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11px;
  font-weight: 500;
  flex: none;
}
.ui-asw-brief__sec { display: flex; flex-direction: column; gap: 8px; }
.ui-asw-brief__lbl { font-size: 11.5px; font-weight: 500; color: var(--muted); }
.ui-asw-brief__radios { display: flex; flex-direction: column; gap: 6px; }
.ui-asw-brief__radio {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font-size: 12.5px;
  color: var(--text);
  text-align: left;
  transition: box-shadow 130ms ease, background-color 130ms ease;
}
.ui-asw-brief__radio[data-on] {
  box-shadow: inset 0 0 0 1.2px var(--ink);
  color: var(--ink);
  font-weight: 500;
}
.ui-asw-brief__tags { display: flex; flex-wrap: wrap; gap: 6px; }
.ui-asw-brief__tag {
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--chip);
  font-size: 11.5px;
  color: var(--text);
}
.ui-asw-brief__channels { display: flex; flex-direction: column; gap: 6px; }
.ui-asw-brief__ch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--subtle);
  font-size: 12.5px;
  color: var(--ink);
}
.ui-as-switch {
  position: relative;
  width: 30px;
  height: 17px;
  border-radius: 999px;
  background: var(--disabled);
  transition: background-color 160ms ease;
}
.ui-as-switch[data-on="true"] { background: var(--ink); }
.ui-as-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--card);
  transition: transform 160ms var(--ease);
}
.ui-as-switch[data-on="true"]::after { transform: translateX(13px); }
.ui-asw-brief__swatches { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.ui-asw-brief__swatch {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--card);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font-size: 12px;
  color: var(--ink);
}
.ui-asw-brief__swatch i {
  width: 16px;
  height: 16px;
  border-radius: 5px;
  box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.12);
}

/* Workspace Settings (Members, Billing, Profile) */
.ui-as-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.ui-as-stat {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ui-as-stat span { font-size: 12px; color: var(--muted); }
.ui-as-stat b { font-size: 20px; font-weight: 550; color: var(--ink); font-variant-numeric: tabular-nums; }
.ui-as-table {
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  overflow: hidden;
}
.ui-as-table__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}
.ui-as-table__row + .ui-as-table__row { border-top: 1px solid var(--line-soft); }
.ui-as-table__info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.ui-as-table__info b { font-size: 13.5px; font-weight: 500; color: var(--ink); }
.ui-as-table__info span { font-size: 12px; color: var(--muted); }
.ui-as-role-pill {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--chip);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--text);
}
.ui-as-meter-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ui-as-meter {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ui-as-meter__top { display: flex; justify-content: space-between; font-size: 12.5px; }
.ui-as-meter__top b { font-weight: 500; color: var(--ink); }
.ui-as-meter__top span { color: var(--muted); font-variant-numeric: tabular-nums; }
.ui-as-meter__track { height: 5px; border-radius: 999px; background: var(--chip-hover); overflow: hidden; }
.ui-as-meter__track i { display: block; height: 100%; border-radius: 999px; background: var(--ink); }
.ui-as-form-card {
  padding: 18px;
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--card-shadow);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ui-as-field { display: flex; flex-direction: column; gap: 6px; }
.ui-as-field label { font-size: 12px; font-weight: 500; color: var(--muted); }
.ui-as-field input {
  height: 34px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: var(--subtle);
  box-shadow: inset 0 0 0 0.5px var(--line-strong);
  font: inherit;
  font-size: 13.5px;
  color: var(--ink);
}
.ui-as-pref-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
}
.ui-as-pref-row + .ui-as-pref-row { border-top: 1px solid var(--line-soft); }
.ui-as-pref-row b { display: block; font-size: 13.5px; font-weight: 500; color: var(--ink); }
.ui-as-pref-row span { font-size: 12px; color: var(--muted); }

@container ui-as (max-width: 1040px) {
  .ui-as-folder-grid, .ui-as-template-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ui-as-int-grid, .ui-as-meter-list { grid-template-columns: 1fr; }
}

/* ---------- Toast ---------- */
.ui-as-toast {
  position: absolute;
  z-index: 50;
  left: 50%;
  bottom: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--ink);
  font-size: 12.5px;
  color: var(--on-ink);
  box-shadow: 0 10px 24px -8px rgba(0, 0, 0, 0.35);
  translate: -50% 0;
  animation: ui-as-toast-in 220ms var(--ease) both;
}
@keyframes ui-as-toast-in { from { opacity: 0; transform: translateY(8px) scale(0.96); } }

@container ui-start (max-width: 650px) {
  .ui-as-chips { grid-template-columns: repeat(3, auto); justify-content: center; justify-items: center; gap: 7px 8px; }
  .ui-as-chips__row { display: contents; }
  .ui-as-chip[data-n="6"] { display: none; }
}
@container ui-start (max-width: 460px) {
  .ui-as-chips { grid-template-columns: repeat(2, auto); }
  .ui-as-chip:is([data-n="4"], [data-n="5"]) { display: none; }
}
@container ui-as (max-width: 900px) {
  .ui-as-app > .ui-as-main { grid-row: 1; grid-column: 1 / -1; margin-left: var(--frame-gap); }
  .ui-as-app > .ui-as-side {
    position: absolute; z-index: 50; top: 0; bottom: 0; left: 0;
    width: min(264px, calc(100% - 56px));
    background: var(--page);
    border-radius: 0 18px 18px 0;
    box-shadow: 0 0 0 0.5px var(--line-strong), 0 24px 48px -12px rgba(0, 0, 0, 0.28);
  }
  .ui-as-app:not([data-drawer]) > .ui-as-side { visibility: hidden; translate: calc(-100% - 24px) 0; }
  .ui-as-app[data-drawer] > .ui-as-side { visibility: visible; translate: 0 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ui-as *, .ui-as *::before, .ui-as *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
  }
}
`;

function useStyle(id: string, css: string) {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById(id)) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
  }, [id, css]);
}

const INITIAL_FOLDERS: SidebarFolder[] = [
  { id: "q3-campaign", name: "Q3 Campaign", scope: "Shared", fileCount: 5 },
  { id: "brand-assets", name: "Brand assets", scope: "Shared", fileCount: 3 },
  { id: "hiring", name: "Hiring", scope: "Private", fileCount: 4 },
  { id: "research", name: "Research", scope: "Private", fileCount: 2 },
];

const FOLDER_FILES: FolderFileItem[] = [
  { id: "ff-1", folderId: "q3-campaign", name: "q3-launch-checklist.md", type: "DOC", updated: "Updated 2h ago", tabKind: "doc-checklist", tabTitle: "q3-launch-checklist.md" },
  { id: "ff-2", folderId: "q3-campaign", name: "q3-launch-budget.csv", type: "XLS", updated: "Updated yesterday", tabKind: "sheet-budget", tabTitle: "q3-launch-budget.csv" },
  { id: "ff-3", folderId: "q3-campaign", name: "Summer-Campaign-Brief.pdf", type: "PDF", updated: "Updated 3d ago", tabKind: "brief-summer", tabTitle: "Summer launch" },
  { id: "ff-4", folderId: "brand-assets", name: "design-tokens-naming.md", type: "DOC", updated: "Updated Mon", tabKind: "doc-tokens", tabTitle: "design-tokens-naming.md" },
  { id: "ff-5", folderId: "brand-assets", name: "Brand-Guidelines.pdf", type: "PDF", updated: "Updated last week", tabKind: "doc-tokens", tabTitle: "design-tokens-naming.md" },
  { id: "ff-6", folderId: "hiring", name: "Design-Interview-Rubric.doc", type: "DOC", updated: "Updated Tue", tabKind: "doc-checklist", tabTitle: "q3-launch-checklist.md" },
  { id: "ff-7", folderId: "research", name: "GEO-Paper-Notes.pdf", type: "PDF", updated: "Updated 4d ago", tabKind: "doc-paper", tabTitle: "geo-paper.md" },
];

const INITIAL_TEMPLATES: TemplateItem[] = [
  { id: "tpl-1", title: "Brand-Guidelines", badge: "PDF", kindLabel: "PDF", owner: "Jonas Weber", scope: "Shared", mine: false, tabKind: "doc-tokens", tabTitle: "design-tokens-naming.md" },
  { id: "tpl-2", title: "Campaign-Budget", badge: "XLS", kindLabel: "Spreadsheet", owner: "Jonas Weber", scope: "Shared", mine: false, tabKind: "sheet-budget", tabTitle: "q3-launch-budget.csv" },
  { id: "tpl-3", title: "Design-Book", badge: "DOC", kindLabel: "Document", owner: "Alex Morgan", scope: "Private", mine: true, tabKind: "doc-checklist", tabTitle: "q3-launch-checklist.md" },
  { id: "tpl-4", title: "Weekly-Report", badge: "XLS", kindLabel: "Spreadsheet", owner: "Alex Morgan", scope: "Private", mine: true, tabKind: "sheet-budget", tabTitle: "q3-launch-budget.csv" },
];

const INTEGRATIONS_CATALOG: IntegrationItem[] = [
  { id: "slack", name: "Slack", desc: "Search channels, threads and direct messages", category: "Popular", color: "#4A154B", mark: "S" },
  { id: "notion", name: "Notion", desc: "Read pages, databases and team wikis", category: "Popular", color: "#18181b", mark: "N" },
  { id: "linear", name: "Linear", desc: "Look up issues, projects and cycles", category: "Popular", color: "#5E6AD2", mark: "L" },
  { id: "figma", name: "Figma", desc: "Inspect files, frames and comments", category: "Popular", color: "#F24E1E", mark: "F" },
  { id: "github", name: "GitHub", desc: "Pull requests, issues and commits", category: "Popular", color: "#24292F", mark: "G" },
  { id: "hubspot", name: "HubSpot", desc: "Contacts, deals and activity notes", category: "Popular", color: "#FF7A59", mark: "H" },
  { id: "stripe", name: "Stripe", desc: "Invoices, subscriptions and revenue metrics", category: "Popular", overflow: true, color: "#635BFF", mark: "S" },
  { id: "zapier", name: "Zapier", desc: "Trigger zaps and automate handoffs", category: "Popular", overflow: true, color: "#FF4F00", mark: "Z" },
  { id: "jira", name: "Jira", desc: "Track sprints, epics and release tickets", category: "Popular", overflow: true, color: "#0052CC", mark: "J" },
  { id: "salesforce", name: "Salesforce", desc: "Accounts, opportunities and pipeline notes", category: "Popular", overflow: true, color: "#00A1E0", mark: "SF" },
  { id: "gdrive", name: "Google Drive", desc: "Search docs, slides and spreadsheets", category: "Google", color: "#0F9D58", mark: "GD" },
  { id: "gcal", name: "Google Calendar", desc: "Check availability and schedule meetings", category: "Google", color: "#4285F4", mark: "GC" },
  { id: "ganalytics", name: "Google Analytics", desc: "Pull traffic, funnels and campaign metrics", category: "Google", color: "#E37400", mark: "GA" },
  { id: "zoom", name: "Zoom", desc: "Read meeting recordings and transcripts", category: "Communication", color: "#2D8CFF", mark: "Z" },
  { id: "discord", name: "Discord", desc: "Search community channels and threads", category: "Communication", color: "#5865F2", mark: "D" },
  { id: "intercom", name: "Intercom", desc: "Review customer conversations and tags", category: "Communication", color: "#1F8DED", mark: "I" },
  { id: "calendly", name: "Calendly", desc: "Check booking links and upcoming calls", category: "Communication", color: "#006BFF", mark: "C" },
  { id: "typeform", name: "Typeform", desc: "Summarize survey responses and scores", category: "Communication", color: "#262627", mark: "T" },
  { id: "dropbox", name: "Dropbox", desc: "Access shared project folders and assets", category: "Communication", color: "#0061FF", mark: "DB" },
  { id: "mixpanel", name: "Mixpanel", desc: "Query retention, cohorts and product events", category: "Communication", overflow: true, color: "#7856FF", mark: "M" },
  { id: "make", name: "Make", desc: "Run connected scenarios from any chat", category: "Communication", overflow: true, color: "#6D00CC", mark: "Mk" },
  { id: "airtable", name: "Airtable", desc: "Sync editorial calendars and product tables", category: "Communication", overflow: true, color: "#18BFFF", mark: "A" },
];

const INITIAL_MEMBERS = [
  { id: "m-1", name: "Alex Morgan", email: "alex.morgan@acme.com", role: "Owner", team: "Product" },
  { id: "m-2", name: "Jonas Weber", email: "jonas.weber@acme.com", role: "Admin", team: "Brand" },
  { id: "m-3", name: "Maya Lin", email: "maya.lin@acme.com", role: "Member", team: "Growth" },
  { id: "m-4", name: "Samir Patel", email: "samir.patel@acme.com", role: "Member", team: "Engineering" },
  { id: "m-5", name: "Elena Rossi", email: "elena.rossi@acme.com", role: "Member", team: "Design" },
  { id: "m-6", name: "Lucas Meyer", email: "lucas.meyer@acme.com", role: "Member", team: "Operations" },
];

const PRESET_THREADS: Record<string, PresetThread> = {
  "c-q3-1": {
    intro: "I'll pull your bestseller first, then line up the creative generation.",
    openBrief: true,
    agents: [
      { name: "Campaign manager", status: "done", detail: "Locked launch window (Sep 18–30) and mapped Instagram, TikTok, and Facebook deliverables." },
      { name: "Brand research", status: "done", detail: "Pulled Linen Overshirt specs ($89 · 412 sold this month) and warm neutral palette." },
      { name: "Creative pipeline", status: "working", detail: "Generating 6 desire-driven opening hooks and 3 storyboards for vertical video." },
      { name: "Audience research", status: "done", detail: "Clustered top customer quotes around breathable travel layering and effortless fit." },
      { name: "Creative direction", status: "working", detail: "Pairing Sand & Olive studio frames with crisp 5-word headline treatments." },
    ],
    turns: [
      {
        id: "preset-q3-1",
        userText: "Desire-driven",
        thinkingDone: true,
        thinkingOpen: false,
        thinkingDuration: "3m 38s",
        steps: [
          "Pulled top-selling SKU from Shopify (Linen Overshirt · 412 sold)",
          "Analyzed 84 recent five-star reviews for desire cues",
          "Dispatched 5 specialist agents on the Summer launch brief",
          "Synced selling angle, channels, and palette to Workspace",
        ],
        activeStep: 4,
        fullParagraphs: [
          "Pulled your top seller — Linen Overshirt ($89 · 412 sold this month). Desire-driven is locked in as the lead angle and synced to the Summer launch brief on the right.",
          "1. “The one layer you pack first and never take off.” — pairs tactile close-up linen texture with golden-hour street motion.",
          "2. “412 people replaced their blazer with this last month.” — turns real demand into quiet social proof without sounding loud.",
          "3. “Cool at 28°C, sharp at dinner.” — bridges warm-weather comfort and evening versatility in five words.",
        ],
        shownWords: 999,
      },
    ],
  },
  "c-pinned-1": {
    suggestedArtifact: { kind: "doc-checklist", title: "q3-launch-checklist.md", label: "Open Q3 launch checklist" },
    turns: [
      {
        id: "preset-pinned-1",
        userText: "Tighten our Q3 launch messaging into three headline options for the hero.",
        thinkingDone: true,
        thinkingOpen: false,
        thinkingDuration: "1m 14s",
        steps: ["Read Q3 launch checklist", "Checked Brand assets tone guide", "Drafted three hero directions"],
        activeStep: 3,
        fullParagraphs: [
          "Here are three hero directions aligned with your Q3 launch checklist:",
          "1. Clarity first: “One workspace for your team and every agent you run.”",
          "2. Outcome first: “Go from rough brief to shipped campaign in one thread.”",
          "3. Quiet confidence: “Tools that wait for approval — and move fast once you say go.”",
        ],
        shownWords: 999,
      },
    ],
  },
  "c-q3-2": {
    suggestedArtifact: { kind: "sheet-budget", title: "q3-launch-budget.csv", label: "Open Q3 launch budget" },
    turns: [
      {
        id: "preset-q3-2",
        userText: "Break down the Q3 launch budget by channel and flag where we can reallocate.",
        thinkingDone: true,
        thinkingOpen: false,
        thinkingDuration: "52s",
        steps: ["Loaded q3-launch-budget.csv", "Computed totals across Search, Social, Newsletter, Events"],
        activeStep: 2,
        fullParagraphs: [
          "Total committed Q3 spend is $15,700 across four channels: Search ($7,200), Social ($4,800), Events ($2,500), and Newsletter ($1,200).",
          "Shifting $400/week from broad Search terms into Social retargeting keeps total spend flat while lifting projected trial signups by ~14%.",
        ],
        shownWords: 999,
      },
    ],
  },
};

const INITIAL_CHATS: SidebarChat[] = [
  { id: "c-pinned-1", title: "Q3 launch messaging", pinned: true },
  { id: "c-q3-1", title: "Ad hooks for the linen overshirt", folderId: "q3-campaign", unread: true },
  { id: "c-q3-2", title: "Q3 budget split by channel", folderId: "q3-campaign" },
  { id: "c-brand-1", title: "Logo usage on partner sites", folderId: "brand-assets" },
  { id: "c-hiring-1", title: "Interview questions for designers", folderId: "hiring" },
  { id: "c-res-1", title: "Competitor pricing comparison", folderId: "research" },
  { id: "c-res-2", title: "Summary of last week's reviews", folderId: "research" },
  { id: "c-chat-1", title: "Onboarding email draft" },
  { id: "c-chat-2", title: "August content calendar" },
];

const INITIAL_NEWS: NewsItem[] = [
  { id: "news-1", title: "Shared folders" },
  { id: "news-2", title: "Scheduled chats" },
];

const INITIAL_GUIDE_GROUPS: GuideGroup[] = [
  {
    id: "workspace",
    title: "Set up your workspace",
    tasks: [
      { id: "g-1", label: "Name your workspace", done: true },
      { id: "g-2", label: "Invite your teammates" },
      { id: "g-3", label: "Connect your first app" },
    ],
  },
  {
    id: "working",
    title: "Start working",
    tasks: [
      { id: "g-4", label: "Create a folder" },
      { id: "g-5", label: "Start your first chat" },
      { id: "g-6", label: "Upload a file" },
    ],
  },
  {
    id: "personalize",
    title: "Make it yours",
    tasks: [
      { id: "g-7", label: "Add a profile picture" },
      { id: "g-8", label: "Choose your notifications" },
    ],
  },
];

const INITIAL_CHECKLIST: ChecklistItem[] = [
  { id: "chk-1", text: "Pricing page copy final", done: true },
  { id: "chk-2", text: "Changelog drafted", done: true },
  { id: "chk-3", text: "Onboarding emails scheduled", done: false },
  { id: "chk-4", text: "Support macros updated", done: false },
  { id: "chk-5", text: "Launch post reviewed", done: false },
];

const INITIAL_SHEET: string[][] = [
  ["Channel", "Weekly", "Weeks", "Total"],
  ["Search", "1200", "6", "=B2*C2"],
  ["Social", "800", "6", "=B3*C3"],
  ["Newsletter", "300", "4", "=B4*C4"],
  ["Events", "2500", "1", "=B5*C5"],
  ["Total", "=SUM(B2:B5)", "", "=SUM(D2:D5)"],
  ["", "", "", ""],
  ["", "", "", ""],
  ["", "", "", ""],
  ["", "", "", ""],
];

const QUICK_CHIPS = [
  { id: "knowledge", label: "Company knowledge", skelW: 146 },
  { id: "document", label: "Create document", skelW: 130 },
  { id: "presentation", label: "Create presentation", skelW: 144 },
  { id: "table", label: "Create table", skelW: 108 },
  { id: "image", label: "Generate image", skelW: 124 },
  { id: "research", label: "Deep research", skelW: 118 },
  { id: "visualize", label: "Visualize data", skelW: 114 },
];

const APPROVAL_MODES = [
  { id: "request", label: "Request approval", desc: "Always ask before editing outside files or using the internet" },
  { id: "approve", label: "Approve for me", desc: "Only ask for potentially unsafe actions" },
  { id: "full", label: "Full access", desc: "Unrestricted access to the internet and all files on your computer", danger: true },
];

const MODEL_OPTIONS = [
  { id: "Auto", provider: "auto" },
  { id: "Claude Fable 5.1", provider: "claude" },
  { id: "Claude Opus 5.5", provider: "claude" },
  { id: "Claude Sonnet 5.5", provider: "claude" },
  { id: "Claude Haiku 5.5", provider: "claude" },
  { id: "GPT-5", provider: "openai" },
  { id: "GPT-5 mini", provider: "openai" },
];

const APPS_LIST = [
  { id: "gmail", name: "Gmail" },
  { id: "slack", name: "Slack" },
  { id: "clickup", name: "ClickUp" },
];

const LANGUAGES = [
  { id: "en", name: "English" },
  { id: "de", name: "Deutsch" },
  { id: "fr", name: "Français" },
  { id: "es", name: "Español" },
];

const CMD_ITEMS: CmdItem[] = [
  { id: "email", group: "Suggestions", title: "Write an email", hint: "Gmail", kbd: ["⌘", "1"], icon: "gmail" },
  { id: "ask", group: "Suggestions", title: "Ask assistant", hint: "Summaries, drafts, answers", kbd: ["⌘", "2"], icon: "sparkle" },
  { id: "task", group: "Suggestions", title: "Create a task", hint: "ClickUp", kbd: ["⌘", "3"], icon: "clickup" },
  { id: "crm", group: "Suggestions", title: "Add contact to CRM", hint: "HubSpot", kbd: ["⌘", "4"], icon: "hubspot" },
  { id: "meeting", group: "Suggestions", title: "Schedule a meeting", hint: "Google Calendar", kbd: ["⌘", "5"], icon: "calendar" },
  { id: "update", group: "Share", title: "Post an update", hint: "#team-updates", icon: "slack" },
  { id: "notion", group: "Share", title: "Save as page", hint: "Notion · Meeting notes", icon: "notion" },
  { id: "new-doc", group: "General", title: "New document", kbd: ["N"], icon: "doc" },
  { id: "invite", group: "General", title: "Invite teammates", kbd: ["I"], icon: "invite" },
  { id: "upload", group: "General", title: "Upload files", kbd: ["U"], icon: "upload" },
  { id: "dark-mode", group: "General", title: "Switch to dark mode", kbd: ["⇧", "D"], icon: "moon" },
  { id: "go-chat", group: "Go to", title: "New chat", icon: "chat" },
  { id: "go-folders", group: "Go to", title: "Folders", icon: "folder" },
  { id: "go-integrations", group: "Go to", title: "Integrations", icon: "grid" },
  { id: "go-q3", group: "Go to", title: "Q3 Campaign", icon: "folder" },
  { id: "go-brand", group: "Go to", title: "Brand assets", icon: "folder" },
  { id: "go-hiring", group: "Go to", title: "Hiring", icon: "folder" },
  { id: "go-research", group: "Go to", title: "Research", icon: "folder" },
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning! What's next on your list?";
  if (h < 18) return "Good afternoon! What's next on your list?";
  return "Good evening! What's next on your list?";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function evalSheetCell(grid: string[][], r: number, c: number, depth = 0): string {
  if (depth > 8) return "#ERR";
  const raw = (grid[r]?.[c] ?? "").trim();
  if (!raw.startsWith("=")) return raw;
  const expr = raw.slice(1).trim().toUpperCase();
  const sumMatch = expr.match(/^SUM\(([A-D])(\d+):([A-D])(\d+)\)$/);
  if (sumMatch) {
    const c1 = sumMatch[1].charCodeAt(0) - 65;
    const r1 = parseInt(sumMatch[2], 10) - 1;
    const c2 = sumMatch[3].charCodeAt(0) - 65;
    const r2 = parseInt(sumMatch[4], 10) - 1;
    let total = 0;
    for (let rr = Math.min(r1, r2); rr <= Math.max(r1, r2); rr++) {
      for (let cc = Math.min(c1, c2); cc <= Math.max(c1, c2); cc++) {
        const val = parseFloat(evalSheetCell(grid, rr, cc, depth + 1).replace(/[^0-9.-]/g, ""));
        if (!Number.isNaN(val)) total += val;
      }
    }
    return String(total);
  }
  const mulMatch = expr.match(/^([A-D])(\d+)\*([A-D])(\d+)$/);
  if (mulMatch) {
    const a = parseFloat(evalSheetCell(grid, parseInt(mulMatch[2], 10) - 1, mulMatch[1].charCodeAt(0) - 65, depth + 1));
    const b = parseFloat(evalSheetCell(grid, parseInt(mulMatch[4], 10) - 1, mulMatch[3].charCodeAt(0) - 65, depth + 1));
    if (!Number.isNaN(a) && !Number.isNaN(b)) return String(a * b);
  }
  const diffMatch = expr.match(/^([A-D])(\d+)-([A-D])(\d+)$/);
  if (diffMatch) {
    const a = parseFloat(evalSheetCell(grid, parseInt(diffMatch[2], 10) - 1, diffMatch[1].charCodeAt(0) - 65, depth + 1));
    const b = parseFloat(evalSheetCell(grid, parseInt(diffMatch[4], 10) - 1, diffMatch[3].charCodeAt(0) - 65, depth + 1));
    if (!Number.isNaN(a) && !Number.isNaN(b)) return String(a - b);
  }
  return "#ERR";
}

function formatSheetValue(val: string, colIdx: number, fmt: "general" | "number" | "percent" | "currency"): string {
  if (val === "") return "";
  const n = Number(val);
  if (Number.isNaN(n)) return val;
  if (fmt === "currency" || colIdx === 3) {
    return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (fmt === "percent") return `${(n * 100).toFixed(0)}%`;
  if (fmt === "number" || colIdx === 1) return n.toLocaleString();
  return String(n);
}

/* ---------- Icons ---------- */
function PanelLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M2 12C2 8.31087 2 6.4663 2.81382 5.15877C3.1149 4.67502 3.48891 4.25427 3.91891 3.91554C5.08116 3 6.72077 3 10 3H14C17.2792 3 18.9188 3 20.0811 3.91554C20.5111 4.25427 20.8851 4.67502 21.1862 5.15877C22 6.4663 22 8.31087 22 12C22 15.6891 22 17.5337 21.1862 18.8412C20.8851 19.325 20.5111 19.7457 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7457 3.1149 19.325 2.81382 18.8412C2 17.5337 2 15.6891 2 12Z" />
      <path d="M9.5 3L9.5 21" strokeLinejoin="round" />
      <path d="M5 7H6M5 10H6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PanelRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M2 12C2 8.3109 2 6.46633 2.81382 5.1588C3.1149 4.67505 3.48891 4.2543 3.91891 3.91557C5.08116 3.00003 6.72077 3.00003 10 3.00003H14C17.2792 3.00003 18.9188 3.00003 20.0811 3.91557C20.5111 4.2543 20.8851 4.67505 21.1862 5.1588C22 6.46633 22 8.3109 22 12C22 15.6892 22 17.5337 21.1862 18.8413C20.8851 19.325 20.5111 19.7458 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7458 3.1149 19.325 2.81382 18.8413C2 17.5337 2 15.6892 2 12Z" />
      <path d="M14.5 3.00003L14.5 21" strokeLinejoin="round" />
      <path d="M18 7.00006H19M18 10.0001H19" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronDown({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" />
    </svg>
  );
}

function ChevronRight({ size = 13, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18" />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg className="ui-as-menu__check" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

function SearchIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 17L21 21" />
      <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
    </svg>
  );
}

function CloseIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085" />
    </svg>
  );
}

function MenuIcon({ name }: { name: string }) {
  const p = { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  switch (name) {
    case "invite":
      return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></svg>;
    case "settings":
      return <svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>;
    case "analytics":
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 16v-4M12 16V8M16 16v-6" /></svg>;
    case "billing":
      return <svg {...p}><rect x="2" y="5" width="20" height="14" rx="2.5" /><path d="M2 10h20" /></svg>;
    case "usage":
      return <svg {...p}><path d="M3 12h4l3-7 4 14 3-7h4" /></svg>;
    case "members":
      return <svg {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case "info":
      return <svg {...p}><circle cx="12" cy="12" r="9.5" /><path d="M12 16v-4M12 8h.01" /></svg>;
    case "switch":
      return <svg {...p}><path d="M17 4l4 4-4 4M21 8H7M7 20l-4-4 4-4M3 16h14" /></svg>;
    case "language":
      return <svg {...p}><path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" /></svg>;
    case "palette":
      return <svg {...p}><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.75 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9Z" /></svg>;
    case "plug":
      return <svg {...p}><path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" /></svg>;
    case "download":
      return <svg {...p}><path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16" /></svg>;
    case "clock":
      return <svg {...p}><circle cx="12" cy="12" r="9.5" /><path d="M12 7v5l3 2" /></svg>;
    case "logout":
      return <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>;
    case "rename":
      return <svg {...p}><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>;
    case "pin":
      return <svg {...p}><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></svg>;
    case "unread":
      return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M21 12a9 9 0 1 1-9-9" /></svg>;
    case "folder":
      return <svg {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></svg>;
    case "section":
      return <svg {...p}><path d="M4 6h16M4 12h16M4 18h10" /></svg>;
    case "share":
      return <svg {...p}><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" /></svg>;
    case "copy":
      return <svg {...p}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>;
    case "external":
      return <svg {...p}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" /></svg>;
    case "archive":
      return <svg {...p}><rect x="2" y="4" width="20" height="5" rx="1.5" /><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M10 13h4" /></svg>;
    case "clip":
      return <svg {...p}><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>;
    case "goal":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg>;
    case "plan":
      return <svg {...p}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>;
    case "record":
      return <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" fill="currentColor" /></svg>;
    case "sun":
      return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>;
    case "moon":
      return <svg {...p}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" /></svg>;
    case "monitor":
      return <svg {...p}><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></svg>;
    case "upload":
      return <svg {...p}><path d="M12 15V3m0 0-4 4m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>;
    case "doc":
      return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg>;
    case "plus":
      return <svg {...p}><path d="M12 5v14M5 12h14" /></svg>;
    default:
      return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="3" /></svg>;
  }
}

function FlagSvg({ code }: { code: string }) {
  if (code === "de") {
    return <svg className="ui-as-flag" viewBox="0 0 16 11"><rect width="16" height="3.67" fill="#111" /><rect y="3.67" width="16" height="3.67" fill="#D00" /><rect y="7.34" width="16" height="3.66" fill="#FFCE00" /></svg>;
  }
  if (code === "fr") {
    return <svg className="ui-as-flag" viewBox="0 0 16 11"><rect width="5.33" height="11" fill="#002395" /><rect x="5.33" width="5.34" height="11" fill="#FFF" /><rect x="10.67" width="5.33" height="11" fill="#ED2939" /></svg>;
  }
  if (code === "es") {
    return <svg className="ui-as-flag" viewBox="0 0 16 11"><rect width="16" height="2.75" fill="#AA151B" /><rect y="2.75" width="16" height="5.5" fill="#F1BF00" /><rect y="8.25" width="16" height="2.75" fill="#AA151B" /></svg>;
  }
  return (
    <svg className="ui-as-flag" viewBox="0 0 16 11">
      <rect width="16" height="11" fill="#012169" />
      <path d="M0 0l16 11M16 0L0 11" stroke="#FFF" strokeWidth="2" />
      <path d="M0 0l16 11M16 0L0 11" stroke="#C8102E" strokeWidth="1" />
      <path d="M8 0v11M0 5.5h16" stroke="#FFF" strokeWidth="3.2" />
      <path d="M8 0v11M0 5.5h16" stroke="#C8102E" strokeWidth="1.8" />
    </svg>
  );
}

function ClaudeBrandIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="#D97757" strokeWidth="2.1" strokeLinecap="round">
        <path d="M12 3.2v5.2M12 15.6v5.2M3.2 12h5.2M15.6 12h5.2M5.8 5.8l3.7 3.7M14.5 14.5l3.7 3.7M18.2 5.8l-3.7 3.7M9.5 14.5l-3.7 3.7" />
      </g>
    </svg>
  );
}

function WorkspaceMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" opacity="0.55" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" opacity="0.55" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

function GmailLogo({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 56.4108 44.8722" fill="none" aria-hidden="true">
      <path d="M44.2255 5.76727H56.4051V41.0239C56.4051 43.148 54.683 44.8701 52.5589 44.8701H46.1486C45.8961 44.8701 45.646 44.8204 45.4127 44.7237C45.1794 44.6271 44.9674 44.4854 44.7888 44.3069C44.6102 44.1283 44.4686 43.9163 44.3719 43.683C44.2753 43.4497 44.2255 43.1996 44.2255 42.947V5.76727Z" fill={`url(#${uid}-gm0)`} />
      <path d="M12.1796 5.76727H0V41.0239C0 43.148 1.72213 44.8701 3.84618 44.8701H10.2565C10.509 44.8701 10.7591 44.8204 10.9924 44.7237C11.2257 44.6271 11.4377 44.4854 11.6163 44.3069C11.7949 44.1283 11.9365 43.9163 12.0332 43.683C12.1298 43.4497 12.1796 43.1996 12.1796 42.947V5.76727Z" fill="#FC413D" />
      <path d="M10.0085 1.42778C7.43377 -0.736342 3.5924 -0.403647 1.42828 2.17105C-0.735843 4.74543 -0.403148 8.58681 2.17155 10.7512L26.5557 31.2479C27.0178 31.6362 27.602 31.8492 28.2056 31.8492C28.8091 31.8492 29.3934 31.6362 29.8554 31.2479L54.2396 10.7509C56.814 8.58681 57.1467 4.74543 54.9825 2.17073C52.8184 -0.403648 48.977 -0.736342 46.4027 1.42778L28.2054 16.724L10.0085 1.42778Z" fill={`url(#${uid}-gm1)`} />
      <defs>
        <linearGradient id={`${uid}-gm0`} x1="50.3153" y1="5.76727" x2="50.3153" y2="44.8701" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60D673" /><stop offset="0.39" stopColor="#0EBC5F" /><stop offset="0.62" stopColor="#00A9BB" /><stop offset="1" stopColor="#3186FF" />
        </linearGradient>
        <linearGradient id={`${uid}-gm1`} x1="0" y1="6.45153" x2="56.4107" y2="6.45153" gradientUnits="userSpaceOnUse">
          <stop offset="0.08" stopColor="#FF63A0" /><stop offset="0.5" stopColor="#FC413D" /><stop offset="0.86" stopColor="#FEB10C" /><stop offset="0.96" stopColor="#FFDB0F" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SlackLogo() {
  return (
    <svg viewBox="0 0 49.883 49.877" fill="none" aria-hidden="true">
      <path d="M18.3549 10.4784C15.4713 10.4784 13.1157 8.12279 13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V10.4784H18.3549Z" fill="#36C5F0" />
      <path d="M18.3575 13.12C21.2411 13.12 23.5967 15.4756 23.5967 18.3592C23.5967 21.2428 21.2411 23.5984 18.3575 23.5984H5.2392C2.35561 23.5984 0 21.2428 0 18.3592C0 15.4756 2.35561 13.12 5.2392 13.12H18.3575Z" fill="#36C5F0" />
      <g transform="translate(26.28 0)">
        <path d="M13.1244 18.3592C13.1244 15.4756 15.48 13.12 18.3636 13.12C21.2472 13.12 23.6028 15.4756 23.6028 18.3592C23.6028 21.2428 21.2472 23.5984 18.3636 23.5984H13.1244V18.3592Z" fill="#2EB67D" />
        <path d="M10.4785 18.3575C10.4785 21.2411 8.12286 23.5967 5.23927 23.5967C2.35568 23.5967 0 21.2411 0 18.3575V5.2392C0 2.35561 2.35568 0 5.23927 0C8.12286 0 10.4785 2.35561 10.4785 5.2392V18.3575Z" fill="#2EB67D" />
      </g>
      <g transform="translate(0 26.28)">
        <path d="M10.4784 5.2392C10.4784 8.12279 8.12279 10.4784 5.2392 10.4784C2.35561 10.4784 0 8.12279 0 5.2392C0 2.35561 2.35561 0 5.2392 0H10.4784V5.2392Z" fill="#E01E5A" />
        <path d="M13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V18.3575C23.5941 21.2411 21.2385 23.5967 18.3549 23.5967C15.4713 23.5967 13.1157 21.2411 13.1157 18.3575V5.2392Z" fill="#E01E5A" />
      </g>
      <g transform="translate(26.28 26.28)">
        <path d="M5.23927 13.1157C8.12286 13.1157 10.4785 15.4713 10.4785 18.3549C10.4785 21.2385 8.12286 23.5941 5.23927 23.5941C2.35568 23.5941 0 21.2385 0 18.3549V13.1157H5.23927Z" fill="#ECB22E" />
        <path d="M5.23927 10.4784C2.35568 10.4784 0 8.12279 0 5.2392C0 2.35561 2.35568 0 5.23927 0H18.3576C21.2412 0 23.5968 2.35561 23.5968 5.2392C23.5968 8.12279 21.2412 10.4784 18.3576 10.4784H5.23927Z" fill="#ECB22E" />
      </g>
    </svg>
  );
}

function ClickUpLogo({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 49.7096 59.6884" fill="none" aria-hidden="true">
      <path fillRule="evenodd" clipRule="evenodd" d="M0 45.9002L9.1618 38.8247C14.0602 45.1745 19.2307 48.1679 24.9455 48.1679C30.6603 48.1679 35.7401 45.2652 40.3663 38.9154L49.7096 45.8094C42.997 54.8805 34.6516 59.6882 24.9455 59.6882C15.3301 59.6882 6.89403 54.8805 0 45.9002Z" fill={`url(#${uid}-cu0)`} />
      <path fillRule="evenodd" clipRule="evenodd" d="M24.9535 15.3301L8.62558 29.3903L1.09657 20.5914L25.0442 0L48.8105 20.5914L41.1908 29.2996L24.9535 15.3301Z" fill={`url(#${uid}-cu1)`} />
      <defs>
        <linearGradient id={`${uid}-cu0`} x1="0" y1="49.2666" x2="49.75" y2="49.2666" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8930FD" /><stop offset="1" stopColor="#49CCF9" />
        </linearGradient>
        <linearGradient id={`${uid}-cu1`} x1="1.09231" y1="14.6901" x2="48.7603" y2="14.6901" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF02F0" /><stop offset="1" stopColor="#FFC800" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function CmdIcon({ name, uid }: { name: string; uid: string }) {
  switch (name) {
    case "gmail": return <GmailLogo uid={`${uid}-cmd`} />;
    case "slack": return <SlackLogo />;
    case "clickup": return <ClickUpLogo uid={`${uid}-cmd`} />;
    case "sparkle":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <defs><linearGradient id={`${uid}-sp`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7C5CFF" /><stop offset="1" stopColor="#2F9BFF" /></linearGradient></defs>
          <path fill={`url(#${uid}-sp)`} d="M12 2.5c.6 3.9 2.1 6.4 4.4 7.6 1.1.6 2.4.9 4.1 1.1v1.6c-4.6.6-7.3 3-8.5 8.7h-1.6c-.6-3.9-2.1-6.4-4.4-7.6-1.1-.6-2.4-.9-4.1-1.1v-1.6c4.6-.6 7.3-3 8.5-8.7z" />
        </svg>
      );
    case "hubspot":
      return (
        <svg viewBox="0 0 24 24" fill="#FF7A59" aria-hidden="true">
          <path d="M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z" />
        </svg>
      );
    case "calendar":
      return (
        <svg viewBox="0 0 24 24" fill="#4285F4" aria-hidden="true">
          <path d="M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z" />
        </svg>
      );
    case "notion":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
        </svg>
      );
    default: return <MenuIcon name={name} />;
  }
}

function QuickChipIcon({ id }: { id: string }) {
  switch (id) {
    case "knowledge":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12C3 7.75736 3 5.63604 4.31802 4.31802C5.63604 3 7.75736 3 12 3C16.2426 3 18.364 3 19.682 4.31802C21 5.63604 21 7.75736 21 12C21 16.2426 21 18.364 19.682 19.682C18.364 21 16.2426 21 12 21C7.75736 21 5.63604 21 4.31802 19.682C3 18.364 3 16.2426 3 12Z" />
          <path d="M3 12H21M11 7.5H17M7.125 7.5H7M11 16.5H17M7.125 16.5H7" />
        </svg>
      );
    case "document":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 7L16 7M8 11L12 11M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z" />
        </svg>
      );
    case "presentation":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 18V22M10 18L5 22M14 18L19 22M2.5 12C2.5 14.8284 2.5 16.2426 3.37868 17.1213C4.25736 18 5.67157 18 8.5 18H15.5C18.3284 18 19.7426 18 20.6213 17.1213C21.5 16.2426 21.5 14.8284 21.5 12V8C21.5 5.17157 21.5 3.75736 20.6213 2.87868C19.7426 2 18.3284 2 15.5 2H8.5C5.67157 2 4.25736 2 3.37868 2.87868C2.5 3.75736 2.5 5.17157 2.5 8V12ZM8 13V10M12 13V7M16 13V11" />
        </svg>
      );
    case "table":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10C20 10 22.375 11.8222 21.375 14.6667C20.375 17.5111 21.375 19.4074 22 20M20 10H4M20 10V4M4 10C4 10 1.625 11.8222 2.625 14.6667C3.625 17.5111 2.625 19.4074 2 20M4 10V4M22 4H2M11 7H13" />
        </svg>
      );
    case "image":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="7.5" cy="7.5" r="1.5" />
          <path d="M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z" />
          <path d="M5 21C9.37246 15.775 14.2741 8.88406 21.4975 13.5424" />
        </svg>
      );
    case "research":
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16.1995 2.62118C17.0064 2.153 17.4099 1.91892 17.8053 2.02539C18.2007 2.13186 18.4336 2.53732 18.8995 3.34823L20.3819 5.92852C20.8478 6.73943 21.0807 7.14489 20.9747 7.54225C20.8688 7.93961 20.4653 8.1737 19.6584 8.64188L16.235 10.6282C15.4281 11.0964 15.0247 11.3305 14.6293 11.224C14.2339 11.1175 14.0009 10.7121 13.5351 9.90115L12.0527 7.32085C11.5868 6.50994 11.3539 6.10449 11.4598 5.70713C11.5658 5.30977 11.9692 5.07568 12.7761 4.6075L16.1995 2.62118Z" />
          <path d="M11.5585 6.46075L14.0292 10.7613L10.6058 12.7476C9.79886 13.2157 9.39541 13.4498 9.00001 13.3434C8.60461 13.2369 8.37167 12.8314 7.9058 12.0205L7.41168 11.1604C6.94581 10.3495 6.71288 9.94406 6.81882 9.5467C6.92477 9.14934 7.32822 8.91525 8.13513 8.44707L11.5585 6.46075Z" />
          <path d="M6.91755 10.3003L8.39993 12.8806L5.40444 14.6186C4.8 14.96 4.2 15.02 3.88 14.79C3.6 14.5 3.03 13.47 3.01 13.28C2.97 12.9 3.2 12.54 3.92 12.04L6.91755 10.3003ZM7.5 22L12 12L16.5 22" />
        </svg>
      );
    default:
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 9V17M13 5V17M18 13V17M3 3V13C3 16.7712 3 18.6569 4.17157 19.8284C5.34315 21 7.22876 21 11 21H21" />
        </svg>
      );
  }
}

function FolderGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 67 67" fill="none" aria-hidden="true">
      <path d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z" fill="#00A1FF" />
      <path d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77" stroke="#00A1FF" strokeWidth="4.19" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z" fill="#3CC7FF" stroke="#3CC7FF" strokeWidth="4.19" />
    </svg>
  );
}

function IntegrationBrandIcon({ item, uid }: { item: IntegrationItem; uid: string }) {
  switch (item.id) {
    case "slack":
      return <SlackLogo />;
    case "notion":
      return <CmdIcon name="notion" uid={uid} />;
    case "hubspot":
      return <CmdIcon name="hubspot" uid={uid} />;
    case "gcal":
      return <CmdIcon name="calendar" uid={uid} />;
    case "figma":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M8.5 3h3.5v6H8.5a3 3 0 1 1 0-6Z" fill="#F24E1E" />
          <path d="M12 3h3.5a3 3 0 1 1 0 6H12V3Z" fill="#FF7262" />
          <path d="M12 9h3.5a3 3 0 1 1 0 6H12V9Z" fill="#1ABCFE" />
          <path d="M8.5 9H12v6H8.5a3 3 0 1 1 0-6Z" fill="#A259FF" />
          <path d="M8.5 15H12v3a3 3 0 1 1-3.5-3Z" fill="#0ACF83" />
        </svg>
      );
    case "linear":
      return (
        <svg viewBox="0 0 24 24" fill="#5E6AD2" aria-hidden="true">
          <path d="M2.2 13.1 10.9 21.8A10 10 0 0 1 2.2 13.1Zm-.1-2.5 11.3 11.3a9.9 9.9 0 0 1-2.1.1L2 12.7c0-.7 0-1.4.1-2.1Zm.9-2.8 13.2 13.2a10 10 0 0 1-1.6.7L2.3 9.4c.2-.6.4-1.1.7-1.6ZM12 2a10 10 0 0 1 8.5 15.3L6.7 3.5A9.9 9.9 0 0 1 12 2Z" />
        </svg>
      );
    case "github":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      );
    case "gdrive":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.3 3.5h7.4l6.3 11H14.6L8.3 3.5Z" fill="#FFC107" />
          <path d="M2 14.5 8.3 3.5 12 10l-6.3 10.5L2 14.5Z" fill="#0F9D58" />
          <path d="M5.7 20.5 9.4 14.5H22l-3.7 6H5.7Z" fill="#4285F4" />
        </svg>
      );
    default:
      return <span style={{ color: item.color }}>{item.mark}</span>;
  }
}

export function AssistantHome({
  onNavigate,
  workspace: workspaceProp = "Acme",
  user = { name: "Alex Morgan" },
  loading = false,
  layout = "inset",
  className,
}: AssistantHomeProps) {
  useStyle(STYLE_ID, CSS);

  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelOpenBtnRef = useRef<HTMLButtonElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const timersRef = useRef<number[]>([]);

  // Shell & preferences state
  const [activeWorkspace, setActiveWorkspace] = useState(workspaceProp);
  const [appearance, setAppearance] = useState<"system" | "light" | "dark">("system");
  const [language, setLanguage] = useState("en");
  const [sideWidth, setSideWidth] = useState(272);
  const [panelWidth, setPanelWidth] = useState(360);
  const [resizingEdge, setResizingEdge] = useState<"left" | "right" | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // Sidebar & destination page state
  const [activeView, setActiveView] = useState<ActiveView>("start");
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [folders, setFolders] = useState<SidebarFolder[]>(INITIAL_FOLDERS);
  const [chats, setChats] = useState<SidebarChat[]>(INITIAL_CHATS);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({ "q3-campaign": true });
  const [activeNav, setActiveNav] = useState<string>("New chat");
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [folderTab, setFolderTab] = useState<"All" | "Shared" | "Private">("All");
  const [folderSearch, setFolderSearch] = useState("");
  const [folderSortAsc, setFolderSortAsc] = useState(true);
  const [folderView, setFolderView] = useState<"grid" | "list">("grid");
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [tplTab, setTplTab] = useState<"All" | "Mine" | "Shared with me">("All");
  const [tplType, setTplType] = useState<"All" | "PDF" | "Spreadsheet" | "Document">("All");
  const [tplSearch, setTplSearch] = useState("");
  const [tplSortAsc, setTplSortAsc] = useState(true);
  const [intTab, setIntTab] = useState<"All" | "Connected" | "Available">("All");
  const [intSearch, setIntSearch] = useState("");
  const [expandedIntCats, setExpandedIntCats] = useState<Record<string, boolean>>({});
  const [selectedAgentName, setSelectedAgentName] = useState<string | null>("Creative pipeline");
  const [briefSubTab, setBriefSubTab] = useState<"Brief" | "Assets" | "Activity">("Brief");
  const [briefAngle, setBriefAngle] = useState<"Desire-driven" | "Problem-solution" | "Social proof">("Desire-driven");
  const [briefChannels, setBriefChannels] = useState<Record<string, boolean>>({ Instagram: true, TikTok: true, Facebook: true });
  const [membersTab, setMembersTab] = useState<"Members" | "Teams">("Members");
  const [members, setMembers] = useState(INITIAL_MEMBERS);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [billingCycle, setBillingCycle] = useState<"Monthly" | "Yearly">("Monthly");
  const [profileName, setProfileName] = useState(user.name);
  const [profileEmail, setProfileEmail] = useState(user.email ?? `${user.name.toLowerCase().replace(/\s+/g, ".")}@${workspaceProp.toLowerCase().replace(/\s+/g, "")}.com`);
  const [notifPrefs, setNotifPrefs] = useState({ mentions: true, approvals: true, digest: false });

  const [news, setNews] = useState<NewsItem[]>(INITIAL_NEWS);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideOpenGroup, setGuideOpenGroup] = useState<string | null>("workspace");
  const [guideDone, setGuideDone] = useState<Set<string>>(() => new Set(["g-1"]));
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdIndex, setCmdIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Composer & chat state
  const [phase, setPhase] = useState<"start" | "leaving" | "chat">("start");
  const [input, setInput] = useState("");
  const [approval, setApproval] = useState("request");
  const [model, setModel] = useState("Auto");
  const [planMode, setPlanMode] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState("");
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [connectedApps, setConnectedApps] = useState<Set<string>>(() => new Set(["gmail", "slack"]));
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  // Workspace panel state
  const [wsTabs, setWsTabs] = useState<WorkspaceTab[]>([{ id: "tab-1", kind: "new", title: "New tab" }]);
  const [activeTabId, setActiveTabId] = useState<string>("tab-1");
  const [wsFilter, setWsFilter] = useState("");
  const [checklist, setChecklist] = useState<ChecklistItem[]>(INITIAL_CHECKLIST);
  const [docBlockMenu, setDocBlockMenu] = useState<"block" | "more" | "link" | null>(null);
  const [sheetMenu, setSheetMenu] = useState<"fmt" | "rows" | null>(null);
  const [sheetData, setSheetData] = useState<string[][]>(INITIAL_SHEET);
  const [sheetBold, setSheetBold] = useState<Set<string>>(() => new Set(["0,0", "0,1", "0,2", "0,3", "5,0", "5,1", "5,3"]));
  const [sheetFmt, setSheetFmt] = useState<"general" | "number" | "percent" | "currency">("general");
  const [selCell, setSelCell] = useState<{ r: number; c: number }>({ r: 1, c: 0 });
  const [formulaDraft, setFormulaDraft] = useState<string>(INITIAL_SHEET[1][0]);
  const [notesText, setNotesText] = useState("Q3 launch notes\n\n- Confirm hero copy with Brand before Friday\n- Share final budget split in #q3-launch\n- Double-check onboarding sequence timing");

  useEffect(() => {
    setActiveWorkspace(workspaceProp);
  }, [workspaceProp]);

  const showToast = (msg: string) => {
    setToast(msg);
    const id = window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2100);
    timersRef.current.push(id);
  };

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
    };
  }, []);

  // Dismiss menus on outside pointerdown or Escape
  useEffect(() => {
    if (!openMenu && !cmdOpen && !docBlockMenu && !sheetMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (openMenu && !target.closest("[data-menu-root]")) setOpenMenu(null);
      if (docBlockMenu && !target.closest("[data-ws-menu]")) setDocBlockMenu(null);
      if (sheetMenu && !target.closest("[data-ws-menu]")) setSheetMenu(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setCmdOpen(false);
        setDocBlockMenu(null);
        setSheetMenu(null);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu, cmdOpen, docBlockMenu, sheetMenu]);

  // Scoped Cmd+K when focus is inside AssistantHome
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        setCmdOpen((v) => !v);
      }
    };
    el.addEventListener("keydown", onKeyDown);
    return () => el.removeEventListener("keydown", onKeyDown);
  }, []);

  // Voice dictation simulation when mic is pressed
  useEffect(() => {
    if (!recording) {
      setVoiceDraft("");
      return;
    }
    const phrase = "Draft three launch hooks for the linen overshirt campaign";
    const words = phrase.split(" ");
    let idx = 0;
    const iv = window.setInterval(() => {
      idx += 1;
      setVoiceDraft(words.slice(0, idx).join(" "));
      if (idx >= words.length) window.clearInterval(iv);
    }, 240);
    return () => window.clearInterval(iv);
  }, [recording]);

  // Resizer drag logic
  useEffect(() => {
    if (!resizingEdge) return;
    const onMove = (e: PointerEvent) => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const scale = rect.width / (rootRef.current?.offsetWidth || rect.width);
      if (resizingEdge === "left") {
        const next = Math.round((e.clientX - rect.left) / scale);
        setSideWidth(Math.max(220, Math.min(380, next)));
      } else {
        const next = Math.round((rect.right - e.clientX) / scale);
        setPanelWidth(Math.max(280, Math.min(520, next)));
      }
    };
    const onUp = () => setResizingEdge(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [resizingEdge]);

  useEffect(() => {
    if (phase === "chat" && threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [turns, phase]);

  // Guide completion percentage
  const guideStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const g of INITIAL_GUIDE_GROUPS) {
      for (const t of g.tasks) {
        total += 1;
        if (guideDone.has(t.id)) done += 1;
      }
    }
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [guideDone]);

  const handleToggleGuideTask = (groupIdx: number, group: GuideGroup, taskId: string, state: "done" | "current" | "locked") => {
    if (state === "locked") return;
    const next = new Set(guideDone);
    const wasDone = next.has(taskId);
    if (wasDone) next.delete(taskId);
    else next.add(taskId);
    setGuideDone(next);
    if (!wasDone && group.tasks.every((t) => next.has(t.id))) {
      const nextGroup = INITIAL_GUIDE_GROUPS.slice(groupIdx + 1).find((g) => g.tasks.some((t) => !next.has(t.id))) ?? null;
      const id = window.setTimeout(() => setGuideOpenGroup(nextGroup?.id ?? null), 420);
      timersRef.current.push(id);
    }
  };

  // Word-by-word streaming prompt submission
  const submitPrompt = (rawText: string) => {
    if (loading) return;
    const text = rawText.trim();
    if (!text) return;

    setInput("");
    setRecording(false);
    setOpenMenu(null);

    const turnId = `turn-${Date.now()}`;
    const steps = [
      "Reading your message",
      "Looking through Q3 Campaign and Brand assets",
      "Sorting ideas by effort and impact",
    ];
    const fullParagraphs = [
      `Here are a few directions for “${text}”:`,
      "1. Start with the problem customers name most often in reviews and support chats – it gives every idea a real reason to exist.",
      "2. Turn your strongest proof into the story: 412 orders of the Linen Overshirt last month make a good headline.",
      "3. Test two angles side by side for a week before you commit budget – desire-driven and problem–solution usually split clearly.",
      "Want me to turn one of these into a brief or a first draft?",
    ];
    const totalWords = fullParagraphs.reduce((acc, p) => acc + p.split(" ").length, 0);

    const newTurn: ChatTurn = {
      id: turnId,
      userText: text,
      thinkingDone: false,
      thinkingOpen: true,
      thinkingDuration: "2s",
      steps,
      activeStep: 0,
      fullParagraphs,
      shownWords: 0,
    };

    const startStream = () => {
      if (activeView !== "thread") setActiveView("start");
      setPhase("chat");
      setTurns((prev) => [...prev, newTurn]);

      const schedule = (fn: () => void, ms: number) => {
        const id = window.setTimeout(fn, ms);
        timersRef.current.push(id);
      };

      schedule(() => setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, activeStep: 1 } : t))), 420);
      schedule(() => setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, activeStep: 2 } : t))), 900);
      schedule(() => {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === turnId ? { ...t, activeStep: 3, thinkingDone: true, thinkingOpen: false, shownWords: 2 } : t,
          ),
        );
        let w = 2;
        const iv = window.setInterval(() => {
          w += 2;
          setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, shownWords: Math.min(totalWords, w) } : t)));
          if (w >= totalWords) window.clearInterval(iv);
        }, 28);
        timersRef.current.push(iv);
      }, 1450);
    };

    if (phase === "start" && activeView === "start") {
      setPhase("leaving");
      const id = window.setTimeout(startStream, 180);
      timersRef.current.push(id);
    } else {
      startStream();
    }
  };

  // Open any sidebar chat row with realistic pre-populated conversation
  const openChatThread = (chat: SidebarChat) => {
    setActiveNav(chat.title);
    setActiveChatId(chat.id);
    setActiveView("thread");
    setPhase("chat");
    setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, unread: false } : c)));
    const preset = PRESET_THREADS[chat.id];
    if (preset) {
      setTurns(preset.turns);
      if (preset.openBrief) {
        openWorkspaceArtifact("brief-summer", "Summer launch", "Campaign brief");
      }
    } else {
      setTurns([
        {
          id: `preset-${chat.id}`,
          userText: `Draft a crisp starting point for “${chat.title}” and call out any open questions.`,
          thinkingDone: true,
          thinkingOpen: false,
          thinkingDuration: "18s",
          steps: [
            `Reviewed context for ${chat.title}`,
            "Checked related notes in your workspace",
            "Structured outline and next actions",
          ],
          activeStep: 3,
          fullParagraphs: [
            `Here is a working summary for ${chat.title}:`,
            "• Core goal: align stakeholders on tone, scope, and a concrete ship date before drafting final assets.",
            "• Key decisions open: confirm primary owner, target audience segment, and whether to publish in one wave or staged rollout.",
            "Reply below to expand any section or spin this into a document in the Workspace.",
          ],
          shownWords: 999,
        },
      ]);
    }
    onNavigate?.(chat.title);
  };

  // Workspace tab actions (replace active New tab in-place, matching AffectUI)
  const openWorkspaceArtifact = (kind: WorkspaceTabKind, title: string, meta?: string) => {
    setPanelOpen(true);
    const existing = wsTabs.find((t) => t.kind === kind && kind !== "new");
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }
    const active = wsTabs.find((t) => t.id === activeTabId);
    if (active && active.kind === "new") {
      setWsTabs((prev) => prev.map((t) => (t.id === active.id ? { ...t, kind, title, meta } : t)));
      return;
    }
    const nextTab: WorkspaceTab = { id: `tab-${Date.now()}`, kind, title, meta };
    setWsTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
  };

  const addNewWsTab = () => {
    const nextTab: WorkspaceTab = { id: `tab-${Date.now()}`, kind: "new", title: "New tab" };
    setWsTabs((prev) => [...prev, nextTab]);
    setActiveTabId(nextTab.id);
  };

  const closeWsTab = (id: string) => {
    const idx = wsTabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const remaining = wsTabs.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      setPanelOpen(false);
      setWsTabs([{ id: `tab-${Date.now()}`, kind: "new", title: "New tab" }]);
      window.setTimeout(() => panelOpenBtnRef.current?.focus(), 60);
      return;
    }
    setWsTabs(remaining);
    if (activeTabId === id) {
      const nextActive = remaining[Math.max(0, idx - 1)];
      setActiveTabId(nextActive.id);
    }
  };

  const activeWsTab = wsTabs.find((t) => t.id === activeTabId) ?? wsTabs[0];

  // Command palette filtering & execution
  const filteredCmds = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return CMD_ITEMS;
    return CMD_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false) ||
        item.group.toLowerCase().includes(q),
    );
  }, [cmdQuery]);

  const executeCmd = (item: CmdItem) => {
    setCmdOpen(false);
    setCmdQuery("");
    if (item.id === "dark-mode") {
      setAppearance((prev) => (prev === "dark" ? "light" : "dark"));
      return;
    }
    if (item.id === "new-doc") {
      openWorkspaceArtifact("doc-checklist", "q3-launch-checklist.md", "linear.app");
      return;
    }
    if (item.id === "ask") {
      textareaRef.current?.focus();
      return;
    }
    if (item.id === "go-chat") {
      setActiveNav("New chat");
      setActiveView("start");
      setActiveChatId(null);
      setPhase("start");
      setTurns([]);
      onNavigate?.("New chat");
      return;
    }
    if (item.id === "go-folders") {
      setActiveNav("Folders");
      setSelectedFolderId(null);
      setActiveView("folders");
      onNavigate?.("Folders");
      return;
    }
    if (item.id === "go-integrations") {
      setActiveNav("Integrations");
      setActiveView("integrations");
      onNavigate?.("Integrations");
      return;
    }
    if (item.group === "Go to") {
      const folder = folders.find((f) => f.name === item.title);
      if (folder) {
        setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
        setSelectedFolderId(folder.id);
        setActiveView("folders");
      }
      setActiveNav(item.title);
      onNavigate?.(item.title);
      return;
    }
    if (item.id === "invite") {
      setActiveView("members");
      setInviteOpen(true);
      onNavigate?.(item.title);
      return;
    }
    onNavigate?.(item.title);
    showToast(item.title);
  };

  // Sheet helpers
  const sortSheet = (asc: boolean) => {
    setSheetData((prev) => {
      const head = prev[0];
      const body = prev.slice(1, 5);
      const tail = prev.slice(5);
      const sorted = [...body].sort((a, b) => (asc ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0])));
      return [head, ...sorted, ...tail];
    });
  };

  const sheetStatus = useMemo(() => {
    const raw = evalSheetCell(sheetData, selCell.r, selCell.c);
    const n = Number(raw);
    const isNum = raw !== "" && !Number.isNaN(n);
    return {
      ref: `${String.fromCharCode(65 + selCell.c)}${selCell.r + 1}`,
      sum: isNum ? formatSheetValue(raw, selCell.c, sheetFmt) : "–",
      avg: isNum ? formatSheetValue(raw, selCell.c, sheetFmt) : "–",
      count: raw ? 1 : 0,
    };
  }, [sheetData, selCell, sheetFmt]);

  const checklistStats = useMemo(() => {
    const full = `Q3 launch checklist Everything that has to be true before the launch on Sep 30. Tick it off as it lands. ${checklist.map((c) => c.text).join(" ")}`;
    return { words: full.trim().split(/\s+/).length, chars: full.length };
  }, [checklist]);

  const pinnedChats = chats.filter((c) => c.pinned);
  const looseChats = chats.filter((c) => !c.pinned && !c.folderId);
  const currentApproval = APPROVAL_MODES.find((a) => a.id === approval) ?? APPROVAL_MODES[0];
  const userEmail = user.email ?? `${user.name.toLowerCase().replace(/\s+/g, ".")}@${activeWorkspace.toLowerCase().replace(/\s+/g, "")}.com`;
  const greetingText = useMemo(() => getGreeting(), []);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;
  const activePreset = activeChatId ? PRESET_THREADS[activeChatId] : undefined;

  const visibleFolders = useMemo(() => {
    const q = folderSearch.trim().toLowerCase();
    return [...folders]
      .filter((f) => (folderTab === "All" ? true : f.scope === folderTab))
      .filter((f) => (!q ? true : f.name.toLowerCase().includes(q)))
      .sort((a, b) => (folderSortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));
  }, [folders, folderTab, folderSearch, folderSortAsc]);

  const visibleTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return [...INITIAL_TEMPLATES]
      .filter((t) => (tplTab === "All" ? true : tplTab === "Mine" ? t.mine : !t.mine))
      .filter((t) => (tplType === "All" ? true : t.kindLabel === tplType))
      .filter((t) => (!q ? true : t.title.toLowerCase().includes(q) || t.owner.toLowerCase().includes(q)))
      .sort((a, b) => (tplSortAsc ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title)));
  }, [tplTab, tplType, tplSearch, tplSortAsc]);

  const handleCreateFolder = () => {
    const name = newFolderName.trim() || `Untitled folder ${folders.length + 1}`;
    const id = `folder-${Date.now()}`;
    setFolders((prev) => [...prev, { id, name, scope: "Private", fileCount: 0 }]);
    setNewFolderName("");
    setCreateFolderOpen(false);
    showToast(`Created folder “${name}”`);
  };

  const toggleIntegration = (appId: string, appName: string) => {
    const next = new Set(connectedApps);
    const wasOn = next.has(appId);
    if (wasOn) next.delete(appId);
    else next.add(appId);
    setConnectedApps(next);
    showToast(wasOn ? `Disconnected ${appName}` : `Connected ${appName}`);
  };

  const activeSelectedFolder = folders.find((f) => f.id === selectedFolderId) ?? null;

  const renderChatRow = (chat: SidebarChat, indent = false) => {
    const isRenaming = renamingChatId === chat.id;
    const isRowMenu = openMenu === `chat-${chat.id}`;
    return (
      <div
        key={chat.id}
        className="ui-as-chat-row"
        data-indent={indent ? "true" : undefined}
        data-menu={isRowMenu ? "true" : undefined}
        data-menu-root={isRowMenu ? "true" : undefined}
      >
        {isRenaming ? (
          <input
            className="ui-as-chat-row__rename"
            value={renameDraft}
            autoFocus
            onChange={(e) => setRenameDraft(e.target.value)}
            onBlur={() => {
              if (renameDraft.trim()) {
                setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, title: renameDraft.trim() } : c)));
              }
              setRenamingChatId(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (renameDraft.trim()) {
                  setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, title: renameDraft.trim() } : c)));
                }
                setRenamingChatId(null);
              } else if (e.key === "Escape") {
                setRenamingChatId(null);
              }
            }}
          />
        ) : (
          <>
            <button
              type="button"
              className="ui-as-side__item ui-as-chat-row__link"
              aria-current={activeNav === chat.title ? "page" : undefined}
              onClick={() => openChatThread(chat)}
            >
              <span className="ui-as-side__text" title={chat.title} dir="auto">
                {chat.title}
              </span>
              {chat.unread && <span className="ui-as-chat-row__dot" aria-label="Unread" />}
            </button>
            <span className="ui-as-chat-row__tools">
              <button
                type="button"
                className="ui-as-chat-row__tool"
                aria-label={`Options for ${chat.title}`}
                aria-expanded={isRowMenu}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenu(isRowMenu ? null : `chat-${chat.id}`);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="6" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18" cy="12" r="1.7" />
                </svg>
              </button>
              <button
                type="button"
                className="ui-as-chat-row__tool"
                aria-label={chat.pinned ? `Unpin ${chat.title}` : `Pin ${chat.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, pinned: !c.pinned } : c)));
                }}
              >
                <MenuIcon name="pin" />
              </button>
            </span>
            {isRowMenu && (
              <div className="ui-as-popover ui-as-popover--down" style={{ left: 0 }}>
                <div className="ui-as-menu ui-as-chat-menu" role="menu">
                  <div className="ui-as-menu__list">
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setRenameDraft(chat.title); setRenamingChatId(chat.id); setOpenMenu(null); }}>
                      <MenuIcon name="rename" /><span>Rename</span><kbd className="ui-as-menu__kbd">⌥⌘R</kbd>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, pinned: !c.pinned } : c))); setOpenMenu(null); }}>
                      <MenuIcon name="pin" /><span>{chat.pinned ? "Unpin" : "Pin"}</span><kbd className="ui-as-menu__kbd">⌥⌘P</kbd>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, unread: !c.unread } : c))); setOpenMenu(null); }}>
                      <MenuIcon name="unread" /><span>{chat.unread ? "Mark as read" : "Mark as unread"}</span><kbd className="ui-as-menu__kbd">⇧⌘U</kbd>
                    </button>

                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="folder" /><span>Project</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {folders.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={chat.folderId === f.id}
                              className="ui-as-menu__item"
                              onClick={() => {
                                setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, folderId: f.id, pinned: false } : c)));
                                setExpandedFolders((prev) => ({ ...prev, [f.id]: true }));
                                setOpenMenu(null);
                              }}
                            >
                              <MenuIcon name="folder" /><span>{f.name}</span>{chat.folderId === f.id && <CheckMark />}
                            </button>
                          ))}
                          <span className="ui-as-menu__sep" />
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={!chat.folderId}
                            className="ui-as-menu__item"
                            onClick={() => {
                              setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, folderId: undefined } : c)));
                              setOpenMenu(null);
                            }}
                          >
                            <span>No project</span>{!chat.folderId && <CheckMark />}
                          </button>
                        </div>
                      </div>
                    </span>

                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="section" /><span>Section</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          <button type="button" role="menuitemradio" aria-checked={!!chat.pinned} className="ui-as-menu__item" onClick={() => { setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, pinned: true } : c))); setOpenMenu(null); }}>
                            <span>Pinned</span>{chat.pinned && <CheckMark />}
                          </button>
                          <button type="button" role="menuitemradio" aria-checked={!chat.pinned} className="ui-as-menu__item" onClick={() => { setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, pinned: false, folderId: undefined } : c))); setOpenMenu(null); }}>
                            <span>Chats</span>{!chat.pinned && <CheckMark />}
                          </button>
                        </div>
                      </div>
                    </span>

                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Share link copied"); }}>
                      <MenuIcon name="share" /><span>Share</span>
                    </button>
                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="copy" /><span>Copy</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {["Copy link", "Copy as Markdown", "Copy chat ID"].map((opt) => (
                            <button key={opt} type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast(opt); }}>
                              <span>{opt}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </span>

                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Opened in new window"); }}>
                      <MenuIcon name="external" /><span>Open in new window</span>
                    </button>
                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" data-danger="" onClick={() => { setChats((prev) => prev.filter((c) => c.id !== chat.id)); setOpenMenu(null); showToast(`Archived “${chat.title}”`); }}>
                      <MenuIcon name="archive" /><span>Archive</span><kbd className="ui-as-menu__kbd">⇧⌘A</kbd>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  // Render streamed word-by-word paragraphs
  const renderStreamedParagraphs = (turn: ChatTurn) => {
    let remaining = turn.shownWords;
    return turn.fullParagraphs.map((p, idx) => {
      if (remaining <= 0) return null;
      const words = p.split(" ");
      const take = Math.min(words.length, remaining);
      remaining -= words.length;
      return (
        <p key={idx} className="ui-as-msg__p">
          {words.slice(0, take).join(" ")}
        </p>
      );
    });
  };

  return (
    <div
      ref={rootRef}
      className={className ? `ui-as ui-as-app ${className}` : "ui-as ui-as-app"}
      data-panel={panelOpen ? "open" : "closed"}
      data-collapsed={collapsed ? "true" : undefined}
      data-layout={layout}
      data-appearance={appearance === "system" ? undefined : appearance}
      data-resizing={resizingEdge ? "true" : undefined}
      style={{ "--side-w": `${sideWidth}px`, "--panel-w": `${panelWidth}px` } as React.CSSProperties}
    >
      {/* Top-right Open Workspace trigger */}
      <button
        ref={panelOpenBtnRef}
        className="ui-as-icon-btn ui-as-panel-open"
        type="button"
        aria-label="Open workspace"
        onClick={() => setPanelOpen(true)}
      >
        <PanelRightIcon />
      </button>

      {/* Left Sidebar */}
      <aside className="ui-as-side" aria-label="Sidebar">
        <header className="ui-as-side__head">
          <span className="ui-as-anchor ui-as-ws-menu" data-menu-root="true">
            <button
              className="ui-as-side__workspace"
              type="button"
              aria-haspopup="menu"
              aria-expanded={openMenu === "workspace"}
              onClick={() => setOpenMenu(openMenu === "workspace" ? null : "workspace")}
            >
              <span className="ui-as-side__logo" data-mark="">
                <WorkspaceMark />
              </span>
              <span className="ui-as-side__name" title={activeWorkspace}>
                {activeWorkspace}
              </span>
              <ChevronDown size={13} />
            </button>
            {openMenu === "workspace" && (
              <div className="ui-as-popover ui-as-popover--down">
                <div className="ui-as-menu" role="menu">
                  <div className="ui-as-menu__list">
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); setActiveView("members"); setInviteOpen(true); onNavigate?.("Invite people"); }}>
                      <MenuIcon name="invite" /><span>Invite people</span>
                    </button>
                    <span className="ui-as-menu__sep" />
                    {[
                      { label: "Workspace settings", icon: "settings", view: "members" as ActiveView },
                      { label: "Analytics", icon: "analytics", view: "billing" as ActiveView },
                      { label: "Billing", icon: "billing", view: "billing" as ActiveView },
                      { label: "Usage & limits", icon: "usage", view: "billing" as ActiveView },
                      { label: "Members", icon: "members", view: "members" as ActiveView },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        className="ui-as-menu__item"
                        onClick={() => { setOpenMenu(null); setActiveView(item.view); setActiveNav(item.label); onNavigate?.(item.label); }}
                      >
                        <MenuIcon name={item.icon} /><span>{item.label}</span>
                      </button>
                    ))}
                    <span className="ui-as-menu__sep" />
                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="info" /><span>Learn more</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {["Documentation", "Changelog", "Help & feedback"].map((sub) => (
                            <button key={sub} type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); onNavigate?.(sub); showToast(sub); }}>
                              <span>{sub}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </span>
                    <span className="ui-as-menu__sep" />
                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="switch" /><span>Switch workspace</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu" style={{ width: 224 }}>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={activeWorkspace === workspaceProp}
                            data-rich=""
                            className="ui-as-menu__item"
                            onClick={() => { setActiveWorkspace(workspaceProp); setOpenMenu(null); }}
                          >
                            <span className="ui-as-side__logo" data-mark=""><WorkspaceMark /></span>
                            <span className="ui-as-menu__label"><span>{workspaceProp}</span><small>Pro · 8 members</small></span>
                            {activeWorkspace === workspaceProp && <CheckMark />}
                          </button>
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={activeWorkspace === "Personal"}
                            data-rich=""
                            className="ui-as-menu__item"
                            onClick={() => { setActiveWorkspace("Personal"); setOpenMenu(null); }}
                          >
                            <span className="ui-as-user__initials" style={{ width: 18, height: 18, borderRadius: 5 }}>P</span>
                            <span className="ui-as-menu__label"><span>Personal</span><small>Free</small></span>
                            {activeWorkspace === "Personal" && <CheckMark />}
                          </button>
                          <span className="ui-as-menu__sep" />
                          <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Create workspace"); }}>
                            <MenuIcon name="plus" /><span>Create workspace</span>
                          </button>
                        </div>
                      </div>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </span>
          <span className="ui-as-side__tools">
            <button
              className="ui-as-icon-btn"
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((c) => !c)}
            >
              <PanelLeftIcon />
            </button>
          </span>
        </header>

        <button
          className="ui-as-side__search"
          type="button"
          aria-keyshortcuts="Meta+K"
          aria-haspopup="dialog"
          aria-expanded={cmdOpen}
          onClick={() => { setCmdIndex(0); setCmdOpen(true); }}
        >
          <SearchIcon size={15} />
          <span>Search…</span>
          <kbd>⌘K</kbd>
        </button>

        <nav className="ui-as-side__nav" aria-label="Main menu">
          <div className="ui-as-side__group">
            <button
              type="button"
              className="ui-as-side__item"
              aria-current={activeView === "start" && activeNav === "New chat" ? "page" : undefined}
              onClick={() => {
                setActiveNav("New chat");
                setActiveView("start");
                setActiveChatId(null);
                setPhase("start");
                setTurns([]);
                if (activeWsTab?.kind === "brief-summer") setPanelOpen(false);
                onNavigate?.("New chat");
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" />
                <path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" />
              </svg>
              <span className="ui-as-side__text" title="New chat">New chat</span>
            </button>

            <button
              type="button"
              className="ui-as-side__item"
              aria-current={activeView === "folders" ? "page" : undefined}
              onClick={() => { setActiveNav("Folders"); setSelectedFolderId(null); setActiveView("folders"); onNavigate?.("Folders"); }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <path d="M8 7H16.75C18.8567 7 19.91 7 20.6667 7.50559C20.9943 7.72447 21.2755 8.00572 21.4944 8.33329C22 9.08996 22 10.1433 22 12.25C22 15.7612 22 17.5167 21.1573 18.7779C20.7926 19.3238 20.3238 19.7926 19.7779 20.1573C18.5167 21 16.7612 21 13.25 21H12C7.28595 21 4.92893 21 3.46447 19.5355C2 18.0711 2 15.714 2 11V7.94427C2 6.1278 2 5.21956 2.38032 4.53806C2.65142 4.05227 3.05227 3.65142 3.53806 3.38032C4.21956 3 5.1278 3 6.94427 3C8.10802 3 8.6899 3 9.19926 3.19101C10.3622 3.62712 10.8418 4.68358 11.3666 5.73313L12 7" />
              </svg>
              <span className="ui-as-side__text" title="Folders">Folders</span>
            </button>

            <button
              type="button"
              className="ui-as-side__item"
              aria-current={activeView === "integrations" ? "page" : undefined}
              onClick={() => { setActiveNav("Integrations"); setActiveView("integrations"); onNavigate?.("Integrations"); }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.5 8.75V6.75C10.5 5.10626 10.5 4.28439 10.046 3.73121C9.96291 3.62995 9.87005 3.53709 9.76879 3.45398C9.21561 3 8.39374 3 6.75 3C5.10626 3 4.28439 3 3.73121 3.45398C3.62995 3.53709 3.53709 3.62995 3.45398 3.73121C3 4.28439 3 5.10626 3 6.75V8.75C3 10.3937 3 11.2156 3.45398 11.7688C3.53709 11.8701 3.62995 11.9629 3.73121 12.046C4.28439 12.5 5.10626 12.5 6.75 12.5C8.39374 12.5 9.21561 12.5 9.76879 12.046C9.87005 11.9629 9.96291 11.8701 10.046 11.7688C10.5 11.2156 10.5 10.3937 10.5 8.75Z" />
                <path d="M7.75 15.5H5.75C5.05222 15.5 4.70333 15.5 4.41943 15.5861C3.78023 15.78 3.28002 16.2802 3.08612 16.9194C3 17.2033 3 17.5522 3 18.25C3 18.9478 3 19.2967 3.08612 19.5806C3.28002 20.2198 3.78023 20.72 4.41943 20.9139C4.70333 21 5.05222 21 5.75 21H7.75C8.44778 21 8.79667 21 9.08057 20.9139C9.71977 20.72 10.22 20.2198 10.4139 19.5806C10.5 19.2967 10.5 18.9478 10.5 18.25C10.5 17.5522 10.5 17.2033 10.4139 16.9194C10.22 16.2802 9.71977 15.78 9.08057 15.5861C8.79667 15.5 8.44778 15.5 7.75 15.5Z" />
                <path d="M21 17.25V15.25C21 13.6063 21 12.7844 20.546 12.2312C20.4629 12.1299 20.3701 12.0371 20.2688 11.954C19.7156 11.5 18.8937 11.5 17.25 11.5C15.6063 11.5 14.7844 11.5 14.2312 11.954C14.1299 12.0371 14.0371 12.1299 13.954 12.2312C13.5 12.7844 13.5 13.6063 13.5 15.25V17.25C13.5 18.8937 13.5 19.7156 13.954 20.2688C14.0371 20.3701 14.1299 20.4629 14.2312 20.546C14.7844 21 15.6063 21 17.25 21C18.8937 21 19.7156 21 20.2688 20.546C20.3701 20.4629 20.4629 20.3701 20.546 20.2688C21 19.7156 21 18.8937 21 17.25Z" />
                <path d="M18.25 3H16.25C15.5522 3 15.2033 3 14.9194 3.08612C14.2802 3.28002 13.78 3.78023 13.5861 4.41943C13.5 4.70333 13.5 5.05222 13.5 5.75C13.5 6.44778 13.5 6.79667 13.5861 7.08057C13.78 7.71977 14.2802 8.21998 14.9194 8.41388C15.2033 8.5 15.5522 8.5 16.25 8.5H18.25C18.9478 8.5 19.2967 8.5 19.5806 8.41388C20.2198 8.21998 20.72 7.71977 20.9139 7.08057C21 6.79667 21 6.44778 21 5.75C21 5.05222 21 4.70333 20.9139 4.41943C20.72 3.78023 20.2198 3.28002 19.5806 3.08612C19.2967 3 18.9478 3 18.25 3Z" />
              </svg>
              <span className="ui-as-side__text" title="Integrations">Integrations</span>
            </button>
          </div>

          {pinnedChats.length > 0 && (
            <div className="ui-as-side__group ui-as-chat-pinned" role="group" aria-label="Pinned">
              <span className="ui-as-side__label">Pinned</span>
              {pinnedChats.map((chat) => renderChatRow(chat, false))}
            </div>
          )}

          <div className="ui-as-side__group ui-as-chat-folders" role="group" aria-label="Projects">
            <span className="ui-as-side__label">Projects</span>
            {folders.map((folder) => {
              const isOpen = !!expandedFolders[folder.id];
              const folderChats = chats.filter((c) => !c.pinned && c.folderId === folder.id);
              return (
                <React.Fragment key={folder.id}>
                  <div className="ui-as-chat-folder-row">
                    <button
                      type="button"
                      className="ui-as-side__item ui-as-chat-folder"
                      aria-expanded={isOpen}
                      onClick={() => {
                        setExpandedFolders((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }));
                        onNavigate?.(folder.name);
                      }}
                    >
                      {isOpen ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M2.5 20V8.87695C2.5 7.58945 2.5 6.9457 2.78533 6.47048C2.9541 6.18939 3.18939 5.9541 3.47048 5.78533C3.9457 5.5 4.59449 5.5 5.89206 5.5C6.52339 5.5 6.83906 5.5 7.12612 5.58819C7.31759 5.64702 7.49914 5.73428 7.66469 5.84705C7.91289 6.01611 8.10859 6.26074 8.5 6.75C8.89141 7.23926 9.08711 7.48389 9.33531 7.65295C9.50086 7.76572 9.68241 7.85298 9.87388 7.91181C10.1609 8 10.4742 8 11.1008 8H15C16.4045 8 17.1067 8 17.6111 8.33706C17.8295 8.48298 18.017 8.67048 18.1629 8.88886C18.5 9.39331 18.5 10.0955 18.5 11.5" />
                          <path d="M4.42028 14.0144L3.63368 16.0144C2.65618 18.4998 2.16743 19.7425 2.7524 20.6213C3.33737 21.5 4.65337 21.5 7.28537 21.5H15.1903C16.4249 21.5 17.0422 21.5 17.5295 21.1795C18.0169 20.859 18.2702 20.2865 18.7769 19.1415L19.6618 17.1415C20.7866 14.5992 21.349 13.3281 20.7679 12.4141C20.1868 11.5 18.8163 11.5 16.0752 11.5H8.07196C6.78232 11.5 6.1375 11.5 5.63811 11.8439C5.13872 12.1877 4.89924 12.7966 4.42028 14.0144Z" />
                          <path d="M11.5 4.51456C12.4151 3.28409 13.6662 2.55594 15.5125 2.50161C16.1155 2.48386 16.7152 2.61395 17.2682 2.85544C18.5748 3.42601 19.4185 4.15644 20 5.5L21.5 3" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                          <path d="M8 7H16.75C18.8567 7 19.91 7 20.6667 7.50559C20.9943 7.72447 21.2755 8.00572 21.4944 8.33329C22 9.08996 22 10.1433 22 12.25C22 15.7612 22 17.5167 21.1573 18.7779C20.7926 19.3238 20.3238 19.7926 19.7779 20.1573C18.5167 21 16.7612 21 13.25 21H12C7.28595 21 4.92893 21 3.46447 19.5355C2 18.0711 2 15.714 2 11V7.94427C2 6.1278 2 5.21956 2.38032 4.53806C2.65142 4.05227 3.05227 3.65142 3.53806 3.38032C4.21956 3 5.1278 3 6.94427 3C8.10802 3 8.6899 3 9.19926 3.19101C10.3622 3.62712 10.8418 4.68358 11.3666 5.73313L12 7" />
                        </svg>
                      )}
                      <span className="ui-as-side__text" title={folder.name}>
                        {folder.name}
                      </span>
                    </button>
                  </div>
                  {isOpen && (
                    <div className="ui-as-chat-folder__chats">
                      {folderChats.map((chat) => renderChatRow(chat, true))}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {looseChats.length > 0 && (
            <div className="ui-as-side__group ui-as-chats" role="group" aria-label="Chats">
              <span className="ui-as-side__label">Chats</span>
              {looseChats.map((chat) => renderChatRow(chat, false))}
            </div>
          )}
        </nav>

        <div className="ui-as-side__foot">
          {/* Stacked News Card */}
          {news.length > 0 && (
            <div className="ui-as-news" data-count={String(news.length)}>
              {news.length > 1 && (
                <div className="ui-as-news__card ui-as-news__card--back" aria-hidden="true">
                  <span className="ui-as-news__kicker">New in {activeWorkspace}</span>
                  <CloseIcon size={13} />
                </div>
              )}
              <div className="ui-as-news__card">
                <div className="ui-as-news__top">
                  <span className="ui-as-news__kicker">New in {activeWorkspace}</span>
                  <button
                    type="button"
                    className="ui-as-news__close"
                    aria-label="Dismiss"
                    onClick={() => setNews((prev) => prev.slice(1))}
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>
                <b className="ui-as-news__title">{news[0].title}</b>
                <button
                  type="button"
                  className="ui-as-news__more"
                  onClick={() => onNavigate?.("Changelog")}
                >
                  Full changelog
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Getting Started Expandable Guide */}
          <div className="ui-as-guide-slot">
            <div
              className="ui-as-guide"
              data-open={guideOpen ? "true" : undefined}
              style={{ height: guideOpen ? 270 : 70 }}
            >
              <div className="ui-as-guide__inner">
                {!guideOpen ? (
                  <button
                    type="button"
                    className="ui-as-steps"
                    aria-expanded="false"
                    onClick={() => setGuideOpen(true)}
                  >
                    <span className="ui-as-steps__title">
                      Getting started
                      <ChevronRight size={13} />
                    </span>
                    <span className="ui-as-steps__sub">
                      {guideStats.pct}% done ·{" "}
                      <span className="ui-as-steps__cheer">
                        {guideStats.pct === 100 ? "All set!" : "Great start!"}
                      </span>
                    </span>
                    <span className="ui-as-steps__bar">
                      <i style={{ width: `${guideStats.pct}%` }} />
                    </span>
                  </button>
                ) : (
                  <div className="ui-as-sg">
                    <div className="ui-as-sg__head">
                      <h3 className="ui-as-sg__title">Getting started</h3>
                      <button
                        type="button"
                        className="ui-as-sg__close"
                        aria-label="Close setup guide"
                        onClick={() => setGuideOpen(false)}
                      >
                        <CloseIcon size={13} />
                      </button>
                    </div>
                    <div className="ui-as-sg__progress">
                      <span
                        className="ui-as-sg__track"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={guideStats.pct}
                      >
                        <span
                          className="ui-as-sg__fill"
                          style={{ transform: `scaleX(${guideStats.total ? guideStats.done / guideStats.total : 0})` }}
                        />
                      </span>
                      <span className="ui-as-sg__count">
                        {guideStats.done}/{guideStats.total}
                      </span>
                    </div>
                    <div className="ui-as-sg__groups">
                      {INITIAL_GUIDE_GROUPS.map((group, gIdx) => {
                        const isOpen = guideOpenGroup === group.id;
                        const isDone = group.tasks.every((t) => guideDone.has(t.id));
                        const firstUndone = group.tasks.findIndex((t) => !guideDone.has(t.id));
                        return (
                          <div key={group.id} className="ui-as-sg__group" data-open={isOpen ? "true" : undefined}>
                            <button
                              type="button"
                              className="ui-as-sg__ghead"
                              aria-expanded={isOpen}
                              onClick={() => setGuideOpenGroup(isOpen ? null : group.id)}
                            >
                              <span className="ui-as-sg__gtitle" data-done={isDone ? "true" : undefined}>
                                {group.title}
                              </span>
                              <svg className="ui-as-sg__chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
                              </svg>
                            </button>
                            {isOpen && (
                              <ul className="ui-as-sg__tasks">
                                {group.tasks.map((task, tIdx) => {
                                  const state: "done" | "current" | "locked" = guideDone.has(task.id)
                                    ? "done"
                                    : tIdx === firstUndone
                                      ? "current"
                                      : "locked";
                                  return (
                                    <li key={task.id}>
                                      <button
                                        type="button"
                                        className="ui-as-sg__task"
                                        data-state={state}
                                        disabled={state === "locked"}
                                        aria-pressed={state === "done"}
                                        onClick={() => handleToggleGuideTask(gIdx, group, task.id, state)}
                                      >
                                        <span className="ui-as-sg__mark" aria-hidden="true">
                                          {state === "locked" && (
                                            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1">
                                              <circle cx="8" cy="8" r="6.5" strokeDasharray="2 2" />
                                            </svg>
                                          )}
                                          {state === "done" && (
                                            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                                              <circle cx="8" cy="8" r="7" fill="currentColor" />
                                              <path d="m5.2 8.2 1.9 1.9 3.7-3.9" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                          )}
                                        </span>
                                        <span>{task.label}</span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* User Menu */}
          <span className="ui-as-anchor ui-as-user-menu" data-menu-root="true">
            <button
              type="button"
              className="ui-as-user"
              aria-haspopup="menu"
              aria-expanded={openMenu === "user"}
              onClick={() => setOpenMenu(openMenu === "user" ? null : "user")}
            >
              {user.avatar ? (
                <img src={user.avatar} alt="" />
              ) : (
                <span className="ui-as-user__initials">{getInitials(profileName)}</span>
              )}
              <span className="ui-as-user__name" title={profileName}>
                {profileName}
              </span>
              <ChevronDown size={13} />
            </button>
            {openMenu === "user" && (
              <div className="ui-as-popover ui-as-popover--up">
                <div className="ui-as-menu" role="menu">
                  <div className="ui-as-account">
                    <span className="ui-as-user__initials">{getInitials(profileName)}</span>
                    <div className="ui-as-account__text">
                      <b>{profileName}</b>
                      <small>{profileEmail || userEmail}</small>
                    </div>
                  </div>
                  <div className="ui-as-menu__list">
                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="language" /><span>Language</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {LANGUAGES.map((lang) => (
                            <button
                              key={lang.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={language === lang.id}
                              className="ui-as-menu__item"
                              onClick={() => { setLanguage(lang.id); setOpenMenu(null); }}
                            >
                              <FlagSvg code={lang.id} />
                              <span>{lang.name}</span>
                              {language === lang.id && <CheckMark />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </span>

                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="palette" /><span>Appearance</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {([
                            { id: "system", label: "System", icon: "monitor" },
                            { id: "light", label: "Light", icon: "sun" },
                            { id: "dark", label: "Dark", icon: "moon" },
                          ] as const).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={appearance === opt.id}
                              className="ui-as-menu__item"
                              onClick={() => { setAppearance(opt.id); setOpenMenu(null); }}
                            >
                              <MenuIcon name={opt.icon} />
                              <span>{opt.label}</span>
                              {appearance === opt.id && <CheckMark />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </span>

                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); setActiveView("integrations"); setActiveNav("Integrations"); onNavigate?.("Integrations"); }}>
                      <MenuIcon name="plug" /><span>Integrations</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); setActiveView("profile"); setActiveNav("Settings"); onNavigate?.("Settings"); }}>
                      <MenuIcon name="settings" /><span>Settings</span>
                    </button>

                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); onNavigate?.("Download apps"); showToast("Download apps"); }}>
                      <MenuIcon name="download" /><span>Download apps</span>
                    </button>

                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); onNavigate?.("Changelog"); showToast("Changelog"); }}>
                      <MenuIcon name="clock" /><span>Changelog</span>
                    </button>
                    <span className="ui-as-menu__sub">
                      <button type="button" role="menuitem" aria-haspopup="menu" className="ui-as-menu__item">
                        <MenuIcon name="info" /><span>Learn more</span><ChevronRight size={13} className="ui-as-menu__chev" />
                      </button>
                      <div className="ui-as-menu__subpanel">
                        <div className="ui-as-menu" role="menu">
                          {["Documentation", "Help & feedback"].map((sub) => (
                            <button key={sub} type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); onNavigate?.(sub); showToast(sub); }}>
                              <span>{sub}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </span>

                    <span className="ui-as-menu__sep" />
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); onNavigate?.("Log out"); showToast("Signed out"); }}>
                      <MenuIcon name="logout" /><span>Log out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </span>
        </div>
      </aside>

      {/* Left Resizer */}
      <div
        className="ui-as-resizer"
        data-edge="left"
        data-dragging={resizingEdge === "left" ? "true" : undefined}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuenow={sideWidth}
        aria-valuemin={220}
        aria-valuemax={380}
        tabIndex={0}
        onPointerDown={(e) => { e.preventDefault(); setResizingEdge("left"); }}
      />

      {/* Main Panel */}
      <main className="ui-as-main">
        {activeView === "folders" && (
          <div className="ui-as-page">
            <div className="ui-as-page__inner">
              <header className="ui-as-page__head">
                {activeSelectedFolder && (
                  <div className="ui-as-page__crumb">
                    <button type="button" onClick={() => setSelectedFolderId(null)}>Files</button>
                    <span>/</span>
                    <span style={{ color: "var(--ink)", fontWeight: 500 }}>{activeSelectedFolder.name}</span>
                  </div>
                )}
                <h1 className="ui-as-page__title">{activeSelectedFolder ? activeSelectedFolder.name : "Files"}</h1>
                <p className="ui-as-page__sub">
                  {activeSelectedFolder
                    ? `${activeSelectedFolder.scope} folder · ${activeSelectedFolder.fileCount} files`
                    : "See files you recently used in chats and manage files saved in folders."}
                  {!activeSelectedFolder && (
                    <button type="button" className="ui-as-page__link" onClick={() => showToast("Files documentation")}>
                      Learn more
                    </button>
                  )}
                </p>
              </header>

              {activeSelectedFolder ? (
                <section className="ui-as-sec" aria-label="Folder files">
                  <div className="ui-as-sec__label">
                    <span>FILES</span>
                    <span className="ui-as-sec__count">
                      {FOLDER_FILES.filter((f) => f.folderId === activeSelectedFolder.id).length}
                    </span>
                  </div>
                  <div className="ui-as-file-list">
                    {FOLDER_FILES.filter((f) => f.folderId === activeSelectedFolder.id).length > 0 ? (
                      FOLDER_FILES.filter((f) => f.folderId === activeSelectedFolder.id).map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          className="ui-as-file-row"
                          onClick={() => openWorkspaceArtifact(file.tabKind, file.tabTitle)}
                        >
                          <span className="ui-as-file-row__badge" data-kind={file.type}>{file.type}</span>
                          <span className="ui-as-file-row__name">{file.name}</span>
                          <span className="ui-as-file-row__meta">{file.updated}</span>
                        </button>
                      ))
                    ) : (
                      <div className="ui-as-file-row" style={{ color: "var(--muted)" }}>
                        No files yet. Drop files here or ask the assistant to save a draft to this folder.
                      </div>
                    )}
                  </div>
                </section>
              ) : (
                <>
                  <section className="ui-as-sec" aria-label="Folders">
                    <div className="ui-as-sec__label">
                      <span>FOLDERS</span>
                      <span className="ui-as-sec__count">{visibleFolders.length}</span>
                    </div>
                    <div className="ui-as-toolbar">
                      <div className="ui-as-seg" role="tablist" aria-label="Folder scope">
                        {(["All", "Shared", "Private"] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            className="ui-as-seg__btn"
                            aria-selected={folderTab === tab}
                            data-on={folderTab === tab ? "true" : undefined}
                            onClick={() => setFolderTab(tab)}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>
                      <div className="ui-as-toolbar__right">
                        <button
                          type="button"
                          className="ui-as-btn-sm"
                          title={folderSortAsc ? "Sort Z–A" : "Sort A–Z"}
                          onClick={() => setFolderSortAsc((v) => !v)}
                        >
                          <span>↑↓</span>
                        </button>
                        <button
                          type="button"
                          className="ui-as-btn-sm"
                          title="Toggle grid or list view"
                          onClick={() => setFolderView((v) => (v === "grid" ? "list" : "grid"))}
                        >
                          <span>{folderView === "grid" ? "Grid" : "List"}</span>
                        </button>
                        <label className="ui-as-input">
                          <SearchIcon size={13} />
                          <input
                            placeholder="Search folders…"
                            aria-label="Search folders"
                            value={folderSearch}
                            onChange={(e) => setFolderSearch(e.target.value)}
                          />
                        </label>
                        <button
                          type="button"
                          className="ui-as-btn-primary"
                          onClick={() => setCreateFolderOpen((v) => !v)}
                        >
                          <span>+ Create folder</span>
                        </button>
                      </div>
                    </div>

                    {createFolderOpen && (
                      <div className="ui-as-create-bar">
                        <input
                          autoFocus
                          placeholder="Folder name (e.g. Q4 Launch)"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleCreateFolder();
                            if (e.key === "Escape") setCreateFolderOpen(false);
                          }}
                        />
                        <button type="button" className="ui-as-btn-primary" onClick={handleCreateFolder}>
                          Create
                        </button>
                        <button type="button" className="ui-as-btn-sm" onClick={() => setCreateFolderOpen(false)}>
                          Cancel
                        </button>
                      </div>
                    )}

                    <div className="ui-as-folder-grid" data-view={folderView}>
                      {visibleFolders.map((folder) => (
                        <button
                          key={folder.id}
                          type="button"
                          className="ui-as-folder-card"
                          onClick={() => {
                            setSelectedFolderId(folder.id);
                            setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                          }}
                        >
                          <FolderGlyph className="ui-as-folder-card__icon" />
                          <div className="ui-as-folder-card__meta">
                            <b>{folder.name}</b>
                            <span>{folder.scope} · {folder.fileCount} files</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="ui-as-sec" aria-label="File templates">
                    <div className="ui-as-sec__label">
                      <span>FILE TEMPLATES</span>
                      <span className="ui-as-sec__count">{visibleTemplates.length}</span>
                    </div>
                    <div className="ui-as-toolbar">
                      <div className="ui-as-seg" role="tablist" aria-label="Template ownership">
                        {(["All", "Mine", "Shared with me"] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            className="ui-as-seg__btn"
                            aria-selected={tplTab === tab}
                            data-on={tplTab === tab ? "true" : undefined}
                            onClick={() => setTplTab(tab)}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>
                      <div className="ui-as-toolbar__right">
                        <span className="ui-as-anchor" data-menu-root="true">
                          <button
                            type="button"
                            className="ui-as-btn-sm"
                            aria-expanded={openMenu === "tpl-type"}
                            onClick={() => setOpenMenu(openMenu === "tpl-type" ? null : "tpl-type")}
                          >
                            <span>Type: {tplType}</span>
                            <ChevronDown size={12} />
                          </button>
                          {openMenu === "tpl-type" && (
                            <div className="ui-as-popover ui-as-popover--down-right">
                              <div className="ui-as-menu" role="menu" style={{ minWidth: 148 }}>
                                {(["All", "PDF", "Spreadsheet", "Document"] as const).map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    role="menuitemradio"
                                    aria-checked={tplType === opt}
                                    className="ui-as-menu__item"
                                    onClick={() => { setTplType(opt); setOpenMenu(null); }}
                                  >
                                    <span>{opt}</span>
                                    {tplType === opt && <CheckMark />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </span>
                        <button
                          type="button"
                          className="ui-as-btn-sm"
                          title="Sort templates"
                          onClick={() => setTplSortAsc((v) => !v)}
                        >
                          <span>↑↓</span>
                        </button>
                        <label className="ui-as-input">
                          <SearchIcon size={13} />
                          <input
                            placeholder="Search templates…"
                            aria-label="Search templates"
                            value={tplSearch}
                            onChange={(e) => setTplSearch(e.target.value)}
                          />
                        </label>
                        <button
                          type="button"
                          className="ui-as-btn-sm"
                          onClick={() => showToast("Upload a file to save as template")}
                        >
                          <span>+ Add template</span>
                        </button>
                      </div>
                    </div>

                    <div className="ui-as-template-grid">
                      {visibleTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          className="ui-as-template"
                          onClick={() => openWorkspaceArtifact(tpl.tabKind, tpl.tabTitle)}
                        >
                          <div className="ui-as-doc-thumb">
                            <div className="ui-as-doc-sheet">
                              <span className="ui-as-doc-line ui-as-doc-line--head" />
                              <span className="ui-as-doc-line" style={{ width: "86%" }} />
                              <span className="ui-as-doc-line" style={{ width: "74%" }} />
                              <span className="ui-as-doc-line" style={{ width: "62%" }} />
                            </div>
                            <span className="ui-as-doc-badge" data-kind={tpl.badge}>{tpl.badge}</span>
                          </div>
                          <div className="ui-as-template__info">
                            <b>{tpl.title}</b>
                            <span>{tpl.kindLabel} · {tpl.owner} · {tpl.scope}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        )}

        {activeView === "integrations" && (
          <div className="ui-as-page">
            <div className="ui-as-page__inner">
              <header className="ui-as-page__head">
                <h1 className="ui-as-page__title">Integrations</h1>
                <p className="ui-as-page__sub">
                  Connect the tools your team already uses and work with them right in the chat.
                </p>
              </header>

              <div className="ui-as-toolbar">
                <div className="ui-as-seg" role="tablist" aria-label="Integration status">
                  {(["All", "Connected", "Available"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      className="ui-as-seg__btn"
                      aria-selected={intTab === tab}
                      data-on={intTab === tab ? "true" : undefined}
                      onClick={() => setIntTab(tab)}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <div className="ui-as-toolbar__right">
                  <label className="ui-as-input">
                    <SearchIcon size={13} />
                    <input
                      placeholder="Search integrations"
                      aria-label="Search integrations"
                      value={intSearch}
                      onChange={(e) => setIntSearch(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="ui-as-btn-primary"
                    onClick={() => showToast("Integration request sent")}
                  >
                    <span>+ Request</span>
                  </button>
                </div>
              </div>

              {(["Popular", "Google", "Communication"] as const).map((cat) => {
                const q = intSearch.trim().toLowerCase();
                const allInCat = INTEGRATIONS_CATALOG.filter((item) => item.category === cat)
                  .filter((item) => {
                    const isOn = connectedApps.has(item.id);
                    if (intTab === "Connected") return isOn;
                    if (intTab === "Available") return !isOn;
                    return true;
                  })
                  .filter((item) => !q || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q));
                if (allInCat.length === 0) return null;

                const isExpanded = !!expandedIntCats[cat] || !!q || intTab !== "All";
                const shown = isExpanded ? allInCat : allInCat.filter((i) => !i.overflow);
                const hidden = isExpanded ? [] : allInCat.filter((i) => i.overflow);

                return (
                  <section key={cat} className="ui-as-sec" aria-label={cat}>
                    <div className="ui-as-sec__label">
                      <span>{cat}</span>
                      <span className="ui-as-sec__count">{allInCat.length}</span>
                    </div>
                    <div className="ui-as-int-grid">
                      {shown.map((item) => {
                        const isOn = connectedApps.has(item.id);
                        return (
                          <div key={item.id} className="ui-as-int-card">
                            <span className="ui-as-int-card__icon" aria-hidden="true">
                              <IntegrationBrandIcon item={item} uid={uid} />
                            </span>
                            <div className="ui-as-int-card__text">
                              <b>{item.name}</b>
                              <span>{item.desc}</span>
                            </div>
                            <button
                              type="button"
                              className="ui-as-int-toggle"
                              data-connected={isOn ? "true" : undefined}
                              aria-pressed={isOn}
                              aria-label={isOn ? `Disconnect ${item.name}` : `Connect ${item.name}`}
                              onClick={() => toggleIntegration(item.id, item.name)}
                            >
                              {isOn ? (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
                              ) : (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {hidden.length > 0 && (
                      <button
                        type="button"
                        className="ui-as-int-more"
                        onClick={() => setExpandedIntCats((prev) => ({ ...prev, [cat]: true }))}
                      >
                        <span>
                          {hidden.slice(0, 2).map((h) => h.name).join(", ")}
                          {hidden.length > 2 ? ` and ${hidden.length - 2} more` : ""}
                        </span>
                        <ChevronRight size={13} />
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )}

        {activeView === "members" && (
          <div className="ui-as-page">
            <div className="ui-as-page__inner">
              <header className="ui-as-page__head">
                <h1 className="ui-as-page__title">Members &amp; teams</h1>
                <p className="ui-as-page__sub">Manage workspace seats, roles, and team access for {activeWorkspace}.</p>
              </header>

              <div className="ui-as-stats">
                <div className="ui-as-stat">
                  <span>Seats</span>
                  <b>{members.length} of 10</b>
                </div>
                <div className="ui-as-stat">
                  <span>Admins</span>
                  <b>{members.filter((m) => m.role === "Owner" || m.role === "Admin").length}</b>
                </div>
                <div className="ui-as-stat">
                  <span>Pending invites</span>
                  <b>1</b>
                </div>
              </div>

              <div className="ui-as-toolbar">
                <div className="ui-as-seg" role="tablist">
                  {(["Members", "Teams"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      className="ui-as-seg__btn"
                      aria-selected={membersTab === t}
                      data-on={membersTab === t ? "true" : undefined}
                      onClick={() => setMembersTab(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button type="button" className="ui-as-btn-primary" onClick={() => setInviteOpen((v) => !v)}>
                  <span>+ Invite member</span>
                </button>
              </div>

              {inviteOpen && (
                <div className="ui-as-create-bar">
                  <input
                    autoFocus
                    placeholder="teammate@acme.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && inviteEmail.trim()) {
                        const email = inviteEmail.trim();
                        const namePart = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                        setMembers((prev) => [...prev, { id: `m-${Date.now()}`, name: namePart || "New Teammate", email, role: "Member", team: "Product" }]);
                        setInviteEmail("");
                        setInviteOpen(false);
                        showToast(`Invited ${email}`);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="ui-as-btn-primary"
                    onClick={() => {
                      const email = inviteEmail.trim() || "sam@acme.com";
                      const namePart = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                      setMembers((prev) => [...prev, { id: `m-${Date.now()}`, name: namePart || "New Teammate", email, role: "Member", team: "Product" }]);
                      setInviteEmail("");
                      setInviteOpen(false);
                      showToast(`Invited ${email}`);
                    }}
                  >
                    Send invite
                  </button>
                </div>
              )}

              {membersTab === "Members" ? (
                <div className="ui-as-table">
                  {members.map((m) => (
                    <div key={m.id} className="ui-as-table__row">
                      <span className="ui-as-user__initials">{getInitials(m.name)}</span>
                      <div className="ui-as-table__info">
                        <b>{m.name}</b>
                        <span>{m.email} · {m.team}</span>
                      </div>
                      <span className="ui-as-role-pill">{m.role}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ui-as-table">
                  {[
                    { name: "Brand & Creative", count: "2 members", desc: "Owns brand guidelines and campaign briefs" },
                    { name: "Growth", count: "2 members", desc: "Manages paid channels, Q3 launch, and analytics" },
                    { name: "Product & Engineering", count: "2 members", desc: "Builds workspace tools and agent workflows" },
                  ].map((team) => (
                    <div key={team.name} className="ui-as-table__row">
                      <div className="ui-as-table__info">
                        <b>{team.name}</b>
                        <span>{team.desc}</span>
                      </div>
                      <span className="ui-as-role-pill">{team.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeView === "billing" && (
          <div className="ui-as-page">
            <div className="ui-as-page__inner">
              <header className="ui-as-page__head">
                <h1 className="ui-as-page__title">Billing</h1>
                <p className="ui-as-page__sub">Pro plan · {billingCycle === "Monthly" ? "$49" : "$39"} per member / month</p>
              </header>

              <div className="ui-as-toolbar">
                <div className="ui-as-seg" role="tablist">
                  {(["Monthly", "Yearly"] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      role="tab"
                      className="ui-as-seg__btn"
                      aria-selected={billingCycle === cycle}
                      data-on={billingCycle === cycle ? "true" : undefined}
                      onClick={() => setBillingCycle(cycle)}
                    >
                      {cycle === "Yearly" ? "Yearly (−20%)" : "Monthly"}
                    </button>
                  ))}
                </div>
                <button type="button" className="ui-as-btn-sm" onClick={() => showToast("Invoice history downloaded")}>
                  Download invoices
                </button>
              </div>

              <div className="ui-as-stats">
                <div className="ui-as-stat">
                  <span>Current plan</span>
                  <b>Pro</b>
                </div>
                <div className="ui-as-stat">
                  <span>Upcoming bill</span>
                  <b>{billingCycle === "Monthly" ? `$${members.length * 49}` : `$${members.length * 39}`}</b>
                </div>
                <div className="ui-as-stat">
                  <span>Renewal date</span>
                  <b>Oct 1, 2026</b>
                </div>
              </div>

              <section className="ui-as-sec" aria-label="Usage">
                <div className="ui-as-sec__label"><span>USAGE THIS CYCLE</span></div>
                <div className="ui-as-meter-list">
                  {[
                    { label: "Seats", value: `${members.length} / 10`, pct: Math.min(100, (members.length / 10) * 100) },
                    { label: "Credits", value: "34,000 / 50,000", pct: 68 },
                    { label: "Storage", value: "42.6 GB / 100 GB", pct: 43 },
                    { label: "Agent runs", value: "2,310 / 2,500", pct: 92 },
                  ].map((meter) => (
                    <div key={meter.label} className="ui-as-meter">
                      <div className="ui-as-meter__top">
                        <b>{meter.label}</b>
                        <span>{meter.value}</span>
                      </div>
                      <span className="ui-as-meter__track"><i style={{ width: `${meter.pct}%` }} /></span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeView === "profile" && (
          <div className="ui-as-page">
            <div className="ui-as-page__inner" style={{ maxWidth: 640 }}>
              <header className="ui-as-page__head">
                <h1 className="ui-as-page__title">Profile settings</h1>
                <p className="ui-as-page__sub">Update your personal details, theme preference, and notifications.</p>
              </header>

              <div className="ui-as-form-card">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="ui-as-user__initials" style={{ width: 42, height: 42, fontSize: 14 }}>
                    {getInitials(profileName)}
                  </span>
                  <div className="ui-as-table__info">
                    <b>{profileName}</b>
                    <span>{profileEmail}</span>
                  </div>
                </div>
                <div className="ui-as-field">
                  <label htmlFor={`${uid}-pname`}>Full name</label>
                  <input id={`${uid}-pname`} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                </div>
                <div className="ui-as-field">
                  <label htmlFor={`${uid}-pemail`}>Email</label>
                  <input id={`${uid}-pemail`} value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} />
                </div>
                <div className="ui-as-field">
                  <label>Appearance</label>
                  <div className="ui-as-seg" style={{ width: "fit-content" }}>
                    {(["system", "light", "dark"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className="ui-as-seg__btn"
                        data-on={appearance === opt ? "true" : undefined}
                        onClick={() => setAppearance(opt)}
                        style={{ textTransform: "capitalize" }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="ui-as-form-card">
                <div className="ui-as-sec__label"><span>NOTIFICATIONS</span></div>
                <div>
                  {([
                    { key: "mentions" as const, title: "Mentions & replies", desc: "Get notified when teammates mention you in a shared chat" },
                    { key: "approvals" as const, title: "Agent approvals", desc: "Prompt immediately when an agent needs permission to run" },
                    { key: "digest" as const, title: "Weekly digest", desc: "Receive a Monday summary of completed agent runs" },
                  ]).map((item) => (
                    <div key={item.key} className="ui-as-pref-row">
                      <div>
                        <b>{item.title}</b>
                        <span>{item.desc}</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notifPrefs[item.key]}
                        className="ui-as-switch"
                        data-on={notifPrefs[item.key] ? "true" : undefined}
                        onClick={() => setNotifPrefs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {(activeView === "start" || activeView === "thread") && (
          <>
            {activeView === "thread" && activeChat && (
              <header className="ui-as-thread-head">
                <div className="ui-as-thread-head__left">
                  <button
                    type="button"
                    className="ui-as-thread-head__home"
                    onClick={() => {
                      setActiveView("start");
                      setActiveChatId(null);
                      setActiveNav("New chat");
                      setPhase("start");
                      setTurns([]);
                    }}
                  >
                    Home
                  </button>
                  <span>/</span>
                  <span className="ui-as-thread-head__title">{activeChat.title}</span>
                </div>
              </header>
            )}
            <section className="ui-as-start" data-phase={activeView === "thread" ? "chat" : phase} aria-busy={loading || undefined}>
              {activeView === "start" && phase !== "chat" ? (
                <h1 className="ui-as-start__title">{greetingText}</h1>
              ) : (
                <div ref={threadRef} className="ui-as-start__thread">
                  <div className="ui-as-start__column">
                    {activeView === "thread" && activePreset?.intro && (
                      <div className="ui-as-msg" data-instant="true">
                        <p className="ui-as-msg__p">{activePreset.intro}</p>
                      </div>
                    )}
                    {turns.map((turn, tIdx) => (
                      <React.Fragment key={turn.id}>
                        <p className="ui-as-msg-user" data-instant={turn.id.startsWith("preset-") ? "true" : undefined}>{turn.userText}</p>
                        <div className="ui-as-msg" data-instant={turn.id.startsWith("preset-") ? "true" : undefined}>
                          <div className="ui-thinkc ui-as-msg__thinking" data-done={turn.thinkingDone ? "true" : undefined}>
                            <button
                              type="button"
                              className="ui-thinkc__head"
                              aria-expanded={turn.thinkingOpen}
                              onClick={() =>
                                setTurns((prev) =>
                                  prev.map((t) => (t.id === turn.id ? { ...t, thinkingOpen: !t.thinkingOpen } : t)),
                                )
                              }
                            >
                              <span className="ui-thinkc__mark" aria-hidden="true">
                                {Array.from({ length: 9 }).map((_, idx) => (
                                  <i key={idx} style={{ animationDelay: `${((idx % 3) + Math.floor(idx / 3)) * 120}ms` }} />
                                ))}
                              </span>
                              <span className="ui-thinkc__title">
                                {turn.thinkingDone ? `Worked for ${turn.thinkingDuration}` : "Thinking"}
                              </span>
                              <span className="ui-thinkc__chevron" aria-hidden="true">
                                <svg viewBox="0 0 16 16"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
                              </span>
                            </button>
                            <div className="ui-thinkc__body" data-open={turn.thinkingOpen ? "true" : "false"}>
                              <div className="ui-thinkc__clip">
                                <ol className="ui-thinkc__list" aria-live="polite">
                                  {turn.steps.slice(0, Math.min(turn.steps.length, turn.activeStep + 1)).map((step, sIdx) => (
                                    <li
                                      key={step}
                                      className="ui-thinkc__item"
                                      data-kind="step"
                                      data-active={!turn.thinkingDone && sIdx === turn.activeStep ? "true" : undefined}
                                    >
                                      <span className="ui-thinkc__node" aria-hidden="true"><span className="ui-thinkc__dot" /></span>
                                      <div className="ui-thinkc__content"><span className="ui-thinkc__label" dir="auto">{step}</span></div>
                                    </li>
                                  ))}
                                  {turn.thinkingDone && (
                                    <li className="ui-thinkc__item" data-kind="done">
                                      <span className="ui-thinkc__node" aria-hidden="true">
                                        <svg viewBox="0 0 16 16" className="ui-thinkc__check">
                                          <circle cx="8" cy="8" r="6.5" /><path d="M5.4 8.3l1.75 1.75L10.7 6.4" />
                                        </svg>
                                      </span>
                                      <div className="ui-thinkc__content"><span className="ui-thinkc__label" dir="auto">Ready</span></div>
                                    </li>
                                  )}
                                </ol>
                              </div>
                            </div>
                          </div>
                          {renderStreamedParagraphs(turn)}
                          {activeView === "thread" && tIdx === 0 && activePreset?.agents && (
                            <div className="ui-as-agents-box">
                              <div className="ui-as-agents-box__head">
                                <span>Agents working</span>
                                <span>{activePreset.agents.filter((a) => a.status === "done").length}/{activePreset.agents.length} done</span>
                              </div>
                              <div className="ui-as-agents-pills">
                                {activePreset.agents.map((ag) => (
                                  <button
                                    key={ag.name}
                                    type="button"
                                    className="ui-as-agent-pill"
                                    data-selected={selectedAgentName === ag.name ? "true" : undefined}
                                    onClick={() => setSelectedAgentName(selectedAgentName === ag.name ? null : ag.name)}
                                  >
                                    <span className="ui-as-agent-dot" data-working={ag.status === "working" ? "true" : undefined} />
                                    <span>{ag.name}</span>
                                  </button>
                                ))}
                              </div>
                              {selectedAgentName && activePreset.agents.find((a) => a.name === selectedAgentName) && (
                                <div className="ui-as-agent-detail">
                                  {activePreset.agents.find((a) => a.name === selectedAgentName)?.detail}
                                </div>
                              )}
                            </div>
                          )}
                          {activeView === "thread" && tIdx === 0 && activePreset?.suggestedArtifact && (
                            <button
                              type="button"
                              className="ui-as-art-chip"
                              onClick={() => openWorkspaceArtifact(activePreset.suggestedArtifact!.kind, activePreset.suggestedArtifact!.title)}
                            >
                              <MenuIcon name="doc" />
                              <span>{activePreset.suggestedArtifact.label}</span>
                            </button>
                          )}
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Composer */}
              <div className="ui-as-start__composer">
                <div className="ui-ccc" data-tray={activeView === "thread" || phase === "chat" ? "off" : undefined} data-menu-root="true">
                  {activeView === "thread" && activePreset?.agents && (
                    <div className="ui-as-orch-bar">
                      <b>Orchestrator</b>
                      <span>· Routes each request</span>
                    </div>
                  )}
              {/* Full-width + Add Menu */}
              {openMenu === "add" && (
                <div className="ui-as-plus-pop" role="menu" aria-label="Add to the chat">
                  <div className="ui-as-menu__title">Add</div>
                  <div className="ui-as-menu__list">
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Attach files and folders"); }}>
                      <MenuIcon name="clip" /><span>Files and folders</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Attached Claude"); }}>
                      <span className="ui-as-menu__logo"><ClaudeBrandIcon /></span><span>Attach Claude</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => setOpenMenu("folder")}>
                      <MenuIcon name="folder" /><span>Work in a folder</span><span className="ui-as-menu__inline-desc">Choose a folder for this chat</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Goal set for this chat"); }}>
                      <MenuIcon name="goal" /><span>Goal</span><span className="ui-as-menu__inline-desc">Set a goal to keep working toward</span>
                    </button>
                    <button type="button" role="menuitemcheckbox" aria-checked={planMode} className="ui-as-menu__item" onClick={() => { setPlanMode((p) => !p); setOpenMenu(null); }}>
                      <MenuIcon name="plan" /><span>Plan mode</span><span className="ui-as-menu__inline-desc">Turn on plan mode</span>{planMode && <CheckMark />}
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Recording skill…"); }}>
                      <MenuIcon name="record" /><span>Record a skill</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("Opened drawing canvas"); }}>
                      <span className="ui-as-menu__logo">
                        <svg viewBox="0 0 24 24" fill="none" stroke="#14b8a6" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 15C6 10 8.5 6 10 6.5C12 7.2 6 15 8 16C10 17 13.5 9 15.5 10C17.3 10.9 13 16 14.8 16.8C16 17.3 18 15 20 13" />
                          <path d="M4 20H12" />
                        </svg>
                      </span>
                      <span>Draw</span><span className="ui-as-menu__inline-desc">Sketch a drawing</span>
                    </button>
                  </div>
                  <div className="ui-as-menu__title" style={{ marginTop: 4 }}>Plugins</div>
                  <div className="ui-as-menu__list">
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); openWorkspaceArtifact("doc-checklist", "q3-launch-checklist.md", "linear.app"); }}>
                      <span className="ui-as-menu__logo">
                        <svg viewBox="0 0 24 24"><path d="M6.5 2.5H14L19.5 8V19.5C19.5 20.6 18.6 21.5 17.5 21.5H6.5C5.4 21.5 4.5 20.6 4.5 19.5V4.5C4.5 3.4 5.4 2.5 6.5 2.5Z" fill="#3e7bfa" /><path d="M14 2.5V6.5C14 7.3 14.7 8 15.5 8H19.5" fill="#fff" fillOpacity="0.45" /><path d="M8 13H16M8 16.5H13.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
                      </span>
                      <span>Documents</span><span className="ui-as-menu__inline-desc">Create and edit documents</span>
                    </button>
                    <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setOpenMenu(null); showToast("PDF plugin enabled"); }}>
                      <span className="ui-as-menu__logo">
                        <svg viewBox="0 0 24 24"><path d="M6.5 2.5H14L19.5 8V19.5C19.5 20.6 18.6 21.5 17.5 21.5H6.5C5.4 21.5 4.5 20.6 4.5 19.5V4.5C4.5 3.4 5.4 2.5 6.5 2.5Z" fill="#e5484d" /><path d="M14 2.5V6.5C14 7.3 14.7 8 15.5 8H19.5" fill="#fff" fillOpacity="0.45" /><path d="M8 13H16M8 16.5H13.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
                      </span>
                      <span>PDF</span><span className="ui-as-menu__inline-desc">Read, create and verify PDFs</span>
                    </button>
                  </div>
                </div>
              )}

              <section className="ui-ccc__body" data-recording={recording ? "true" : "false"} aria-label="Message composer">
                <div className="ui-ccc__write" onClick={() => textareaRef.current?.focus()}>
                  <div className="ui-ccc__field">
                    <textarea
                      ref={textareaRef}
                      className="ui-ccc__message"
                      placeholder={activeView === "thread" ? "Ask anything or @ to add context" : phase === "chat" ? "Reply…" : "Help me brainstorm ideas for…"}
                      aria-label="Message"
                      spellCheck={false}
                      dir="auto"
                      value={recording ? voiceDraft || "Listening…" : input}
                      readOnly={recording}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          submitPrompt(input);
                        }
                      }}
                    />
                  </div>
                  <div className="ui-ccc__tools" onClick={(e) => e.stopPropagation()}>
                    <div className="ui-ccc__group">
                      <button
                        type="button"
                        className="ui-ccc__icon-btn"
                        aria-label="Add"
                        aria-haspopup="menu"
                        aria-expanded={openMenu === "add"}
                        onClick={() => setOpenMenu(openMenu === "add" ? null : "add")}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M8 2.5c.28 0 .5.22.5.5v4.5H13a.5.5 0 0 1 0 1H8.5V13a.5.5 0 0 1-1 0V8.5H3a.5.5 0 0 1 0-1h4.5V3c0-.28.22-.5.5-.5Z" />
                        </svg>
                      </button>

                      <span className="ui-as-anchor" data-menu-root="true">
                        <button
                          type="button"
                          className="ui-ccc__approval"
                          aria-haspopup="listbox"
                          aria-expanded={openMenu === "approval"}
                          data-danger={currentApproval.danger ? "true" : undefined}
                          onClick={() => setOpenMenu(openMenu === "approval" ? null : "approval")}
                        >
                          <span className="ui-ccc__approval-icon" aria-hidden="true">
                            <svg viewBox="0 0 68.155 68.155" fill="none">
                              <path d="M52.5305 32.6557V24.8463C52.5305 22.1016 54.7555 19.8766 57.5001 19.8766C60.2448 19.8766 62.4698 22.1016 62.4698 24.8463V42.027C62.4698 53.3194 53.3154 62.4735 42.0233 62.4735H34.2388M22.7127 39.7552L15.94 31.8537C14.8314 30.5602 13.2129 29.8159 11.5094 29.8159H11.1235C8.11379 29.8159 5.67395 32.2558 5.67395 35.2655C5.67395 36.3412 5.99241 37.393 6.58919 38.2881L16.4118 53.0221C20.3482 58.9269 26.9753 62.4735 34.0719 62.4735" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M52.534 24.1378V16.3284C52.534 13.5837 50.3091 11.3588 47.5644 11.3588C44.8197 11.3588 42.5948 13.5837 42.5948 16.3284V29.8174" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M42.5958 29.8198V10.6513C42.5958 7.90661 40.3708 5.68163 37.6262 5.68163C34.8815 5.68163 32.6565 7.90661 32.6565 10.6513V28.4" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M32.6576 28.3975V16.3284C32.6576 13.5837 30.4326 11.3588 27.6879 11.3588C24.9433 11.3588 22.7183 13.5837 22.7183 16.3284V39.7567" stroke="currentColor" strokeWidth="4.7" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                          <span>{currentApproval.label}</span>
                        </button>
                        {openMenu === "approval" && (
                          <div className="ui-as-popover ui-as-popover--up">
                            <div className="ui-as-menu ui-as-approval-pop" role="listbox" aria-label="How should actions be approved?">
                              <div className="ui-as-menu__title">
                                <span>How should actions be approved?</span>
                                <button type="button" className="ui-as-menu__title-link" onClick={() => { setOpenMenu(null); showToast("Permissions guide"); }}>Learn more</button>
                              </div>
                              <div className="ui-as-menu__list">
                                {APPROVAL_MODES.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    role="option"
                                    aria-selected={approval === m.id}
                                    aria-checked={approval === m.id}
                                    data-rich=""
                                    data-danger={m.danger ? "true" : undefined}
                                    className="ui-as-menu__item"
                                    onClick={() => { setApproval(m.id); setOpenMenu(null); }}
                                  >
                                    <span className="ui-as-menu__label">
                                      <span>{m.label}</span>
                                      <small>{m.desc}</small>
                                    </span>
                                    {approval === m.id && <CheckMark />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </span>

                      {planMode && (
                        <button type="button" className="ui-ccc__plan-pill" onClick={() => setPlanMode(false)} title="Disable plan mode">
                          <span>Plan</span>
                          <CloseIcon size={10} />
                        </button>
                      )}
                    </div>

                    <div className="ui-ccc__group ui-ccc__group--end">
                      {recording ? (
                        <div className="ui-as-voice">
                          <span className="ui-as-voice__bars" aria-hidden="true">
                            {[0, 120, 240, 80, 180, 60].map((d, i) => (
                              <i key={i} style={{ animationDelay: `${d}ms` }} />
                            ))}
                          </span>
                          <button type="button" className="ui-ccc__icon-btn ui-ccc__icon-btn--stroke" aria-label="Discard recording" onClick={() => setRecording(false)}>
                            <CloseIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className="ui-ccc__send"
                            aria-label="Confirm recording"
                            onClick={() => {
                              if (voiceDraft) setInput((prev) => (prev ? `${prev} ${voiceDraft}` : voiceDraft));
                              setRecording(false);
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="ui-as-anchor" data-menu-root="true">
                            <button
                              type="button"
                              className="ui-ccc__model"
                              aria-haspopup="listbox"
                              aria-expanded={openMenu === "model"}
                              onClick={() => setOpenMenu(openMenu === "model" ? null : "model")}
                            >
                              <span title={model}>{model}</span>
                              <span className="ui-ccc__chevron" aria-hidden="true"><ChevronDown size={14} /></span>
                            </button>
                            {openMenu === "model" && (
                              <div className="ui-as-popover ui-as-popover--up-right">
                                <div className="ui-as-menu ui-as-model-pop" role="listbox" aria-label="Select a model">
                                  <div className="ui-as-menu__title">Select a model</div>
                                  <div className="ui-as-menu__list">
                                    {MODEL_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        role="option"
                                        aria-selected={model === opt.id}
                                        aria-checked={model === opt.id}
                                        className="ui-as-menu__item"
                                        onClick={() => { setModel(opt.id); setOpenMenu(null); }}
                                      >
                                        <span className="ui-as-menu__logo">
                                          {opt.provider === "claude" ? (
                                            <ClaudeBrandIcon />
                                          ) : opt.provider === "openai" ? (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></svg>
                                          ) : (
                                            <CmdIcon name="sparkle" uid={uid} />
                                          )}
                                        </span>
                                        <span>{opt.id}</span>
                                        {model === opt.id && <CheckMark />}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </span>

                          <button
                            type="button"
                            className="ui-ccc__icon-btn ui-ccc__icon-btn--stroke"
                            aria-label="Voice input"
                            onClick={() => setRecording(true)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M7 6.5C7 4.01472 9.01472 2 11.5 2C13.9853 2 16 4.01472 16 6.5V11.5C16 13.9853 13.9853 16 11.5 16C9.01472 16 7 13.9853 7 11.5V6.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M11.5 19H11.0828C7.57267 19 4.57706 16.4623 4 13M11.5 19H11.9172C15.4273 19 18.4229 16.4623 19 13M11.5 19V22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>

                          <button
                            type="button"
                            className="ui-ccc__send"
                            aria-label="Send message"
                            disabled={loading || !input.trim()}
                            onClick={() => submitPrompt(input)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M12 5.5V19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Tray below composer (shown in start phase) */}
              {activeView === "start" && phase !== "chat" && (
                <div className="ui-as-composer__tray">
                  <span className="ui-as-anchor" data-menu-root="true">
                    <button
                      type="button"
                      className="ui-as-tray-link"
                      aria-haspopup="menu"
                      aria-expanded={openMenu === "folder"}
                      onClick={() => setOpenMenu(openMenu === "folder" ? null : "folder")}
                    >
                      <svg className="ui-as-tray-link__folder" viewBox="0 0 67 67" fill="none" aria-hidden="true">
                        <path d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z" fill="#00A1FF" />
                        <path d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77" stroke="#00A1FF" strokeWidth="4.19" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z" fill="#3CC7FF" stroke="#3CC7FF" strokeWidth="4.19" />
                      </svg>
                      <span>{selectedFolder ?? "Work in a folder"}</span>
                    </button>
                    {openMenu === "folder" && (
                      <div className="ui-as-popover ui-as-popover--up">
                        <div className="ui-as-menu" role="menu">
                          <span className="ui-as-menu__title">Folders</span>
                          {folders.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={selectedFolder === f.name}
                              className="ui-as-menu__item"
                              onClick={() => {
                                setSelectedFolder(selectedFolder === f.name ? null : f.name);
                                setOpenMenu(null);
                              }}
                            >
                              <MenuIcon name="folder" /><span>{f.name}</span>
                              {selectedFolder === f.name && <CheckMark />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </span>

                  <span className="ui-as-anchor" data-menu-root="true">
                    <button
                      type="button"
                      className="ui-as-tray-link ui-as-tray-link--apps"
                      aria-haspopup="menu"
                      aria-expanded={openMenu === "apps"}
                      onClick={() => setOpenMenu(openMenu === "apps" ? null : "apps")}
                    >
                      Connect apps
                      <span className="ui-as-apps" aria-hidden="true">
                        {loading ? (
                          <>
                            <span className="ui-sklc ui-as-skel" style={{ width: 13, height: 13 }} />
                            <span className="ui-sklc ui-as-skel" style={{ width: 13, height: 13 }} />
                            <span className="ui-sklc ui-as-skel" style={{ width: 13, height: 13 }} />
                          </>
                        ) : (
                          <>
                            <GmailLogo uid={uid} />
                            <SlackLogo />
                            <ClickUpLogo uid={uid} />
                          </>
                        )}
                      </span>
                    </button>
                    {openMenu === "apps" && (
                      <div className="ui-as-popover ui-as-popover--up-right">
                        <div className="ui-as-menu" role="menu">
                          <span className="ui-as-menu__title">Apps</span>
                          {APPS_LIST.map((app) => {
                            const on = connectedApps.has(app.id);
                            return (
                              <button
                                key={app.id}
                                type="button"
                                role="menuitemcheckbox"
                                aria-checked={on}
                                className="ui-as-menu__item"
                                onClick={() => {
                                  const next = new Set(connectedApps);
                                  if (on) next.delete(app.id);
                                  else next.add(app.id);
                                  setConnectedApps(next);
                                }}
                              >
                                <span className="ui-as-menu__logo">
                                  {app.id === "gmail" && <GmailLogo uid={`${uid}-m`} />}
                                  {app.id === "slack" && <SlackLogo />}
                                  {app.id === "clickup" && <ClickUpLogo uid={`${uid}-m`} />}
                                </span>
                                <span>{app.name}</span>
                                {on && <CheckMark />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Prompt Chips (or Loading Skeletons) */}
          {activeView === "start" && phase !== "chat" && (
            <div className="ui-as-chips">
              <div className="ui-as-chips__row">
                {QUICK_CHIPS.slice(0, 4).map((chip, idx) =>
                  loading ? (
                    <span key={chip.id} className="ui-sklc ui-as-skel" data-skel="" style={{ width: chip.skelW, height: 32 }} />
                  ) : (
                    <button key={chip.id} type="button" className="ui-as-chip" data-n={String(idx)} title={chip.label} onClick={() => submitPrompt(chip.label)}>
                      <QuickChipIcon id={chip.id} /><span>{chip.label}</span>
                    </button>
                  ),
                )}
              </div>
              <div className="ui-as-chips__row">
                {QUICK_CHIPS.slice(4).map((chip, idx) =>
                  loading ? (
                    <span key={chip.id} className="ui-sklc ui-as-skel" data-skel="" style={{ width: chip.skelW, height: 32 }} />
                  ) : (
                    <button key={chip.id} type="button" className="ui-as-chip" data-n={String(idx + 4)} title={chip.label} onClick={() => submitPrompt(chip.label)}>
                      <QuickChipIcon id={chip.id} /><span>{chip.label}</span>
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
            </section>
          </>
        )}
      </main>

      {/* Right Resizer */}
      <div
        className="ui-as-resizer"
        data-edge="right"
        data-dragging={resizingEdge === "right" ? "true" : undefined}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize workspace"
        aria-valuenow={panelWidth}
        aria-valuemin={280}
        aria-valuemax={520}
        tabIndex={0}
        onPointerDown={(e) => { e.preventDefault(); setResizingEdge("right"); }}
      />

      {/* Right Workspace Panel */}
      <aside className="ui-as-panel" data-ws="" aria-label="Workspace" inert={!panelOpen || undefined}>
        <header className="ui-as-panel__head">
          <div className="ui-asw-bar">
            <div className="ui-asw-ptabs" role="tablist" aria-label="Workspace">
              {wsTabs.map((tab) => {
                const isOn = tab.id === activeWsTab?.id;
                return (
                  <span key={tab.id} className="ui-asw-ptab-wrap" data-on={isOn ? "true" : undefined}>
                    <button
                      type="button"
                      role="tab"
                      className="ui-asw-ptab"
                      aria-selected={isOn}
                      aria-keyshortcuts="Delete"
                      title={tab.title}
                      onClick={() => setActiveTabId(tab.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Delete" || e.key === "Backspace") {
                          e.preventDefault();
                          closeWsTab(tab.id);
                        }
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                        {tab.kind === "new" ? (
                          <>
                            <circle cx="12" cy="12" r="10" />
                            <path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z" strokeLinejoin="round" />
                            <path d="M21 15H3M21 9H3" strokeLinecap="round" />
                          </>
                        ) : tab.kind === "sheet-budget" ? (
                          <>
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <path d="M3 9h18M3 15h18M9 3v18" />
                          </>
                        ) : (
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" strokeLinecap="round" strokeLinejoin="round" />
                        )}
                      </svg>
                      <span className="ui-asw-ptab__name" dir="auto">{tab.title}</span>
                    </button>
                    <button type="button" className="ui-asw-ptab__close" tabIndex={-1} aria-label={`Close ${tab.title}`} onClick={() => closeWsTab(tab.id)}>
                      <CloseIcon size={10} />
                    </button>
                  </span>
                );
              })}
            </div>
            <button type="button" className="ui-asw-ptab-new" aria-label="New tab" title="New tab" onClick={addNewWsTab}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <path d="M12 4V20M20 12H4" />
              </svg>
            </button>
          </div>
          <button
            className="ui-as-icon-btn"
            type="button"
            aria-label="Close workspace"
            onClick={() => {
              setPanelOpen(false);
              window.setTimeout(() => panelOpenBtnRef.current?.focus(), 60);
            }}
          >
            <PanelRightIcon />
          </button>
        </header>

        <div className="ui-as-panel__body">
          {activeWsTab?.kind === "new" && (
            <div className="ui-asw">
              <label className="ui-asw__address">
                <SearchIcon size={14} />
                <input
                  placeholder="Search or enter URL"
                  aria-label="Search or enter URL"
                  value={wsFilter}
                  onChange={(e) => setWsFilter(e.target.value)}
                />
              </label>

              <section className="ui-asw__section" aria-label="Tools">
                <h3 className="ui-asw__label">Tools</h3>
                <div className="ui-asw__list">
                  {[
                    { kind: "tool-terminal" as const, name: "Terminal", kbd: "⌃`" },
                    { kind: "tool-browser" as const, name: "Browser", kbd: "⌘⇧B" },
                    { kind: "tool-notes" as const, name: "Notes", kbd: "⌘⇧N" },
                  ]
                    .filter((t) => !wsFilter || t.name.toLowerCase().includes(wsFilter.toLowerCase()))
                    .map((tool) => (
                      <div key={tool.kind} className="ui-asw__row">
                        <button type="button" className="ui-asw__open" onClick={() => openWorkspaceArtifact(tool.kind, tool.name)}>
                          <span className="ui-asw__tile" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                              {tool.kind === "tool-terminal" && <path d="M4 17l6-6-6-6M12 19h8" />}
                              {tool.kind === "tool-browser" && <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>}
                              {tool.kind === "tool-notes" && <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5" />}
                            </svg>
                          </span>
                          <span className="ui-asw__name" style={{ flex: 1 }}>{tool.name}</span>
                          <kbd className="ui-asw__kbd">{tool.kbd}</kbd>
                        </button>
                        <button
                          type="button"
                          className="ui-asw__more"
                          aria-label={`More for ${tool.name}`}
                          onClick={(e) => { e.stopPropagation(); openWorkspaceArtifact(tool.kind, tool.name); }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" />
                          </svg>
                        </button>
                      </div>
                    ))}
                </div>
              </section>

              <section className="ui-asw__section" aria-label="Suggested">
                <h3 className="ui-asw__label">Suggested</h3>
                <div className="ui-asw__list">
                  {[
                    { kind: "doc-paper" as const, mark: "A", title: "GEO: Generative Engine Optimization", tabTitle: "geo-paper.md", meta: "arxiv.org" },
                    { kind: "doc-tokens" as const, mark: "N", title: "Design tokens – naming guide", tabTitle: "design-tokens-naming.md", meta: "notion.so" },
                    { kind: "doc-checklist" as const, mark: "L", title: "Q3 launch checklist", tabTitle: "q3-launch-checklist.md", meta: "linear.app" },
                    { kind: "sheet-budget" as const, mark: "S", title: "Q3 launch budget", tabTitle: "q3-launch-budget.csv", meta: "sheets.google.com" },
                  ]
                    .filter((s) => !wsFilter || s.title.toLowerCase().includes(wsFilter.toLowerCase()) || s.meta.toLowerCase().includes(wsFilter.toLowerCase()))
                    .map((item) => (
                      <div key={item.kind} className="ui-asw__row">
                        <button type="button" className="ui-asw__open ui-asw__source" onClick={() => openWorkspaceArtifact(item.kind, item.tabTitle, item.meta)}>
                          <span className="ui-asw__tile ui-asw__tile--mark" aria-hidden="true">{item.mark}</span>
                          <span className="ui-asw__text">
                            <span className="ui-asw__name">{item.title}</span>
                            <span className="ui-asw__meta">{item.meta}</span>
                          </span>
                        </button>
                      </div>
                    ))}
                </div>
              </section>
            </div>
          )}

          {(activeWsTab?.kind === "doc-checklist" || activeWsTab?.kind === "doc-tokens") && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="doc" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />
                  </svg>
                </span>
                <div className="ui-asw-art__title">
                  <b>{activeWsTab.kind === "doc-checklist" ? "q3-launch-checklist.md" : "design-tokens-naming.md"}</b>
                  <span>{activeWsTab.kind === "doc-checklist" ? "linear.app · Updated 2h ago" : "notion.so · Updated Mon"}</span>
                </div>
              </div>

              <div className="ui-asw-tb" role="toolbar" aria-label="Formatting" data-ws-menu="true">
                <span className="ui-asw-tb__group">
                  <button type="button" className="ui-asw-tool" title="Undo (⌘Z)" aria-label="Undo" onClick={() => document.execCommand?.("undo")}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
                  </button>
                  <button type="button" className="ui-asw-tool" title="Redo (⇧⌘Z)" aria-label="Redo" onClick={() => document.execCommand?.("redo")}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>
                  </button>
                </span>

                <span className="ui-as-anchor">
                  <button type="button" className="ui-asw-tool" aria-label="Block style" aria-expanded={docBlockMenu === "block"} onClick={() => setDocBlockMenu(docBlockMenu === "block" ? null : "block")}>
                    <span style={{ fontFamily: "serif", fontSize: 13 }}>T</span><ChevronDown size={11} />
                  </button>
                  {docBlockMenu === "block" && (
                    <div className="ui-as-popover ui-as-popover--down">
                      <div className="ui-as-menu" role="menu" style={{ minWidth: 148 }}>
                        {["Text", "Heading 1", "Heading 2", "Heading 3", "Quote"].map((b) => (
                          <button key={b} type="button" role="menuitem" className="ui-as-menu__item" onClick={() => setDocBlockMenu(null)}><span>{b}</span></button>
                        ))}
                      </div>
                    </div>
                  )}
                </span>

                <span className="ui-asw-tb__group">
                  <button type="button" className="ui-asw-tool" title="Bold (⌘B)" aria-label="Bold" onClick={() => document.execCommand?.("bold")}><b>B</b></button>
                  <button type="button" className="ui-asw-tool" title="Italic (⌘I)" aria-label="Italic" onClick={() => document.execCommand?.("italic")}><i style={{ fontFamily: "serif" }}>I</i></button>
                  <button type="button" className="ui-asw-tool" title="Underline (⌘U)" aria-label="Underline" onClick={() => document.execCommand?.("underline")}><span style={{ textDecoration: "underline" }}>U</span></button>
                  <button type="button" className="ui-asw-tool" title="Link (⌘K)" aria-label="Link" onClick={() => showToast("Insert link")}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                  </button>
                </span>

                <span className="ui-as-anchor">
                  <button type="button" className="ui-asw-tool" aria-label="More formatting" aria-expanded={docBlockMenu === "more"} onClick={() => setDocBlockMenu(docBlockMenu === "more" ? null : "more")}>
                    <span>⋯</span><ChevronDown size={11} />
                  </button>
                  {docBlockMenu === "more" && (
                    <div className="ui-as-popover ui-as-popover--down-right">
                      <div className="ui-as-menu" role="menu" style={{ minWidth: 196 }}>
                        {[
                          { label: "Bulleted list", kbd: "⇧⌘8" },
                          { label: "Numbered list", kbd: "⇧⌘7" },
                          { label: "Checklist", kbd: "⇧⌘9" },
                          { label: "Strikethrough", kbd: "⇧⌘X" },
                          { label: "Inline code", kbd: "⌘E" },
                          { label: "Clear formatting", kbd: "" },
                        ].map((m) => (
                          <button key={m.label} type="button" role="menuitem" className="ui-as-menu__item" onClick={() => setDocBlockMenu(null)}>
                            <span>{m.label}</span>{m.kbd && <kbd className="ui-as-menu__kbd">{m.kbd}</kbd>}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </span>
              </div>

              {activeWsTab.kind === "doc-checklist" ? (
                <>
                  <div className="ui-asw-doc">
                    <h1>Q3 launch checklist</h1>
                    <p>Everything that has to be true before the launch on Sep 30. Tick it off as it lands.</p>
                    <ul className="ui-asw-checklist">
                      {checklist.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className="ui-asw-checkitem"
                            data-done={item.done ? "true" : undefined}
                            aria-pressed={item.done}
                            onClick={() => setChecklist((prev) => prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
                          >
                            <span className="ui-asw-checkitem__box" aria-hidden="true">
                              {item.done && (
                                <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                                </svg>
                              )}
                            </span>
                            <span>{item.text}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="ui-asw-dc__foot">{checklistStats.words} words · {checklistStats.chars} characters</div>
                </>
              ) : (
                <>
                  <div className="ui-asw-doc" contentEditable suppressContentEditableWarning>
                    <h1>Design tokens – naming guide</h1>
                    <p>Tokens are named for what they do, not for how they look: <code>color-text-muted</code>, not <code>gray-500</code>. A name reads from the general to the specific.</p>
                    <ul className="ui-asw-bullets">
                      <li>Category first: color, space, radius, shadow</li>
                      <li>Then the role: text, surface, line</li>
                      <li>State last: hover, pressed, disabled</li>
                    </ul>
                  </div>
                  <div className="ui-asw-dc__foot">46 words · 278 characters</div>
                </>
              )}
            </div>
          )}

          {activeWsTab?.kind === "doc-paper" && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="doc" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" /></svg>
                </span>
                <div className="ui-asw-art__title">
                  <b>geo-paper.md</b>
                  <span>arxiv.org · Paper notes</span>
                </div>
              </div>
              <div className="ui-asw-doc">
                <h1>GEO: Generative Engine Optimization</h1>
                <p>Structured citations, concise factual statistics, and clear quotations improve answer visibility by up to 40% across generative search engines.</p>
              </div>
            </div>
          )}

          {activeWsTab?.kind === "sheet-budget" && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="sheet" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18" /></svg>
                </span>
                <div className="ui-asw-art__title">
                  <b>q3-launch-budget.csv</b>
                  <span>sheets.google.com · Updated yesterday</span>
                </div>
              </div>

              <div className="ui-asw-tb" role="toolbar" aria-label="Sheet" data-ws-menu="true">
                <span className="ui-asw-tb__group">
                  <button type="button" className="ui-asw-tool" aria-label="Undo" title="Undo (⌘Z)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg></button>
                  <button type="button" className="ui-asw-tool" aria-label="Redo" title="Redo (⇧⌘Z)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg></button>
                </span>
                <button
                  type="button"
                  className="ui-asw-tool"
                  aria-label="Bold"
                  aria-pressed={sheetBold.has(`${selCell.r},${selCell.c}`)}
                  onClick={() => {
                    const key = `${selCell.r},${selCell.c}`;
                    const next = new Set(sheetBold);
                    if (next.has(key)) next.delete(key);
                    else next.add(key);
                    setSheetBold(next);
                  }}
                >
                  <b>B</b>
                </button>
                <span className="ui-as-anchor">
                  <button type="button" className="ui-asw-tool" aria-label="Number format" aria-expanded={sheetMenu === "fmt"} onClick={() => setSheetMenu(sheetMenu === "fmt" ? null : "fmt")}>
                    <span>Aa</span><ChevronDown size={11} />
                  </button>
                  {sheetMenu === "fmt" && (
                    <div className="ui-as-popover ui-as-popover--down">
                      <div className="ui-as-menu" role="menu" style={{ minWidth: 136 }}>
                        {(["general", "number", "percent", "currency"] as const).map((f) => (
                          <button key={f} type="button" role="menuitemradio" aria-checked={sheetFmt === f} className="ui-as-menu__item" onClick={() => { setSheetFmt(f); setSheetMenu(null); }}>
                            <span style={{ textTransform: "capitalize" }}>{f}</span>{sheetFmt === f && <CheckMark />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </span>
                <span className="ui-asw-tb__group">
                  <button type="button" className="ui-asw-tool" aria-label="Sort A to Z" title="Sort A to Z" onClick={() => sortSheet(true)}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 18V4" /></svg>
                  </button>
                  <button type="button" className="ui-asw-tool" aria-label="Sort Z to A" title="Sort Z to A" onClick={() => sortSheet(false)}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h4M11 9h7M11 13h10M3 7l3-3 3 3M6 4v14" /></svg>
                  </button>
                </span>
                <span className="ui-as-anchor">
                  <button type="button" className="ui-asw-tool" aria-label="Rows and columns" aria-expanded={sheetMenu === "rows"} onClick={() => setSheetMenu(sheetMenu === "rows" ? null : "rows")}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 12h18M12 3v18" /></svg>
                    <ChevronDown size={11} />
                  </button>
                  {sheetMenu === "rows" && (
                    <div className="ui-as-popover ui-as-popover--down-right">
                      <div className="ui-as-menu" role="menu" style={{ minWidth: 164 }}>
                        <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setSheetData((p) => [...p, ["", "", "", ""]]); setSheetMenu(null); }}><span>Insert row</span></button>
                        <button type="button" role="menuitem" className="ui-as-menu__item" onClick={() => { setSheetData((p) => (p.length > 6 ? p.slice(0, -1) : p)); setSheetMenu(null); }}><span>Delete last row</span></button>
                      </div>
                    </div>
                  )}
                </span>
              </div>

              <div className="ui-asw-sh">
                <div className="ui-asw-sh__bar">
                  <input className="ui-asw-sh__ref" value={sheetStatus.ref} readOnly aria-label="Cell reference" />
                  <span className="ui-asw-sh__fx">fx</span>
                  <input
                    value={formulaDraft}
                    aria-label="Formula bar"
                    onChange={(e) => {
                      const v = e.target.value;
                      setFormulaDraft(v);
                      setSheetData((prev) =>
                        prev.map((row, ri) =>
                          ri === selCell.r ? row.map((cell, ci) => (ci === selCell.c ? v : cell)) : row,
                        ),
                      );
                    }}
                  />
                </div>
                <div className="ui-asw-sh__wrap">
                  <table className="ui-asw-sh__grid">
                    <thead>
                      <tr>
                        <th className="ui-asw-sh__corner" />
                        {["A", "B", "C", "D"].map((col, ci) => (
                          <th key={col} className="ui-asw-sh__col" data-on={selCell.c === ci ? "true" : undefined}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sheetData.map((row, ri) => (
                        <tr key={ri}>
                          <th className="ui-asw-sh__row" data-on={selCell.r === ri ? "true" : undefined}>{ri + 1}</th>
                          {row.map((_, ci) => {
                            const computed = evalSheetCell(sheetData, ri, ci);
                            const isNum = ri > 0 && ci > 0 && computed !== "" && !Number.isNaN(Number(computed));
                            const isSel = selCell.r === ri && selCell.c === ci;
                            return (
                              <td
                                key={ci}
                                className="ui-asw-sh__cell"
                                data-num={isNum ? "true" : undefined}
                                data-bold={sheetBold.has(`${ri},${ci}`) ? "true" : undefined}
                                data-sel={isSel ? "true" : undefined}
                                onClick={() => {
                                  setSelCell({ r: ri, c: ci });
                                  setFormulaDraft(sheetData[ri][ci]);
                                }}
                              >
                                {isNum ? formatSheetValue(computed, ci, sheetFmt) : computed}
                                {isSel && <span className="ui-asw-sh__handle" aria-hidden="true" />}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="ui-asw-sh__status">
                  <span>Sum <b>{sheetStatus.sum}</b></span>
                  <span>Average <b>{sheetStatus.avg}</b></span>
                  <span>Count <b>{sheetStatus.count}</b></span>
                </div>
              </div>
            </div>
          )}

          {activeWsTab?.kind === "brief-summer" && (
            <div className="ui-asw-brief">
              <div className="ui-asw-brief__tabs" role="tablist">
                {(["Brief", "Assets", "Activity"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    role="tab"
                    className="ui-asw-brief__tab"
                    aria-selected={briefSubTab === st}
                    data-on={briefSubTab === st ? "true" : undefined}
                    onClick={() => setBriefSubTab(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {briefSubTab === "Brief" && (
                <>
                  <div className="ui-asw-brief__hero">
                    <div>
                      <b>Linen Overshirt</b>
                      <span>$89 · 412 sold this month</span>
                    </div>
                    <span className="ui-asw-brief__pill">Bestseller</span>
                  </div>

                  <div className="ui-asw-brief__sec">
                    <span className="ui-asw-brief__lbl">Selling angle</span>
                    <div className="ui-asw-brief__radios" role="radiogroup" aria-label="Selling angle">
                      {(["Desire-driven", "Problem-solution", "Social proof"] as const).map((angle) => (
                        <button
                          key={angle}
                          type="button"
                          role="radio"
                          aria-checked={briefAngle === angle}
                          className="ui-asw-brief__radio"
                          data-on={briefAngle === angle ? "true" : undefined}
                          onClick={() => setBriefAngle(angle)}
                        >
                          <span>{angle}</span>
                          {briefAngle === angle && <CheckMark />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ui-asw-brief__sec">
                    <span className="ui-asw-brief__lbl">Audience</span>
                    <div className="ui-asw-brief__tags">
                      {["Warm-weather commuters", "Minimalist wardrobe", "28–42 urban"].map((tag) => (
                        <span key={tag} className="ui-asw-brief__tag">{tag}</span>
                      ))}
                    </div>
                  </div>

                  <div className="ui-asw-brief__sec">
                    <span className="ui-asw-brief__lbl">Channels</span>
                    <div className="ui-asw-brief__channels">
                      {(["Instagram", "TikTok", "Facebook"] as const).map((ch) => (
                        <div key={ch} className="ui-asw-brief__ch">
                          <span>{ch}</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={!!briefChannels[ch]}
                            aria-label={`Toggle ${ch}`}
                            className="ui-as-switch"
                            data-on={briefChannels[ch] ? "true" : undefined}
                            onClick={() => setBriefChannels((prev) => ({ ...prev, [ch]: !prev[ch] }))}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="ui-asw-brief__sec">
                    <span className="ui-asw-brief__lbl">Palette</span>
                    <div className="ui-asw-brief__swatches">
                      {[
                        { name: "Sand", hex: "#d8cbb8" },
                        { name: "Olive", hex: "#6b7456" },
                        { name: "Off-white", hex: "#f4f2ec" },
                        { name: "Ink", hex: "#18181b" },
                      ].map((sw) => (
                        <span key={sw.name} className="ui-asw-brief__swatch">
                          <i style={{ background: sw.hex }} />
                          <span>{sw.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {briefSubTab === "Assets" && (
                <div className="ui-asw-brief__sec">
                  {[
                    { title: "Hook #1 · Packing essential", copy: "The one layer you pack first and never take off." },
                    { title: "Hook #2 · Quiet demand", copy: "412 people replaced their blazer with this last month." },
                    { title: "Hook #3 · Day to night", copy: "Cool at 28°C, sharp at dinner." },
                  ].map((asset) => (
                    <div key={asset.title} className="ui-asw-brief__hero" style={{ alignItems: "flex-start" }}>
                      <div>
                        <b>{asset.title}</b>
                        <span>{asset.copy}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {briefSubTab === "Activity" && (
                <div className="ui-asw-brief__sec">
                  {[
                    "Brand research attached Sand & Olive palette · 2m ago",
                    "Campaign manager enabled Instagram, TikTok, Facebook · 3m ago",
                    "Audience research synced 84 customer reviews · 4m ago",
                  ].map((entry) => (
                    <div key={entry} className="ui-asw-brief__ch" style={{ fontSize: 12, color: "var(--text)" }}>
                      {entry}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeWsTab?.kind === "tool-terminal" && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="code" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 17l6-6-6-6M12 19h8" /></svg>
                </span>
                <div className="ui-asw-art__title"><b>Terminal</b><span>~/workspace/q3-campaign</span></div>
              </div>
              <pre className="ui-asw-term">{`$ git status -sb\n## main...origin/main\n M briefs/q3-launch-checklist.md\n\n$ npm run check\n✓ 42 checks passed in 0.8s`}</pre>
            </div>
          )}

          {activeWsTab?.kind === "tool-browser" && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="doc" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /></svg>
                </span>
                <div className="ui-asw-art__title"><b>Browser</b><span>preview.staging.local</span></div>
              </div>
              <div className="ui-asw-doc"><p>Live staging preview ready. Ask the assistant to inspect copy, layout, or metrics on this page.</p></div>
            </div>
          )}

          {activeWsTab?.kind === "tool-notes" && (
            <div className="ui-asw-art">
              <div className="ui-asw-art__head">
                <span className="ui-asw-art__glyph" data-type="doc" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" /></svg>
                </span>
                <div className="ui-asw-art__title"><b>Notes</b><span>Local scratchpad</span></div>
              </div>
              <textarea className="ui-asw-notes" aria-label="Workspace notes" value={notesText} onChange={(e) => setNotesText(e.target.value)} />
            </div>
          )}
        </div>
      </aside>

      {/* Rich Command Palette Modal (.ui-as-cmd > .ui-cmc) */}
      {cmdOpen && (
        <div
          className="ui-as-cmd"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onClick={(e) => { if (e.target === e.currentTarget) setCmdOpen(false); }}
        >
          <div className="ui-cmc">
            <div className="ui-cmc__search">
              <SearchIcon size={15} />
              <input
                autoFocus
                role="combobox"
                aria-expanded="true"
                aria-label="Command"
                placeholder="Type a command or search…"
                value={cmdQuery}
                onChange={(e) => { setCmdQuery(e.target.value); setCmdIndex(0); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setCmdIndex((i) => (filteredCmds.length ? (i + 1) % filteredCmds.length : 0));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setCmdIndex((i) => (filteredCmds.length ? (i - 1 + filteredCmds.length) % filteredCmds.length : 0));
                  } else if (e.key === "Tab") {
                    e.preventDefault();
                    const cur = filteredCmds[cmdIndex]?.group;
                    const nextIdx = filteredCmds.findIndex((c, idx) => idx > cmdIndex && c.group !== cur);
                    setCmdIndex(nextIdx !== -1 ? nextIdx : 0);
                  } else if (e.key === "Enter" && filteredCmds[cmdIndex]) {
                    e.preventDefault();
                    executeCmd(filteredCmds[cmdIndex]);
                  }
                }}
              />
              <kbd className="ui-cmc__enter" aria-hidden="true">↵</kbd>
            </div>

            <div className="ui-cmc__list" role="listbox">
              {(["Suggestions", "Share", "General", "Go to"] as const).map((groupName) => {
                const groupItems = filteredCmds.filter((c) => c.group === groupName);
                if (groupItems.length === 0) return null;
                return (
                  <div key={groupName} className="ui-cmc__group">
                    <div className="ui-cmc__group-label">{groupName}</div>
                    {groupItems.map((item) => {
                      const flatIdx = filteredCmds.indexOf(item);
                      const isActive = flatIdx === cmdIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          data-active={isActive ? "true" : undefined}
                          className="ui-cmc__item"
                          onMouseEnter={() => setCmdIndex(flatIdx)}
                          onClick={() => executeCmd(item)}
                        >
                          <span className="ui-cmc__icon" aria-hidden="true"><CmdIcon name={item.icon} uid={uid} /></span>
                          <span className="ui-cmc__title">{item.title}</span>
                          {item.hint && <span className="ui-cmc__hint">{item.hint}</span>}
                          {item.kbd && (
                            <span className="ui-cmc__keys">
                              {item.kbd.map((k, ki) => <kbd key={ki}>{k}</kbd>)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="ui-cmc__foot">
              <span className="ui-cmc__foot-item"><kbd>Tab</kbd> to jump between sections</span>
              <span className="ui-cmc__foot-item"><kbd>⌘</kbd><kbd>K</kbd> to open</span>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="ui-as-toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default AssistantHome;
