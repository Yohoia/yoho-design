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
 * Agent Inbox (Classic) – background agent tasks inside a tactile gray outer tray, with colored
 * lane sparks, tinted status pills, live ticking clocks, spinning rings, expandable step timelines,
 * in-place status updates with FLIP column transitions, and Approve / Reject / Retry / Open actions,
 * in a single self-contained file.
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
  { key: "needs", label: "Needs you", aria: "Needs you" },
  { key: "running", label: "Running", aria: "Running" },
  { key: "done", label: "Done", aria: "Done" },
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
  const uid = "ui-ai-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const [internalView, setInternalView] = useState<AgentInboxView>(defaultView);
  const currentView: AgentInboxView = view ?? internalView;

  const [openId, setOpenId] = useState<string | null>(null);
  const [localPatches, setLocalPatches] = useState<Record<string, LocalPatch>>({});
  const [now, setNow] = useState(() => Date.now());

  const [pinnedLanes, setPinnedLanes] = useState<Record<string, LaneKey>>({});
  const prevStatusRef = useRef<Record<string, AgentTaskStatus>>({});
  const pinTimersRef = useRef<Record<string, number>>({});
  const cardElsRef = useRef<Record<string, HTMLElement | null>>({});
  const triggerElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevRectsRef = useRef<Record<string, DOMRect>>({});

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

  const hasTicking = resolvedTasks.some(
    (t) => (t.status === "running" || t.status === "waiting") && typeof t.startedAt === "number",
  );
  useEffect(() => {
    if (!hasTicking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasTicking]);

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
      <style href="ui-agent-inbox" precedence="default">
        {css}
      </style>
      <div
        className={["ui-ai", className].filter(Boolean).join(" ")}
        data-view={currentView}
      >
        <span className="ui-ai__sr" aria-live="polite">
          {liveSummary}
        </span>

        <div className="ui-ai__bar">
          <div className="ui-ai__crumb">
            <span className="ui-ai__crumb-parent">Agents</span>
            <span className="ui-ai__crumb-sep" aria-hidden="true">/</span>
            <h2 className="ui-ai__title">{title}</h2>
          </div>

          <div className="ui-ai__views" role="radiogroup" aria-label="Layout">
            <button
              type="button"
              role="radio"
              aria-checked={currentView === "board"}
              className="ui-ai__view"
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
              className="ui-ai__view"
              data-active={currentView === "list" ? "true" : undefined}
              onClick={() => selectView("list")}
            >
              <ListIcon />
              <span>List</span>
            </button>
          </div>
        </div>

        <div key={currentView} className="ui-ai__lanes" data-view={currentView}>
          {LANES.map((lane) => {
            const laneTasks = byLane[lane.key];
            return (
              <section key={lane.key} className="ui-ai__lane" aria-label={lane.aria}>
                <header className="ui-ai__lane-head">
                  <span className="ui-ai__lane-spark" data-lane={lane.key} aria-hidden="true">
                    <SparkIcon />
                  </span>
                  <span className="ui-ai__lane-label">{lane.label}</span>
                  <span className="ui-ai__count">{laneTasks.length}</span>
                </header>

                {laneTasks.length === 0 ? (
                  <div className="ui-ai__empty">Nothing here</div>
                ) : (
                  <div className="ui-ai__cards">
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
                          className="ui-ai__card"
                          data-open={isOpen ? "true" : undefined}
                          data-status={task.status}
                          onKeyDown={(e) => handleCardKeyDown(task.id, e)}
                        >
                          <button
                            ref={(el) => {
                              triggerElsRef.current[task.id] = el;
                            }}
                            type="button"
                            className="ui-ai__card-main"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => setOpenId(isOpen ? null : task.id)}
                          >
                            <div className="ui-ai__card-top">
                              <span className="ui-ai__spark" data-status={task.status} aria-hidden="true">
                                <SparkIcon />
                              </span>
                              <span className="ui-ai__card-title">{task.title}</span>
                            </div>

                            {task.description && (
                              <p className="ui-ai__desc">{task.description}</p>
                            )}

                            <div className="ui-ai__foot">
                              <span
                                className="ui-ai__state"
                                data-status={task.status}
                                data-bare={task.status === "failed" ? "" : undefined}
                              >
                                <StatusIcon status={task.status} />
                                {task.status === "waiting" && (
                                  <span className="ui-ai__state-text">
                                    <span className="ui-ai__state-word">Waiting for you · </span>
                                    <span className="ui-ai__clock">{timeText}</span>
                                  </span>
                                )}
                                {task.status === "failed" && (
                                  <span className="ui-ai__state-text">Failed</span>
                                )}
                                {task.status === "running" && (
                                  <span className="ui-ai__state-text">
                                    <span className="ui-ai__state-word">Running · </span>
                                    <span className="ui-ai__clock">{timeText}</span>
                                  </span>
                                )}
                                {task.status === "done" && (
                                  <span className="ui-ai__state-text">
                                    <span className="ui-ai__state-word">Done in </span>
                                    <span className="ui-ai__clock">{timeText}</span>
                                  </span>
                                )}
                              </span>

                              {hasMeta && (
                                <span className="ui-ai__meta" aria-label="Activity summary">
                                  {task.sources !== undefined && (
                                    <span className="ui-ai__meta-item" title={`${task.sources} sources read`}>
                                      <SearchMetaIcon />
                                      <span>{task.sources}</span>
                                    </span>
                                  )}
                                  {task.tools !== undefined && (
                                    <span className="ui-ai__meta-item" title={`${task.tools} tool calls`}>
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
                            className="ui-ai__fold"
                            data-open={isOpen ? "true" : undefined}
                            {...(!isOpen ? { inert: true } : {})}
                          >
                            <div className="ui-ai__fold-inner">
                              <div className="ui-ai__more">
                                <div className="ui-ai__agent">{task.agent}</div>

                                {visibleSteps.length > 0 && (
                                  <ol className="ui-ai__steps">
                                    {visibleSteps.map((step, i) => (
                                      <li
                                        key={`${step.label}-${i}`}
                                        className="ui-ai__step"
                                        data-last={i === visibleSteps.length - 1 ? "true" : undefined}
                                      >
                                        <span className="ui-ai__step-label">{step.label}</span>
                                        {step.time && <time className="ui-ai__step-time">{step.time}</time>}
                                      </li>
                                    ))}
                                  </ol>
                                )}

                                {showActions && (
                                  <div className="ui-ai__actions">
                                    {task.status === "waiting" && (
                                      <>
                                        <button
                                          type="button"
                                          className="ui-ai__btn"
                                          onClick={() => handleReject(task)}
                                        >
                                          Reject
                                        </button>
                                        <button
                                          type="button"
                                          className="ui-ai__btn ui-ai__btn--primary"
                                          onClick={() => handleApprove(task)}
                                        >
                                          Approve
                                        </button>
                                      </>
                                    )}
                                    {task.status === "failed" && (
                                      <button
                                        type="button"
                                        className="ui-ai__btn ui-ai__btn--primary"
                                        onClick={() => handleRetry(task)}
                                      >
                                        Retry
                                      </button>
                                    )}
                                    {(task.status === "running" || task.status === "done") && onOpen && (
                                      <button
                                        type="button"
                                        className="ui-ai__btn"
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
      <svg className="ui-ai__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
        <path d="M6 1.6 11 10.2H1L6 1.6Z" />
      </svg>
    );
  }
  if (status === "failed") {
    return (
      <svg className="ui-ai__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <circle cx="6" cy="6" r="4.8" fill="currentColor" />
        <path className="ui-ai__failed-mark" d="M6 3.6v2.8M6 8.3v.1" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (status === "running") {
    return (
      <svg className="ui-ai__status-ico ui-ai__spin" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="6" cy="6" r="4.6" strokeOpacity="0.25" strokeWidth="1.6" />
        <path d="M6 1.4a4.6 4.6 0 0 1 4.6 4.6" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="ui-ai__status-ico" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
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

/* ---------- Embedded Styles (Classic — tactile outer tray + tinted status pills) ---------- */

const css = `
.ui-ai {
  --ui-ai-tray: #f0f0f0;
  --ui-ai-track: #e6e6e6;
  --ui-ai-card: #ffffff;
  --ui-ai-line: #ececec;
  --ui-ai-line-hover: #dcdce0;
  --ui-ai-ink: #171717;
  --ui-ai-text: #55555c;
  --ui-ai-muted: #8a8a92;
  --ui-ai-faint: #a8a8b0;
  --ui-ai-blue: #4fb0fe;
  --ui-ai-amber: #e8b000;
  --ui-ai-green: #1e8a4f;
  --ui-ai-red: #f04438;

  --ui-ai-run-bg: #eaf1ff;
  --ui-ai-run-fg: #2456d6;
  --ui-ai-wait-bg: #fff1e0;
  --ui-ai-wait-fg: #b25e00;
  --ui-ai-done-bg: #e6f6ed;
  --ui-ai-done-fg: #1e8a4f;
  --ui-ai-fail-bg: #fdecea;
  --ui-ai-fail-fg: #c4320a;

  --ui-ai-primary: var(--aui-primary, #171717);
  --ui-ai-on-primary: var(--aui-on-primary, #ffffff);
  --ui-ai-focus: var(--aui-focus, #1d93d2);
  --ui-ai-card-shadow: 0 0 0 1px var(--ui-ai-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  --ui-ai-card-shadow-hover: 0 0 0 1px var(--ui-ai-line-hover), 0 4px 12px -4px rgba(0, 0, 0, 0.09);
  --ui-ai-pill-shadow: 0 1px 2px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.04);

  width: 100%;
  padding: 4px;
  border-radius: 20px;
  background: var(--ui-ai-tray);
  container-type: inline-size;
  font-family: var(--aui-font, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-ai-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-ai {
  --ui-ai-tray: #111113;
  --ui-ai-track: #1f1f22;
  --ui-ai-card: #1d1d20;
  --ui-ai-line: #2c2c31;
  --ui-ai-line-hover: #3c3c42;
  --ui-ai-ink: #ededed;
  --ui-ai-text: #b6b6bd;
  --ui-ai-muted: #85858d;
  --ui-ai-faint: #5c5c63;
  --ui-ai-amber: #e6c24d;
  --ui-ai-green: #5fc88a;
  --ui-ai-red: #ff6b5f;

  --ui-ai-run-bg: #16243f;
  --ui-ai-run-fg: #8ab4ff;
  --ui-ai-wait-bg: #3a2610;
  --ui-ai-wait-fg: #ffb35c;
  --ui-ai-done-bg: #123020;
  --ui-ai-done-fg: #5fc88a;
  --ui-ai-fail-bg: #3b1c14;
  --ui-ai-fail-fg: #ff8a7a;

  --ui-ai-primary: #ededed;
  --ui-ai-on-primary: #141416;
  --ui-ai-card-shadow: 0 0 0 1px var(--ui-ai-line), 0 1px 2px rgba(0, 0, 0, 0.4);
  --ui-ai-card-shadow-hover: 0 0 0 1px var(--ui-ai-line-hover), 0 6px 16px -6px rgba(0, 0, 0, 0.65);
  --ui-ai-pill-shadow: 0 1px 2px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.ui-ai *,
.ui-ai *::before,
.ui-ai *::after {
  box-sizing: border-box;
}
.ui-ai button {
  font: inherit;
}

.ui-ai__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Top Bar */
.ui-ai__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 8px 10px 14px;
}
.ui-ai__crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 14px;
  line-height: 20px;
}
.ui-ai__crumb-parent {
  color: var(--ui-ai-muted);
  font-weight: 500;
}
.ui-ai__crumb-sep {
  color: var(--ui-ai-faint);
}
.ui-ai__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--ui-ai-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-ai__views {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 12px;
  background: var(--ui-ai-track);
}
.ui-ai__view {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ui-ai-muted);
  font-size: 13px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.ui-ai__view:hover {
  color: var(--ui-ai-ink);
}
.ui-ai__view[data-active="true"] {
  background: var(--ui-ai-card);
  color: var(--ui-ai-ink);
  box-shadow: var(--ui-ai-pill-shadow);
}

/* Lanes */
.ui-ai__lanes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  align-items: start;
  animation: ui-ai-in 320ms ease both;
}
.ui-ai__lanes[data-view="list"] {
  grid-template-columns: minmax(0, 1fr);
}
@keyframes ui-ai-in {
  from { opacity: 0.4; }
  to { opacity: 1; }
}

.ui-ai__lane {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.ui-ai__lane-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
}
.ui-ai__lane-spark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ui-ai__lane-spark[data-lane="needs"] { color: var(--ui-ai-amber); }
.ui-ai__lane-spark[data-lane="running"] { color: var(--ui-ai-blue); }
.ui-ai__lane-spark[data-lane="done"] { color: var(--ui-ai-green); }

.ui-ai__lane-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--ui-ai-ink);
}
.ui-ai__count {
  margin-left: auto;
  min-width: 22px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--ui-ai-card);
  box-shadow: 0 0 0 1px var(--ui-ai-line);
  color: var(--ui-ai-text);
  font-size: 11.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ui-ai__empty {
  padding: 22px 12px;
  border-radius: 16px;
  box-shadow: inset 0 0 0 1px var(--ui-ai-track);
  text-align: center;
  font-size: 13px;
  color: var(--ui-ai-faint);
}

/* Cards */
.ui-ai__cards {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ui-ai__card {
  position: relative;
  border-radius: 16px;
  background: var(--ui-ai-card);
  box-shadow: var(--ui-ai-card-shadow);
  transition: box-shadow 160ms ease;
  will-change: transform;
}
.ui-ai__card:hover,
.ui-ai__card[data-open="true"] {
  box-shadow: var(--ui-ai-card-shadow-hover);
}
.ui-ai__card-main {
  width: 100%;
  border: 0;
  border-radius: 16px;
  padding: 14px 14px 12px;
  background: transparent;
  color: inherit;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  container: ai-card / inline-size;
}
.ui-ai__card-top {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ui-ai__spark {
  flex: none;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-ai-blue);
}
.ui-ai__spark[data-status="waiting"] { color: var(--ui-ai-amber); }
.ui-ai__spark[data-status="failed"] { color: var(--ui-ai-red); }
.ui-ai__spark[data-status="running"] { color: var(--ui-ai-blue); }
.ui-ai__spark[data-status="done"] { color: var(--ui-ai-green); }

.ui-ai__card-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--ui-ai-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-ai__card[data-open="true"] .ui-ai__card-title {
  white-space: normal;
}

.ui-ai__desc {
  margin: 0;
  padding-left: 26px;
  font-size: 13px;
  line-height: 19px;
  color: var(--ui-ai-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ui-ai__card[data-open="true"] .ui-ai__desc {
  display: block;
  -webkit-line-clamp: unset;
}

/* Footer (tinted status pills + meta) */
.ui-ai__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  padding-left: 26px;
  min-width: 0;
}
.ui-ai__state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px 0 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  min-width: 0;
}
.ui-ai__state[data-status="running"] {
  background: var(--ui-ai-run-bg);
  color: var(--ui-ai-run-fg);
}
.ui-ai__state[data-status="waiting"] {
  background: var(--ui-ai-wait-bg);
  color: var(--ui-ai-wait-fg);
}
.ui-ai__state[data-status="done"] {
  background: var(--ui-ai-done-bg);
  color: var(--ui-ai-done-fg);
}
.ui-ai__state[data-status="failed"] {
  background: var(--ui-ai-fail-bg);
  color: var(--ui-ai-fail-fg);
}

.ui-ai__status-ico {
  flex: none;
  display: block;
}
.ui-ai__failed-mark {
  stroke: var(--ui-ai-fail-bg);
}
.ui-ai__spin {
  animation: ui-ai-spin 900ms linear infinite;
}
@keyframes ui-ai-spin {
  to { transform: rotate(360deg); }
}

.ui-ai__state-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-ai__clock {
  font-variant-numeric: tabular-nums;
}

.ui-ai__meta {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  color: var(--ui-ai-muted);
  font-variant-numeric: tabular-nums;
}
.ui-ai__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
}
.ui-ai__meta-item:first-child {
  padding-left: 0;
}
.ui-ai__meta-item:last-child {
  padding-right: 0;
}
.ui-ai__meta-item + .ui-ai__meta-item {
  border-left: 1px solid var(--ui-ai-line);
}

/* Container query for narrow cards (234px Board cards) */
@container ai-card (max-width: 300px) {
  .ui-ai__desc,
  .ui-ai__foot {
    padding-left: 0;
  }
  .ui-ai__state:not([data-status="failed"]):not([data-bare]) .ui-ai__state-word {
    display: none;
  }
}

/* Expanded Fold & Timeline */
.ui-ai__fold {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows 460ms cubic-bezier(0.32, 0.72, 0.24, 1), opacity 320ms ease 100ms;
}
.ui-ai__fold[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
}
.ui-ai__fold-inner {
  min-height: 0;
  overflow: hidden;
}
.ui-ai__more {
  margin: 0 14px;
  padding: 10px 0 14px;
  border-top: 1px solid var(--ui-ai-line);
}
.ui-ai__agent {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ai-muted);
  margin-bottom: 8px;
}

.ui-ai__steps {
  position: relative;
  margin: 0;
  padding: 0 0 0 14px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ui-ai__steps::before {
  content: "";
  position: absolute;
  top: 9px;
  bottom: 9px;
  left: 2.5px;
  width: 1px;
  background: var(--ui-ai-line);
}
.ui-ai__step {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  line-height: 18px;
  color: var(--ui-ai-text);
}
.ui-ai__step::before {
  content: "";
  position: absolute;
  top: 6px;
  left: -14px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ui-ai-faint);
}
.ui-ai__step[data-last="true"] {
  color: var(--ui-ai-ink);
}
.ui-ai__step[data-last="true"]::before {
  background: var(--ui-ai-ink);
}
.ui-ai__step-label {
  flex: 1;
  min-width: 0;
}
.ui-ai__step-time {
  flex: none;
  max-width: 45%;
  font-size: 12px;
  color: var(--ui-ai-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ui-ai__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 12px;
}
.ui-ai__btn {
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--ui-ai-card);
  color: var(--ui-ai-ink);
  box-shadow: inset 0 0 0 1px var(--ui-ai-line);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, opacity 140ms ease;
}
.ui-ai__btn:hover {
  background: var(--ui-ai-tray);
}
.ui-ai__btn--primary {
  background: var(--ui-ai-primary);
  color: var(--ui-ai-on-primary);
  box-shadow: none;
}
.ui-ai__btn--primary:hover {
  background: var(--ui-ai-primary);
  opacity: 0.88;
}

.ui-ai__view:focus-visible,
.ui-ai__card-main:focus-visible,
.ui-ai__btn:focus-visible {
  outline: 2px solid var(--ui-ai-focus);
  outline-offset: 2px;
}

@container (max-width: 612px) {
  .ui-ai__views {
    display: none;
  }
  .ui-ai__lanes {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (pointer: coarse) {
  .ui-ai__view {
    height: 34px;
  }
  .ui-ai__btn {
    height: 40px;
    padding: 0 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ai__lanes,
  .ui-ai__spin {
    animation: none;
  }
  .ui-ai__fold,
  .ui-ai__card,
  .ui-ai__view,
  .ui-ai__btn {
    transition-duration: 1ms !important;
  }
}
`;
