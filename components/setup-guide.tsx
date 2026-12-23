/**
 * @component SetupGuide
 * @description Onboarding panel with a progress bar and collapsible task groups that strike through when done.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from "react";

export interface SetupTask {
  id: string;
  label: string;
  done?: boolean;
}

export interface SetupGroup {
  id: string;
  title: string;
  tasks: SetupTask[];
}

export interface SetupGuideProps {
  /** Groups with an id, a title and tasks; each task has an id, a label and an optional done flag */
  groups: SetupGroup[];
  /** Heading above the bar */
  title?: string;
  /** Shows an Edit link in the header */
  onEdit?: () => void;
  /** Shows a close button in the header */
  onClose?: () => void;
  /** Called with the ids of all finished tasks */
  onChange?: (done: string[]) => void;
  /** Extra class on the panel */
  className?: string;
}

const STYLE_ID = "ui-sgd-styles";

const CSS = `
.ui-sgd {
  --ui-sgd-card: var(--aui-surface, #ffffff);
  --ui-sgd-line: var(--aui-border, #ececec);
  --ui-sgd-ink: var(--aui-ink, #171717);
  --ui-sgd-text: var(--aui-ink, #262626);
  --ui-sgd-muted: var(--aui-muted, #a3a3a3);
  --ui-sgd-icon: var(--aui-muted, #737373);
  --ui-sgd-track: #ececec;
  --ui-sgd-accent: var(--aui-blue, #4fb0fe);
  --ui-sgd-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-sgd-open: var(--aui-subtle, #f6f6f7);
  --ui-sgd-dot: #e1e3e8;
  --ui-sgd-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  box-sizing: border-box;
  width: 100%;
  max-width: 320px;
  padding: 16px 8px 8px;
  background: var(--ui-sgd-card);
  border: 1px solid var(--ui-sgd-line);
  border-radius: calc(var(--aui-radius-lg, 16px) + 4px);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 8px 24px rgba(0, 0, 0, 0.035);
  font-family: var(--aui-font, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  color: var(--ui-sgd-ink);
  -webkit-font-smoothing: antialiased;
}
.ui-sgd *, .ui-sgd *::before, .ui-sgd *::after {
  box-sizing: border-box;
}
.ui-sgd button {
  margin: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.ui-sgd button:focus-visible {
  outline: 2px solid var(--ui-sgd-focus);
  outline-offset: 2px;
}
.ui-sgd__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 8px;
}
.ui-sgd__title {
  min-width: 0;
  margin: 0;
  text-align: start;
  overflow-wrap: anywhere;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}
.ui-sgd__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-right: -4px;
}
.ui-sgd__edit {
  padding: 2px 6px;
  border-radius: calc(var(--aui-radius-sm, 7px) - 1px);
  font-size: 14px;
  line-height: 20px;
  color: var(--ui-sgd-accent) !important;
  transition: opacity 160ms ease;
}
.ui-sgd__edit:hover {
  opacity: 0.75;
}
.ui-sgd__icon-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: var(--aui-radius-sm, 7px);
  color: var(--ui-sgd-icon) !important;
  transition: background-color 160ms ease, color 160ms ease;
}
.ui-sgd__icon-btn:hover {
  background: var(--aui-subtle, #f2f2f2) !important;
  color: var(--ui-sgd-ink) !important;
}
.ui-sgd__icon-btn svg {
  width: 16px;
  height: 16px;
}
.ui-sgd__track {
  display: block;
  height: 5px;
  margin: 10px 8px 8px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--ui-sgd-track);
}
.ui-sgd__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ui-sgd-accent);
  transform-origin: left center;
  transition: transform 700ms var(--ui-sgd-ease);
}
.ui-sgd__body {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows 420ms var(--ui-sgd-ease), opacity 260ms ease;
}
.ui-sgd__body[data-hidden] {
  grid-template-rows: 0fr;
  opacity: 0;
}
.ui-sgd__groups {
  min-height: 0;
  overflow: hidden;
}
.ui-sgd__group {
  border-radius: calc(var(--aui-radius-lg, 16px) - 4px);
  transition: background-color 260ms ease;
}
.ui-sgd__group[data-open] {
  background: var(--ui-sgd-open);
}
.ui-sgd__group-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 11px 12px;
  border-radius: calc(var(--aui-radius-lg, 16px) - 4px);
  text-align: left;
}
.ui-sgd__group-title {
  position: relative;
  min-width: 0;
  text-align: start;
  overflow-wrap: anywhere;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  transition: color 300ms ease;
}
.ui-sgd__group-title::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 52%;
  height: 1.5px;
  border-radius: 1px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 420ms var(--ui-sgd-ease);
}
.ui-sgd__group-title[data-done]::after {
  transform: scaleX(1);
}
.ui-sgd__chevron {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  color: var(--ui-sgd-icon);
  transition: transform 320ms var(--ui-sgd-ease);
}
.ui-sgd__group[data-open] .ui-sgd__chevron {
  transform: rotate(180deg);
}
.ui-sgd__panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 380ms var(--ui-sgd-ease);
}
.ui-sgd__group[data-open] .ui-sgd__panel {
  grid-template-rows: 1fr;
}
.ui-sgd__tasks {
  min-height: 0;
  overflow: hidden;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ui-sgd__tasks li:last-child {
  padding-bottom: 8px;
}
.ui-sgd__task {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 7px 12px;
  border-radius: calc(var(--aui-radius-sm, 7px) + 3px);
  text-align: left;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 260ms ease, transform 320ms var(--ui-sgd-ease), color 260ms ease;
}
.ui-sgd__group[data-open] .ui-sgd__task {
  opacity: 1;
  transform: none;
  transition-delay: 80ms;
}
.ui-sgd__task[data-state="current"] {
  color: var(--ui-sgd-text);
}
.ui-sgd__task[data-state="current"]:hover .ui-sgd__mark {
  background: #d3d7de;
}
.ui-sgd__task[data-state="locked"] {
  color: var(--ui-sgd-muted);
  cursor: default;
}
.ui-sgd__task[data-state="done"] {
  color: var(--ui-sgd-muted);
}
.ui-sgd__mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border-radius: 50%;
  transition: background-color 200ms ease;
}
.ui-sgd__task[data-state="current"] .ui-sgd__mark {
  background: var(--ui-sgd-dot);
}
.ui-sgd__task[data-state="locked"] .ui-sgd__mark {
  color: var(--aui-placeholder, #d4d4d4);
}
.ui-sgd__task[data-state="done"] .ui-sgd__mark {
  color: var(--ui-sgd-accent);
}
.ui-sgd__mark svg {
  width: 16px;
  height: 16px;
}
.ui-sgd__task[data-state="done"] .ui-sgd__mark svg {
  animation: ui-sgd-pop 420ms var(--ui-sgd-ease);
}
.ui-sgd__task-label {
  min-width: 0;
  text-align: start;
  white-space: pre-line;
  overflow-wrap: anywhere;
  font-size: 14px;
  line-height: 20px;
  text-decoration-line: line-through;
  text-decoration-color: transparent;
  text-decoration-thickness: 1.5px;
  transition: text-decoration-color 260ms ease;
}
.ui-sgd__task[data-state="done"] .ui-sgd__task-label {
  text-decoration-color: currentColor;
}
@keyframes ui-sgd-pop {
  from {
    transform: scale(0.5);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ui-sgd__fill,
  .ui-sgd__body,
  .ui-sgd__panel,
  .ui-sgd__task,
  .ui-sgd__chevron,
  .ui-sgd__group-title::after {
    transition: none;
  }
  .ui-sgd__mark svg {
    animation: none !important;
  }
}
:where(.dark, [data-theme="dark"]) .ui-sgd {
  --ui-sgd-focus: var(--aui-focus, rgba(77, 141, 255, 0.8));
  --ui-sgd-card: var(--aui-surface, #232326);
  --ui-sgd-line: var(--aui-border, rgba(255, 255, 255, 0.08));
  --ui-sgd-ink: var(--aui-ink, #ededed);
  --ui-sgd-text: var(--aui-ink, #dcdcdc);
  --ui-sgd-muted: var(--aui-muted, #8f8f8f);
  --ui-sgd-icon: var(--aui-muted, #8f8f8f);
  --ui-sgd-track: rgba(255, 255, 255, 0.1);
  --ui-sgd-open: var(--aui-subtle, #2a2a2d);
  --ui-sgd-dot: #3a3a3f;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35);
}
:where(.dark, [data-theme="dark"]) .ui-sgd__edit {
  color: var(--aui-info, #4fb0fe) !important;
}
:where(.dark, [data-theme="dark"]) .ui-sgd__icon-btn:hover {
  background: var(--aui-subtle, rgba(255, 255, 255, 0.06)) !important;
}
:where(.dark, [data-theme="dark"]) .ui-sgd__task[data-state="current"]:hover .ui-sgd__mark {
  background: #4a4a50;
}
:where(.dark, [data-theme="dark"]) .ui-sgd__task[data-state="locked"] .ui-sgd__mark {
  color: var(--aui-placeholder, #4a4a50);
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

function collectInitialDone(groups: SetupGroup[]): Set<string> {
  const set = new Set<string>();
  for (const g of groups) {
    for (const t of g.tasks) {
      if (t.done) set.add(t.id);
    }
  }
  return set;
}

function isGroupComplete(group: SetupGroup, done: Set<string>): boolean {
  return group.tasks.length > 0 && group.tasks.every((t) => done.has(t.id));
}

function findNextOpenGroup(groups: SetupGroup[], done: Set<string>, afterIndex = -1): string | null {
  for (let offset = 1; offset <= groups.length; offset++) {
    const idx = (afterIndex + offset) % groups.length;
    const candidate = groups[idx];
    if (candidate && !isGroupComplete(candidate, done)) {
      return candidate.id;
    }
  }
  return null;
}

export function SetupGuide({
  groups,
  title = "Setup guide",
  onEdit,
  onClose,
  onChange,
  className,
}: SetupGuideProps) {
  useStyle(STYLE_ID, CSS);

  const uid = useId();
  const [doneIds, setDoneIds] = useState<Set<string>>(() => collectInitialDone(groups));
  const [openId, setOpenId] = useState<string | null>(() => {
    const initialDone = collectInitialDone(groups);
    return findNextOpenGroup(groups, initialDone, -1);
  });
  const [minimized, setMinimized] = useState(false);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const { totalCount, doneCount } = useMemo(() => {
    let total = 0;
    let finished = 0;
    for (const g of groups) {
      for (const t of g.tasks) {
        total += 1;
        if (doneIds.has(t.id)) finished += 1;
      }
    }
    return { totalCount: total, doneCount: finished };
  }, [groups, doneIds]);

  const ratio = totalCount > 0 ? doneCount / totalCount : 0;
  const percent = Math.round(ratio * 100);
  const lowerTitle = title.toLowerCase();

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  const handleToggleGroup = (groupId: string) => {
    clearAdvanceTimer();
    setOpenId((prev) => (prev === groupId ? null : groupId));
  };

  const handleToggleTask = (groupIndex: number, group: SetupGroup, taskId: string, state: "done" | "current" | "locked") => {
    if (state === "locked") return;
    clearAdvanceTimer();

    const nextDone = new Set(doneIds);
    const wasDone = nextDone.has(taskId);
    if (wasDone) {
      nextDone.delete(taskId);
    } else {
      nextDone.add(taskId);
    }

    setDoneIds(nextDone);

    if (onChange) {
      const ordered: string[] = [];
      for (const g of groups) {
        for (const t of g.tasks) {
          if (nextDone.has(t.id)) ordered.push(t.id);
        }
      }
      onChange(ordered);
    }

    if (!wasDone && isGroupComplete(group, nextDone)) {
      const nextGroupId = findNextOpenGroup(groups, nextDone, groupIndex);
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const delay = reduced ? 0 : 480;
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        setOpenId(nextGroupId);
      }, delay);
    }
  };

  return (
    <section
      className={className ? `ui-sgd ${className}` : "ui-sgd"}
      aria-label={title}
    >
      <header className="ui-sgd__head">
        <h3 className="ui-sgd__title" dir="auto">
          {title}
        </h3>
        <div className="ui-sgd__actions">
          {onEdit && (
            <button type="button" className="ui-sgd__edit" onClick={onEdit}>
              Edit
            </button>
          )}
          <button
            type="button"
            className="ui-sgd__icon-btn"
            aria-label={minimized ? `Expand ${lowerTitle}` : `Minimize ${lowerTitle}`}
            aria-expanded={!minimized}
            onClick={() => setMinimized((m) => !m)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {minimized ? (
                <path d="M10 2h4v4M14 2 9.5 6.5M6 14H2v-4M2 14l4.5-4.5" />
              ) : (
                <path d="M9.5 2.5v4h4M9.5 6.5l4.5-4.5M6.5 13.5v-4h-4M6.5 9.5 2 14" />
              )}
            </svg>
          </button>
          {onClose && (
            <button
              type="button"
              className="ui-sgd__icon-btn"
              aria-label={`Close ${lowerTitle}`}
              onClick={onClose}
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <span
        className="ui-sgd__track"
        role="progressbar"
        aria-label={`${title} progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span
          className="ui-sgd__fill"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </span>

      <div
        className="ui-sgd__body"
        data-hidden={minimized ? "" : undefined}
        inert={minimized || undefined}
      >
        <div className="ui-sgd__groups">
          {groups.map((group, groupIndex) => {
            const isOpen = openId === group.id;
            const groupDone = isGroupComplete(group, doneIds);
            const panelId = `${uid}-${group.id}`;
            const firstUndoneIdx = group.tasks.findIndex((t) => !doneIds.has(t.id));

            return (
              <div
                key={group.id}
                className="ui-sgd__group"
                data-open={isOpen ? "true" : undefined}
              >
                <button
                  type="button"
                  className="ui-sgd__group-head"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggleGroup(group.id)}
                >
                  <span
                    className="ui-sgd__group-title"
                    data-done={groupDone ? "true" : undefined}
                    dir="auto"
                  >
                    {group.title}
                  </span>
                  <svg
                    className="ui-sgd__chevron"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
                  </svg>
                </button>

                <div
                  className="ui-sgd__panel"
                  id={panelId}
                  inert={!isOpen || undefined}
                >
                  <ul className="ui-sgd__tasks">
                    {group.tasks.map((task, taskIdx) => {
                      const state: "done" | "current" | "locked" = doneIds.has(task.id)
                        ? "done"
                        : taskIdx === firstUndoneIdx
                          ? "current"
                          : "locked";

                      return (
                        <li key={task.id}>
                          <button
                            type="button"
                            className="ui-sgd__task"
                            data-state={state}
                            disabled={state === "locked"}
                            aria-pressed={state === "done"}
                            onClick={() => handleToggleTask(groupIndex, group, task.id, state)}
                          >
                            <span className="ui-sgd__mark" aria-hidden="true">
                              {state === "locked" && (
                                <svg
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                >
                                  <circle cx="8" cy="8" r="6" />
                                  <path d="m4 12 8-8" />
                                </svg>
                              )}
                              {state === "done" && (
                                <svg viewBox="0 0 16 16" fill="none">
                                  <circle cx="8" cy="8" r="7" fill="currentColor" />
                                  <path
                                    d="m5 8.2 2 2 4-4.2"
                                    fill="none"
                                    stroke="#fff"
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <span className="ui-sgd__task-label" dir="auto">
                              {task.label}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default SetupGuide;
