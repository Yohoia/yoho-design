"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

/*
 * Agent Inbox (Clean) – background agent tasks in one calm board or list, with live ticking
 * clocks, spinning rings, expandable step timelines, in-place status updates with FLIP column
 * transitions, and Approve / Reject / Retry / Open actions, in a single self-contained file.
 * Clean style: three quiet surface lanes with centered uppercase headers, crisp hairline white
 * cards, inline status indicators, container-query responsive compaction, dark mode, and
 * reduced-motion support.
 * The styles are injected below, so no extra files are needed.
 */

export type AgentTaskStatus = "running" | "waiting" | "done" | "failed";

export type AgentInboxView = "board" | "list";

export type AgentTaskStep = {
  label: string;
  time?: string;
};

export type AgentTask = {
  id: string;
  title: string;
  description?: string;
  agent: string;
  status: AgentTaskStatus;
  startedAt?: number;
  elapsed?: number | string;
  tools?: number;
  sources?: number;
  steps?: AgentTaskStep[];
};

export type AgentInboxProps = {
  /** Tasks shown across Needs you, Running and Done; steps are oldest first */
  tasks: AgentTask[];
  /** Approve on a waiting task. Without it the task turns running inside the board */
  onApprove?: (task: AgentTask) => void;
  /** Reject on a waiting task. Without it the task turns failed */
  onReject?: (task: AgentTask) => void;
  /** Retry on a failed task. Without it the task runs again and its clock starts over */
  onRetry?: (task: AgentTask) => void;
  /** Shows an Open button on running and done tasks */
  onOpen?: (task: AgentTask) => void;
  /** Heading on the left of the bar, after "Agents /" */
  title?: string;
  /** Controlled layout */
  view?: AgentInboxView;
  /** Starting layout when uncontrolled */
  defaultView?: AgentInboxView;
  /** Called when Board or List is picked */
  onViewChange?: (view: AgentInboxView) => void;
  /** Extra class on the root */
  className?: string;
};

type LaneKey = "needs" | "running" | "done";

type LocalPatch = {
  status: AgentTaskStatus;
  startedAt?: number;
  elapsed?: number | string;
  addedSteps: AgentTaskStep[];
};

const LANES: { key: LaneKey; label: string; aria: string }[] = [
  { key: "needs", label: "NEEDS YOU", aria: "Needs you" },
  { key: "running", label: "RUNNING", aria: "Running" },
  { key: "done", label: "DONE", aria: "Done" },
];

function laneForStatus(status: AgentTaskStatus): LaneKey {
  if (status === "waiting" || status === "failed") return "needs";
  if (status === "running") return "running";
  return "done";
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM === 0 ? `${h}h` : `${h}h ${remM}m`;
}

function formatTaskTime(task: AgentTask, now: number): string {
  if (task.status === "done") {
    if (typeof task.elapsed === "number") return formatDuration(task.elapsed);
    if (typeof task.elapsed === "string" && task.elapsed) return task.elapsed;
    if (typeof task.startedAt === "number") return formatDuration((now - task.startedAt) / 1000);
    return "";
  }
  if (task.status === "running" || task.status === "waiting") {
    if (typeof task.startedAt === "number") return formatDuration((now - task.startedAt) / 1000);
    if (typeof task.elapsed === "number") return formatDuration(task.elapsed);
    if (typeof task.elapsed === "string" && task.elapsed) return task.elapsed;
  }
  return "";
}

