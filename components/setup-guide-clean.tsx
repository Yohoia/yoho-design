/**
 * @component SetupGuide (Clean)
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

const STYLE_ID = "ui-sgdc-styles";

const CSS = `
.ui-sgdc {
  --ui-sgdc-card: var(--aui-surface, #ffffff);
  --ui-sgdc-strong: var(--aui-ink, #000000);
  --ui-sgdc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-sgdc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-sgdc-muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --ui-sgdc-faint: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --ui-sgdc-icon: var(--aui-muted, rgba(0, 0, 0, 0.447));
  --ui-sgdc-line: var(--aui-border, rgba(0, 0, 0, 0.06));
  --ui-sgdc-fill: rgba(0, 0, 0, 0.06);
  --ui-sgdc-ring: var(--aui-border-strong, rgba(0, 0, 0, 0.2));
  --ui-sgdc-wash: var(--aui-subtle, rgba(0, 0, 0, 0.03));
  --ui-sgdc-open: rgba(0, 0, 0, 0.025);
  --ui-sgdc-accent: rgba(0, 96, 226, 0.765);
  --ui-sgdc-on-accent: #ffffff;
  --ui-sgdc-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-sgdc-shadow: var(--aui-shadow-card, 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  --ui-sgdc-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  box-sizing: border-box;
  container-type: inline-size;
  width: 100%;
  max-width: 320px;
  border-radius: var(--aui-radius-lg, 10px);
  background: var(--ui-sgdc-card);
  box-shadow: var(--ui-sgdc-shadow);
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  color: var(--ui-sgdc-ink);
  -webkit-font-smoothing: antialiased;
}
.ui-sgdc *, .ui-sgdc *::before, .ui-sgdc *::after {
  box-sizing: border-box;
}
:where(.ui-sgdc) button {
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
:where(.ui-sgdc) svg {
  display: block;
  flex: none;
}
.ui-sgdc button:focus-visible {
  outline: 2px solid var(--ui-sgdc-focus);
  outline-offset: 2px;
}
.ui-sgdc__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 10px 0 16px;
}
.ui-sgdc__title {
  overflow: hidden;
  min-width: 0;
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  color: var(--ui-sgdc-strong);
  text-align: start;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ui-sgdc__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
}
.ui-sgdc__edit {
  height: 28px;
  padding: 0 8px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-sgdc-text);
  transition: background-color 100ms ease, color 100ms ease;
}
.ui-sgdc__edit:hover {
  background: var(--ui-sgdc-wash);
  color: var(--ui-sgdc-ink);
}
.ui-sgdc__icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  color: var(--ui-sgdc-icon);
  transition: background-color 100ms ease, color 100ms ease;
}
.ui-sgdc__icon-btn:hover {
  background: var(--ui-sgdc-wash);
  color: var(--ui-sgdc-ink);
}
.ui-sgdc__icon-btn svg {
  width: 16px;
  height: 16px;
}
.ui-sgdc__progress {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px 12px;
}
.ui-sgdc__track {
  display: block;
  flex: 1;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--ui-sgdc-fill);
}
.ui-sgdc__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ui-sgdc-accent);
  transform-origin: left center;
  transition: transform 700ms var(--ui-sgdc-ease);
}
.ui-sgdc__count {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--ui-sgdc-muted);
}
.ui-sgdc__body {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows 420ms var(--ui-sgdc-ease), opacity 260ms ease;
}
.ui-sgdc__body[data-hidden] {
  grid-template-rows: 0fr;
  opacity: 0;
}
.ui-sgdc__groups {
  display: grid;
  gap: 2px;
  min-height: 0;
  overflow: hidden;
  padding: 0 4px;
  border-top: 0.5px solid var(--ui-sgdc-line);
}
.ui-sgdc__groups::before, .ui-sgdc__groups::after {
  content: "";
  display: block;
  height: 2px;
}
.ui-sgdc__group {
  border-radius: calc(var(--aui-radius-lg, 10px) - 2px);
  transition: background-color 200ms ease;
}
.ui-sgdc__group[data-open] {
  background: var(--ui-sgdc-open);
}
.ui-sgdc__group-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 8px 8px 8px 12px;
  border-radius: calc(var(--aui-radius-lg, 10px) - 2px);
  text-align: left;
  transition: background-color 100ms ease;
}
.ui-sgdc__group-head:hover {
  background: var(--ui-sgdc-wash);
}
.ui-sgdc__group[data-open] .ui-sgdc__group-head:hover {
  background: none;
}
.ui-sgdc__group-title {
  position: relative;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-sgdc-strong);
  text-align: start;
  overflow-wrap: anywhere;
  transition: color 300ms ease;
}
.ui-sgdc__group-title[data-done] {
  color: var(--ui-sgdc-muted);
}
.ui-sgdc__group-title::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 52%;
  height: 1px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 420ms var(--ui-sgdc-ease);
}
.ui-sgdc__group-title[data-done]::after {
  transform: scaleX(1);
}
.ui-sgdc__chevron {
  width: 16px;
  height: 16px;
  margin-top: 2px;
  color: var(--ui-sgdc-icon);
  transition: transform 320ms var(--ui-sgdc-ease);
}
.ui-sgdc__group[data-open] .ui-sgdc__chevron {
  transform: rotate(180deg);
}
.ui-sgdc__panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 380ms var(--ui-sgdc-ease);
}
.ui-sgdc__group[data-open] .ui-sgdc__panel {
  grid-template-rows: 1fr;
}
.ui-sgdc__tasks {
  min-height: 0;
  overflow: hidden;
  margin: 0;
  padding: 0 4px;
  list-style: none;
}
.ui-sgdc__tasks li:last-child {
  padding-bottom: 6px;
}
.ui-sgdc__task {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 6px 8px;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  text-align: left;
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 260ms ease, transform 320ms var(--ui-sgdc-ease), color 260ms ease, background-color 100ms ease;
}
.ui-sgdc__group[data-open] .ui-sgdc__task {
  opacity: 1;
  transform: none;
  transition-delay: 80ms, 80ms, 0ms, 0ms;
}
.ui-sgdc__task:not(:disabled):hover {
  background: var(--ui-sgdc-wash);
}
.ui-sgdc__task[data-state="current"] {
  color: var(--ui-sgdc-ink);
}
.ui-sgdc__task[data-state="locked"] {
  color: var(--ui-sgdc-muted);
  cursor: default;
}
.ui-sgdc__task[data-state="done"] {
  color: var(--ui-sgdc-muted);
}
.ui-sgdc__mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border-radius: 50%;
  transition: box-shadow 160ms ease;
}
.ui-sgdc__task[data-state="current"] .ui-sgdc__mark {
  box-shadow: inset 0 0 0 1px var(--ui-sgdc-ring);
}
.ui-sgdc__task[data-state="current"]:hover .ui-sgdc__mark {
  box-shadow: inset 0 0 0 1px var(--ui-sgdc-accent);
}
.ui-sgdc__task[data-state="locked"] .ui-sgdc__mark {
  color: var(--ui-sgdc-faint);
}
.ui-sgdc__task[data-state="done"] .ui-sgdc__mark {
  color: var(--ui-sgdc-accent);
}
.ui-sgdc__mark svg {
  width: 16px;
  height: 16px;
}
.ui-sgdc__task[data-state="done"] .ui-sgdc__mark svg {
  animation: ui-sgdc-pop 420ms var(--ui-sgdc-ease);
}
.ui-sgdc__task-label {
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
  text-align: start;
  white-space: pre-line;
  overflow-wrap: anywhere;
  text-decoration-line: line-through;
  text-decoration-color: transparent;
  text-decoration-thickness: 1px;
  transition: text-decoration-color 260ms ease;
}
.ui-sgdc__task[data-state="done"] .ui-sgdc__task-label {
  text-decoration-color: currentColor;
}
@keyframes ui-sgdc-pop {
  from {
    transform: scale(0.5);
    opacity: 0;
  }
}
@container (max-width: 300px) {
  .ui-sgdc__head {
    padding-left: 12px;
  }
  .ui-sgdc__progress {
    padding-inline: 12px;
  }
  .ui-sgdc__group-head {
    padding-left: 10px;
  }
}
@media (pointer: coarse) {
  .ui-sgdc__icon-btn {
    width: 36px;
    height: 36px;
  }
  .ui-sgdc__edit {
    height: 36px;
  }
  .ui-sgdc__group-head {
    padding-block: 12px;
  }
  .ui-sgdc__task {
    padding-block: 9px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ui-sgdc__fill,
  .ui-sgdc__body,
  .ui-sgdc__panel,
  .ui-sgdc__task,
  .ui-sgdc__chevron,
  .ui-sgdc__group,
  .ui-sgdc__group-title::after {
    transition: none;
  }
  .ui-sgdc__mark svg {
    animation: none;
  }
}
:where(.dark, [data-theme="dark"]) .ui-sgdc {
  --ui-sgdc-card: var(--aui-surface, #1c1c1e);
  --ui-sgdc-strong: var(--aui-ink, #ffffff);
  --ui-sgdc-ink: var(--aui-ink, rgba(255, 255, 255, 0.9));
  --ui-sgdc-text: var(--aui-muted, rgba(255, 255, 255, 0.62));
  --ui-sgdc-muted: var(--aui-muted, rgba(255, 255, 255, 0.46));
  --ui-sgdc-faint: var(--aui-placeholder, rgba(255, 255, 255, 0.3));
  --ui-sgdc-icon: var(--aui-muted, rgba(255, 255, 255, 0.5));
  --ui-sgdc-line: var(--aui-border, rgba(255, 255, 255, 0.08));
  --ui-sgdc-fill: rgba(255, 255, 255, 0.08);
  --ui-sgdc-ring: var(--aui-border-strong, rgba(255, 255, 255, 0.26));
  --ui-sgdc-wash: var(--aui-subtle, rgba(255, 255, 255, 0.04));
  --ui-sgdc-open: rgba(255, 255, 255, 0.03);
  --ui-sgdc-accent: var(--aui-blue, #4fb0fe);
  --ui-sgdc-on-accent: #ffffff;
  --ui-sgdc-focus: var(--aui-focus, rgba(77, 141, 255, 0.8));
  --ui-sgdc-shadow: var(--aui-shadow-card, 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4));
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
      className={className ? `ui-sgdc ${className}` : "ui-sgdc"}
      aria-label={title}
    >
      <header className="ui-sgdc__head">
        <h3 className="ui-sgdc__title" title={title} dir="auto">
          {title}
        </h3>
        <div className="ui-sgdc__actions">
          {onEdit && (
            <button type="button" className="ui-sgdc__edit" onClick={onEdit}>
              Edit
            </button>
          )}
          <button
            type="button"
            className="ui-sgdc__icon-btn"
            aria-label={minimized ? `Expand ${lowerTitle}` : `Minimize ${lowerTitle}`}
            aria-expanded={!minimized}
            onClick={() => setMinimized((m) => !m)}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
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
              className="ui-sgdc__icon-btn"
              aria-label={`Close ${lowerTitle}`}
              onClick={onClose}
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <div className="ui-sgdc__progress">
        <span
          className="ui-sgdc__track"
          role="progressbar"
          aria-label={`${title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span
            className="ui-sgdc__fill"
            style={{ transform: `scaleX(${ratio})` }}
          />
        </span>
        <span className="ui-sgdc__count" aria-hidden="true">
          {doneCount}/{totalCount}
        </span>
      </div>

      <div
        className="ui-sgdc__body"
        data-hidden={minimized ? "" : undefined}
        inert={minimized || undefined}
      >
        <div className="ui-sgdc__groups">
          {groups.map((group, groupIndex) => {
            const isOpen = openId === group.id;
            const groupDone = isGroupComplete(group, doneIds);
            const panelId = `${uid}-${group.id}`;
            const firstUndoneIdx = group.tasks.findIndex((t) => !doneIds.has(t.id));

            return (
              <div
                key={group.id}
                className="ui-sgdc__group"
                data-open={isOpen ? "true" : undefined}
              >
                <button
                  type="button"
                  className="ui-sgdc__group-head"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => handleToggleGroup(group.id)}
                >
                  <span
                    className="ui-sgdc__group-title"
                    data-done={groupDone ? "true" : undefined}
                    dir="auto"
                  >
                    {group.title}
                  </span>
                  <svg
                    className="ui-sgdc__chevron"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
                  </svg>
                </button>

                <div
                  className="ui-sgdc__panel"
                  id={panelId}
                  inert={!isOpen || undefined}
                >
                  <ul className="ui-sgdc__tasks">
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
                            className="ui-sgdc__task"
                            data-state={state}
                            disabled={state === "locked"}
                            aria-pressed={state === "done"}
                            onClick={() => handleToggleTask(groupIndex, group, task.id, state)}
                          >
                            <span className="ui-sgdc__mark" aria-hidden="true">
                              {state === "locked" && (
                                <svg
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.1"
                                >
                                  <circle cx="8" cy="8" r="6.5" strokeDasharray="2 2" />
                                </svg>
                              )}
                              {state === "done" && (
                                <svg viewBox="0 0 16 16" fill="none">
                                  <circle cx="8" cy="8" r="7" fill="currentColor" />
                                  <path
                                    d="m5.2 8.2 1.9 1.9 3.7-3.9"
                                    fill="none"
                                    stroke="var(--ui-sgdc-on-accent)"
                                    strokeWidth="1.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>
                            <span className="ui-sgdc__task-label" dir="auto">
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