export function AgentInbox({
  tasks,
  onApprove,
  onReject,
  onRetry,
  onOpen,
  title = "Agent inbox",
  view,
  defaultView = "board",
  onViewChange,
  className,
}: AgentInboxProps) {
  const uid = "ui-aic-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const [internalView, setInternalView] = useState<AgentInboxView>(defaultView);
  const currentView: AgentInboxView = view ?? internalView;

  const [openId, setOpenId] = useState<string | null>(null);
  const [localPatches, setLocalPatches] = useState<Record<string, LocalPatch>>({});
  const [now, setNow] = useState(() => Date.now());

  // Delayed lane map so a status change displays in place for ~750ms before FLIP-gliding
  const [pinnedLanes, setPinnedLanes] = useState<Record<string, LaneKey>>({});
  const prevStatusRef = useRef<Record<string, AgentTaskStatus>>({});
  const pinTimersRef = useRef<Record<string, number>>({});
  const cardElsRef = useRef<Record<string, HTMLElement | null>>({});
  const triggerElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevRectsRef = useRef<Record<string, DOMRect>>({});

  // Merge incoming tasks with any uncontrolled local mutations
  const resolvedTasks: AgentTask[] = tasks.map((t) => {
    const patch = localPatches[t.id];
    if (!patch) return t;
    return {
      ...t,
      status: patch.status,
      startedAt: patch.startedAt ?? t.startedAt,
      elapsed: patch.elapsed ?? t.elapsed,
      steps: [...(t.steps ?? []), ...patch.addedSteps],
    };
  });

  // Reset local patches whenever the parent supplies a fresh task object for that id
  const taskObjectsRef = useRef<Record<string, AgentTask>>({});
  useEffect(() => {
    const prevMap = taskObjectsRef.current;
    const changedIds: string[] = [];
    for (const t of tasks) {
      if (prevMap[t.id] && prevMap[t.id] !== t) {
        changedIds.push(t.id);
      }
      prevMap[t.id] = t;
    }
    if (changedIds.length > 0) {
      setLocalPatches((prev) => {
        let mutated = false;
        const next = { ...prev };
        for (const id of changedIds) {
          if (id in next) {
            delete next[id];
            mutated = true;
          }
        }
        return mutated ? next : prev;
      });
    }
  }, [tasks]);

  // Tick every second while any task has a live clock
  const hasTicking = resolvedTasks.some(
    (t) => (t.status === "running" || t.status === "waiting") && typeof t.startedAt === "number",
  );
  useEffect(() => {
    if (!hasTicking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasTicking]);

  // Detect lane-changing status updates: hold card in old lane for 750ms, then release with FLIP
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = prevStatusRef.current;

    for (const t of resolvedTasks) {
      const oldStatus = prev[t.id];
      if (oldStatus && oldStatus !== t.status) {
        const oldLane = laneForStatus(oldStatus);
        const newLane = laneForStatus(t.status);
        if (oldLane !== newLane && !reduced) {
          setPinnedLanes((p) => ({ ...p, [t.id]: oldLane }));
          if (pinTimersRef.current[t.id]) window.clearTimeout(pinTimersRef.current[t.id]);
          pinTimersRef.current[t.id] = window.setTimeout(() => {
            // Capture current card rects right before lane transition for FLIP
            const rects: Record<string, DOMRect> = {};
            for (const [id, el] of Object.entries(cardElsRef.current)) {
              if (el) rects[id] = el.getBoundingClientRect();
            }
            prevRectsRef.current = rects;
            setPinnedLanes((p) => {
              const next = { ...p };
              delete next[t.id];
              return next;
            });
            delete pinTimersRef.current[t.id];
          }, 750);
        }
      }
      prev[t.id] = t.status;
    }
  }, [resolvedTasks]);

  useEffect(() => {
    return () => {
      for (const timer of Object.values(pinTimersRef.current)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  // FLIP animation whenever cards change coordinates (column glide or view switch)
  const laneSignature = resolvedTasks
    .map((t) => `${t.id}:${pinnedLanes[t.id] ?? laneForStatus(t.status)}`)
    .join("|");

  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    if (Object.keys(prevRects).length === 0) return;
    prevRectsRef.current = {};

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    for (const [id, el] of Object.entries(cardElsRef.current)) {
      if (!el || !prevRects[id]) continue;
      const oldRect = prevRects[id];
      const newRect = el.getBoundingClientRect();
      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      el.style.transition = "none";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      el.style.zIndex = "10";
      void el.getBoundingClientRect();

      el.style.transition = "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "translate3d(0, 0, 0)";
      const cleanup = () => {
        el.style.transition = "";
        el.style.transform = "";
        el.style.zIndex = "";
      };
      el.addEventListener("transitionend", cleanup, { once: true });
      window.setTimeout(cleanup, 540);
    }
  }, [laneSignature, currentView]);

  function selectView(next: AgentInboxView) {
    if (next === currentView) return;
    if (view === undefined) setInternalView(next);
    onViewChange?.(next);
  }

  function handleApprove(task: AgentTask) {
    if (onApprove) {
      onApprove(task);
      return;
    }
    setLocalPatches((prev) => ({
      ...prev,
      [task.id]: {
        status: "running",
        startedAt: task.startedAt ?? Date.now(),
        addedSteps: [
          ...(prev[task.id]?.addedSteps ?? []),
          { label: "Approved by you – running", time: "now" },
        ],
      },
    }));
  }

  function handleReject(task: AgentTask) {
    if (onReject) {
      onReject(task);
      return;
    }
    setLocalPatches((prev) => ({
      ...prev,
      [task.id]: {
        status: "failed",
        addedSteps: [
          ...(prev[task.id]?.addedSteps ?? []),
          { label: "Rejected by you", time: "now" },
        ],
      },
    }));
  }

  function handleRetry(task: AgentTask) {
    if (onRetry) {
      onRetry(task);
      return;
    }
    setLocalPatches((prev) => ({
      ...prev,
      [task.id]: {
        status: "running",
        startedAt: Date.now(),
        addedSteps: [
          ...(prev[task.id]?.addedSteps ?? []),
          { label: "Retrying with a slower pace", time: "now" },
        ],
      },
    }));
  }

  function handleCardKeyDown(taskId: string, event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && openId === taskId) {
      event.preventDefault();
      setOpenId(null);
      window.requestAnimationFrame(() => triggerElsRef.current[taskId]?.focus());
    }
  }

  const byLane: Record<LaneKey, AgentTask[]> = { needs: [], running: [], done: [] };
  for (const t of resolvedTasks) {
    const lane = pinnedLanes[t.id] ?? laneForStatus(t.status);
    byLane[lane].push(t);
  }

  const needsCount = resolvedTasks.filter((t) => t.status === "waiting" || t.status === "failed").length;
  const runningCount = resolvedTasks.filter((t) => t.status === "running").length;
  const liveSummary = `${needsCount} ${needsCount === 1 ? "task needs" : "tasks need"} you, ${runningCount} running.`;

  return (
    <>
      <style href="ui-agent-inbox-clean" precedence="default">
        {css}
      </style>
      <div
        className={["ui-aic", className].filter(Boolean).join(" ")}
        data-view={currentView}
      >
        <span className="ui-aic__sr" aria-live="polite">
          {liveSummary}
        </span>

        <div className="ui-aic__bar">
          <div className="ui-aic__crumb">
            <span className="ui-aic__crumb-parent">Agents</span>
            <span className="ui-aic__crumb-sep" aria-hidden="true">/</span>
            <h2 className="ui-aic__title">{title}</h2>
          </div>

          <div className="ui-aic__views" role="radiogroup" aria-label="Layout">
            <button
              type="button"
              role="radio"
              aria-checked={currentView === "board"}
              className="ui-aic__view"
              data-active={currentView === "board" ? "true" : undefined}
              onClick={() => selectView("board")}
            >
              <BoardIcon />
              <span>Board</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={currentView === "list"}
              className="ui-aic__view"
              data-active={currentView === "list" ? "true" : undefined}
              onClick={() => selectView("list")}
            >
              <ListIcon />
              <span>List</span>
            </button>
          </div>
        </div>

        <div key={currentView} className="ui-aic__lanes" data-view={currentView}>
          {LANES.map((lane) => {
            const laneTasks = byLane[lane.key];
            return (
              <section key={lane.key} className="ui-aic__lane" aria-label={lane.aria}>
                <header className="ui-aic__lane-head">
                  <span className="ui-aic__lane-spark" aria-hidden="true">
                    <SparkIcon />
                  </span>
                  <span className="ui-aic__lane-label">{lane.label}</span>
                  <span className="ui-aic__count">{laneTasks.length}</span>
                </header>

                {laneTasks.length === 0 ? (
                  <div className="ui-aic__empty">Nothing here</div>
                ) : (
                  <div className="ui-aic__cards">
                    {laneTasks.map((task) => {
                      const isOpen = openId === task.id;
                      const panelId = `${uid}-panel-${task.id}`;
                      const timeText = formatTaskTime(task, now);
                      const visibleSteps = (task.steps ?? []).slice(-4);
                      const hasMeta = task.sources !== undefined || task.tools !== undefined;
                      const showActions =
                        task.status === "waiting" ||
                        task.status === "failed" ||
                        Boolean(onOpen && (task.status === "running" || task.status === "done"));

                      return (
                        <article
                          key={task.id}
                          ref={(el) => {
                            cardElsRef.current[task.id] = el;
                          }}
                          className="ui-aic__card"
                          data-open={isOpen ? "true" : undefined}
                          data-status={task.status}
                          onKeyDown={(e) => handleCardKeyDown(task.id, e)}
                        >
                          <button
                            ref={(el) => {
                              triggerElsRef.current[task.id] = el;
                            }}
                            type="button"
                            className="ui-aic__card-main"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => setOpenId(isOpen ? null : task.id)}
                          >
                            <div className="ui-aic__card-top">
                              <span className="ui-aic__spark" data-status={task.status} aria-hidden="true">
                                <SparkIcon />
                              </span>
                              <span className="ui-aic__card-title">{task.title}</span>
                            </div>

                            {task.description && (
                              <p className="ui-aic__desc">{task.description}</p>
                            )}

                            <div className="ui-aic__foot">
                              <span
                                className="ui-aic__state"
                                data-status={task.status}
                                data-bare={task.status === "failed" ? "" : undefined}
                              >
                                <StatusIcon status={task.status} />
                                {task.status === "waiting" && (
                                  <span className="ui-aic__state-text">
                                    <span className="ui-aic__state-word">Waiting for you · </span>
                                    <span className="ui-aic__clock">{timeText}</span>
                                  </span>
                                )}
                                {task.status === "failed" && (
                                  <span className="ui-aic__state-text">Failed</span>
                                )}
                                {task.status === "running" && (
                                  <span className="ui-aic__state-text">
                                    <span className="ui-aic__state-word">Running · </span>
                                    <span className="ui-aic__clock">{timeText}</span>
                                  </span>
                                )}
                                {task.status === "done" && (
                                  <span className="ui-aic__state-text">
                                    <span className="ui-aic__state-word">Done in </span>
                                    <span className="ui-aic__clock">{timeText}</span>
                                  </span>
                                )}
                              </span>

                              {hasMeta && (
                                <span className="ui-aic__meta" aria-label="Activity summary">
                                  {task.sources !== undefined && (
                                    <span className="ui-aic__meta-item" title={`${task.sources} sources read`}>
                                      <SearchMetaIcon />
                                      <span>{task.sources}</span>
                                    </span>
                                  )}
                                  {task.tools !== undefined && (
                                    <span className="ui-aic__meta-item" title={`${task.tools} tool calls`}>
                                      <WrenchMetaIcon />
                                      <span>{task.tools}</span>
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          </button>

                          <div
                            id={panelId}
                            className="ui-aic__fold"
                            data-open={isOpen ? "true" : undefined}
                            {...(!isOpen ? { inert: true } : {})}
                          >
                            <div className="ui-aic__fold-inner">
                              <div className="ui-aic__more">
                                <div className="ui-aic__agent">{task.agent}</div>

                                {visibleSteps.length > 0 && (
                                  <ol className="ui-aic__steps">
                                    {visibleSteps.map((step, i) => (
                                      <li
                                        key={`${step.label}-${i}`}
                                        className="ui-aic__step"
                                        data-last={i === visibleSteps.length - 1 ? "true" : undefined}
                                      >
                                        <span className="ui-aic__step-label">{step.label}</span>
                                        {step.time && <time className="ui-aic__step-time">{step.time}</time>}
                                      </li>
                                    ))}
                                  </ol>
                                )}

                                {showActions && (
                                  <div className="ui-aic__actions">
                                    {task.status === "waiting" && (
                                      <>
                                        <button
                                          type="button"
                                          className="ui-aic__btn"
                                          onClick={() => handleReject(task)}
                                        >
                                          Reject
                                        </button>
                                        <button
                                          type="button"
                                          className="ui-aic__btn ui-aic__btn--primary"
                                          onClick={() => handleApprove(task)}
                                        >
                                          Approve
                                        </button>
                                      </>
                                    )}
                                    {task.status === "failed" && (
                                      <button
                                        type="button"
                                        className="ui-aic__btn ui-aic__btn--primary"
                                        onClick={() => handleRetry(task)}
                                      >
                                        Retry
                                      </button>
                                    )}
                                    {(task.status === "running" || task.status === "done") && onOpen && (
                                      <button
                                        type="button"
                                        className="ui-aic__btn"
                                        onClick={() => onOpen(task)}
                                      >
                                        Open
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ---------- Inline SVG Icons ---------- */

function BoardIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1.8" y="2.2" width="3.2" height="9.6" rx="1" />
      <rect x="8.9" y="2.2" width="3.2" height="6.4" rx="1" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M2.2 3.6h9.6M2.2 7h9.6M2.2 10.4h9.6" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <path d="M7 1.2c.4 2.9 1.9 4.4 4.8 4.8-2.9.4-4.4 1.9-4.8 4.8C6.6 7.9 5.1 6.4 2.2 6 5.1 5.6 6.6 4.1 7 1.2Z" />
      <circle cx="11.6" cy="11.4" r="1.1" opacity="0.55" />
    </svg>
  );
}

function StatusIcon({ status }: { status: AgentTaskStatus }) {
  if (status === "waiting") {
    return (
      <svg className="ui-aic__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
        <path d="M6 1.6 11 10.2H1L6 1.6Z" />
      </svg>
    );
  }
  if (status === "failed") {
    return (
      <svg className="ui-aic__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <circle cx="6" cy="6" r="4.8" fill="currentColor" />
        <path className="ui-aic__failed-mark" d="M6 3.6v2.8M6 8.3v.1" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (status === "running") {
    return (
      <svg className="ui-aic__status-ico ui-aic__spin" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="6" cy="6" r="4.6" strokeOpacity="0.25" strokeWidth="1.6" />
        <path d="M6 1.4a4.6 4.6 0 0 1 4.6 4.6" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="ui-aic__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="6" r="3.4" />
    </svg>
  );
}

function SearchMetaIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="5.2" cy="5.2" r="3.3" />
      <path d="m7.7 7.7 2.6 2.6" />
    </svg>
  );
}

function WrenchMetaIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.6 1.6a2.6 2.6 0 0 0-2.4 3.5L1.7 8.6a1.1 1.1 0 0 0 1.6 1.6l3.5-3.5a2.6 2.6 0 0 0 3.5-2.4l-1.5 1.1-1.5-.4-.4-1.5 1.1-1.5c-.1 0-.3-.4-.4-.4Z" />
    </svg>
  );
}

/* ---------- Embedded Styles (Clean) ---------- */

const css = `
.ui-aic {
  --ui-aic-lane: #f4f4f5;
  --ui-aic-card: #ffffff;
  --ui-aic-line: #e9e9ec;
  --ui-aic-line-hover: #dcdce1;
  --ui-aic-ink: #1c1c1f;
  --ui-aic-text: #55555c;
  --ui-aic-muted: #8e8e96;
  --ui-aic-faint: #b4b4bb;
  --ui-aic-blue: #4fb0fe;
  --ui-aic-amber: #e8b000;
  --ui-aic-green: #1e8a4f;
  --ui-aic-red: #f04438;
  --ui-aic-primary: var(--aui-primary, #1c1c1f);
  --ui-aic-on-primary: var(--aui-on-primary, #ffffff);
  --ui-aic-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-aic-count-bg: color-mix(in srgb, #a651f0 6%, transparent);
  --ui-aic-card-shadow: 0 0 0 1px var(--ui-aic-line), 0 1px 2px color-mix(in srgb, #a651f0 4%, transparent);
  --ui-aic-card-shadow-hover: 0 0 0 1px var(--ui-aic-line-hover), 0 4px 14px -6px color-mix(in srgb, #a651f0 12%, transparent);
  --ui-aic-pill-shadow: 0 1px 2px color-mix(in srgb, #a651f0 8%, transparent), 0 0 0 1px color-mix(in srgb, #a651f0 4%, transparent);

  width: 100%;
  container-type: inline-size;
  font-family: var(--aui-font, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-aic-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-aic {
  --ui-aic-lane: #161618;
  --ui-aic-card: #1e1e21;
  --ui-aic-line: #2c2c31;
  --ui-aic-line-hover: #3a3a40;
  --ui-aic-ink: #ededed;
  --ui-aic-text: #b6b6bd;
  --ui-aic-muted: #85858d;
  --ui-aic-faint: #5c5c63;
  --ui-aic-amber: #e6c24d;
  --ui-aic-green: #5fc88a;
  --ui-aic-red: #ff6b5f;
  --ui-aic-primary: #ededed;
  --ui-aic-on-primary: #141416;
  --ui-aic-count-bg: rgba(255, 255, 255, 0.07);
  --ui-aic-card-shadow: 0 0 0 1px var(--ui-aic-line), 0 1px 2px rgba(0, 0, 0, 0.35);
  --ui-aic-card-shadow-hover: 0 0 0 1px var(--ui-aic-line-hover), 0 6px 18px -8px rgba(0, 0, 0, 0.6);
  --ui-aic-pill-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.ui-aic *,
.ui-aic *::before,
.ui-aic *::after {
  box-sizing: border-box;
}
.ui-aic button {
  font: inherit;
}

.ui-aic__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Top Bar */
.ui-aic__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 32px;
  margin-bottom: 12px;
  padding: 0 2px;
}
.ui-aic__crumb {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 14px;
  line-height: 20px;
}
.ui-aic__crumb-parent {
  color: var(--ui-aic-muted);
  font-weight: 400;
}
.ui-aic__crumb-sep {
  color: var(--ui-aic-faint);
}
.ui-aic__title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-aic-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-aic__views {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--ui-aic-lane);
}
.ui-aic__view {
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ui-aic-muted);
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.ui-aic__view:hover {
  color: var(--ui-aic-ink);
}
.ui-aic__view[data-active="true"] {
  background: var(--ui-aic-card);
  color: var(--ui-aic-ink);
  box-shadow: var(--ui-aic-pill-shadow);
}

/* Lanes */
.ui-aic__lanes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  align-items: start;
  animation: ui-aic-in 320ms ease both;
}
.ui-aic__lanes[data-view="list"] {
  grid-template-columns: minmax(0, 1fr);
}
@keyframes ui-aic-in {
  from { opacity: 0.4; }
  to { opacity: 1; }
}

.ui-aic__lane {
  min-width: 0;
  padding: 4px;
  border-radius: 14px;
  background: var(--ui-aic-lane);
  display: flex;
  flex-direction: column;
}
.ui-aic__lane-head {
  display: grid;
  grid-template-columns: 20px 1fr minmax(20px, auto);
  align-items: center;
  height: 34px;
  padding: 0 8px 0 10px;
}
.ui-aic__lane-spark {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  color: var(--ui-aic-blue);
  opacity: 0.7;
}
.ui-aic__lane-label {
  text-align: center;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--ui-aic-muted);
}
.ui-aic__count {
  min-width: 20px;
  height: 18px;
  padding: 0 5px;
  border-radius: 6px;
  background: var(--ui-aic-count-bg);
  color: var(--ui-aic-text);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ui-aic__empty {
  padding: 18px 0 20px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ui-aic-faint);
}

/* Cards */
.ui-aic__cards {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ui-aic__card {
  position: relative;
  border-radius: 10px;
  background: var(--ui-aic-card);
  box-shadow: var(--ui-aic-card-shadow);
  transition: box-shadow 160ms ease;
  will-change: transform;
}
.ui-aic__card:hover,
.ui-aic__card[data-open="true"] {
  box-shadow: var(--ui-aic-card-shadow-hover);
}
.ui-aic__card-main {
  width: 100%;
  border: 0;
  border-radius: 10px;
  padding: 12px 14px 12px 12px;
  background: transparent;
  color: inherit;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  container: aic-card / inline-size;
}
.ui-aic__card-top {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ui-aic__spark {
  flex: none;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-aic-blue);
}
.ui-aic__spark[data-status="waiting"] { color: var(--ui-aic-amber); }
.ui-aic__spark[data-status="failed"] { color: var(--ui-aic-red); }
.ui-aic__spark[data-status="running"] { color: var(--ui-aic-blue); }
.ui-aic__spark[data-status="done"] { color: var(--ui-aic-green); }

.ui-aic__card-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-aic-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-aic__card[data-open="true"] .ui-aic__card-title {
  white-space: normal;
}

.ui-aic__desc {
  margin: 0;
  padding-left: 26px;
  font-size: 13px;
  line-height: 19px;
  color: var(--ui-aic-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ui-aic__card[data-open="true"] .ui-aic__desc {
  display: block;
  -webkit-line-clamp: unset;
}

/* Footer (status + meta) */
.ui-aic__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  padding-left: 26px;
  min-width: 0;
}
.ui-aic__state {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-aic-text);
}
.ui-aic__state[data-status="waiting"] .ui-aic__status-ico { color: var(--ui-aic-amber); }
.ui-aic__state[data-status="failed"] .ui-aic__status-ico { color: var(--ui-aic-red); }
.ui-aic__state[data-status="running"] .ui-aic__status-ico { color: var(--ui-aic-blue); }
.ui-aic__state[data-status="done"] .ui-aic__status-ico { color: var(--ui-aic-green); }

.ui-aic__status-ico {
  flex: none;
  display: block;
}
.ui-aic__failed-mark {
  stroke: var(--ui-aic-card);
}
.ui-aic__spin {
  animation: ui-aic-spin 900ms linear infinite;
}
@keyframes ui-aic-spin {
  to { transform: rotate(360deg); }
}

.ui-aic__state-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-aic__clock {
  font-variant-numeric: tabular-nums;
}

.ui-aic__meta {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  color: var(--ui-aic-muted);
  font-variant-numeric: tabular-nums;
}
.ui-aic__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 9px;
}
.ui-aic__meta-item:first-child {
  padding-left: 0;
}
.ui-aic__meta-item:last-child {
  padding-right: 0;
}
.ui-aic__meta-item + .ui-aic__meta-item {
  border-left: 1px solid var(--ui-aic-line);
}

/* Container query for narrow cards (e.g. 226px Board cards) */
@container aic-card (max-width: 300px) {
  .ui-aic__desc,
  .ui-aic__foot {
    padding-left: 0;
  }
  .ui-aic__foot {
    flex-wrap: wrap;
    row-gap: 4px;
  }
  .ui-aic__state[data-status="waiting"] {
    flex: 1 0 100%;
  }
  .ui-aic__state[data-status="running"] .ui-aic__state-word,
  .ui-aic__state[data-status="done"] .ui-aic__state-word {
    display: none;
  }
}

/* Expanded Fold & Timeline */
.ui-aic__fold {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 460ms cubic-bezier(0.32, 0.72, 0.24, 1), opacity 320ms ease 100ms;
}
.ui-aic__fold[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}
.ui-aic__fold-inner {
  min-height: 0;
  overflow: hidden;
}
.ui-aic__more {
  margin: 0 14px 0 12px;
  padding: 10px 0 12px;
  border-top: 1px solid var(--ui-aic-line);
}
.ui-aic__agent {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-aic-muted);
  margin-bottom: 8px;
}

.ui-aic__steps {
  position: relative;
  margin: 0;
  padding: 0 0 0 12px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ui-aic__steps::before {
  content: "";
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 1.5px;
  width: 1px;
  background: var(--ui-aic-line);
}
.ui-aic__step {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-aic-text);
}
.ui-aic__step::before {
  content: "";
  position: absolute;
  top: 7px;
  left: -12px;
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--ui-aic-faint);
}
.ui-aic__step[data-last="true"] {
  color: var(--ui-aic-ink);
}
.ui-aic__step[data-last="true"]::before {
  background: var(--ui-aic-ink);
}
.ui-aic__step-label {
  flex: 1;
  min-width: 0;
}
.ui-aic__step-time {
  flex: none;
  max-width: 45%;
  font-size: 12px;
  color: var(--ui-aic-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-aic__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 10px;
}
.ui-aic__btn {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: var(--ui-aic-card);
  color: var(--ui-aic-ink);
  box-shadow: inset 0 0 0 1px var(--ui-aic-line);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease, box-shadow 140ms ease;
}
.ui-aic__btn:hover {
  background: var(--ui-aic-lane);
}
.ui-aic__btn--primary {
  background: var(--ui-aic-primary);
  color: var(--ui-aic-on-primary);
  box-shadow: none;
}
.ui-aic__btn--primary:hover {
  background: var(--ui-aic-primary);
  opacity: 0.88;
}

/* Focus rings */
.ui-aic__view:focus-visible,
.ui-aic__card-main:focus-visible,
.ui-aic__btn:focus-visible {
  outline: 2px solid var(--ui-aic-focus);
  outline-offset: 2px;
}

/* Narrow container: force list layout & hide Board/List switch below 620px */
@container (max-width: 620px) {
  .ui-aic__views {
    display: none;
  }
  .ui-aic__lanes {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Touch hit targets */
@media (pointer: coarse) {
  .ui-aic__view {
    height: 32px;
  }
  .ui-aic__btn {
    height: 36px;
    padding: 0 14px;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .ui-aic__lanes,
  .ui-aic__spin {
    animation: none;
  }
  .ui-aic__fold,
  .ui-aic__card,
  .ui-aic__view,
  .ui-aic__btn {
    transition-duration: 1ms !important;
  }
}
`;
