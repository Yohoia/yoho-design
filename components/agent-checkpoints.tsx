"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/*
 * Agent Checkpoints (Classic) – an agent's run as a line of checkpoints inside a tactile outer
 * gray tray + elevated white list card, in a single self-contained file.
 * Classic style: blue branch mark in the tray header, 32px rows, pill Attempt / Failed / Rewind
 * badges, animated SVG branch rail & glint dot, keyboard roving focus, dark mode, and reduced-motion.
 * The styles are injected below, so no extra files are needed.
 */

export type CheckpointStatus = "running" | "done" | "failed" | "stopped";

export type Checkpoint = {
  id: string;
  title: string;
  icon?: ReactNode;
  parent?: string;
  status?: CheckpointStatus;
  at?: number;
  files?: number;
  cost?: number;
};

export type AgentCheckpointsProps = {
  /** Checkpoints in the order they were taken – pass them again whenever one is added or changes; icon is a small mark before the title */
  checkpoints: Checkpoint[];
  /** Id of the checkpoint the agent stands on – the way to it is blue, everything off it fades back */
  head?: string;
  /** Rewind was pressed – add a new checkpoint with this one as its parent, and move head to it */
  onRewind?: (checkpoint: Checkpoint) => void;
  /** What the run is for, next to the title */
  task?: string;
  /** Formats at (milliseconds), e.g. 0:42 / 1:05 */
  formatTime?: (ms: number) => string;
  /** Formats the total cost in the bar on top, e.g. "$0.42" */
  formatCost?: (amount: number) => string;
  /** Heading of the bar */
  title?: string;
  /** Extra class on the root */
  className?: string;
};

type LayoutRow = {
  checkpoint: Checkpoint;
  index: number;
  lane: number;
  attempt: number;
  isAttemptStart: boolean;
  parentIndex: number | null;
  parentLane: number | null;
  isLive: boolean;
  isHead: boolean;
  status: CheckpointStatus;
};

const ROW_HEIGHT = 32;
const MAX_VISIBLE_ROWS = 14;

function defaultFormatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function defaultFormatCost(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function AgentCheckpoints({
  checkpoints,
  head,
  onRewind,
  task,
  formatTime = defaultFormatTime,
  formatCost = defaultFormatCost,
  title = "Checkpoints",
  className,
}: AgentCheckpointsProps) {
  const uid = "ui-ack-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);

  const layout = useMemo(() => {
    const byId = new Map<string, { index: number; parentId: string | null }>();
    const laneOf = new Map<string, number>();
    const attemptOf = new Map<string, number>();
    const childCount = new Map<string, number>();
    const isAttemptStart = new Set<string>();

    let maxLane = 0;
    let attemptCount = 1;

    checkpoints.forEach((cp, index) => {
      const explicitParent = cp.parent;
      const parentId =
        explicitParent !== undefined
          ? explicitParent || null
          : index > 0
            ? checkpoints[index - 1].id
            : null;
      byId.set(cp.id, { index, parentId });

      if (!parentId || !laneOf.has(parentId)) {
        laneOf.set(cp.id, 0);
        attemptOf.set(cp.id, 1);
      } else {
        const seen = childCount.get(parentId) ?? 0;
        childCount.set(parentId, seen + 1);
        if (seen === 0) {
          laneOf.set(cp.id, laneOf.get(parentId)!);
          attemptOf.set(cp.id, attemptOf.get(parentId)!);
        } else {
          maxLane += 1;
          attemptCount += 1;
          laneOf.set(cp.id, maxLane);
          attemptOf.set(cp.id, attemptCount);
          isAttemptStart.add(cp.id);
        }
      }
    });

    const headId =
      head && byId.has(head)
        ? head
        : checkpoints.length > 0
          ? checkpoints[checkpoints.length - 1].id
          : null;

    const liveIds = new Set<string>();
    let cursor = headId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      liveIds.add(cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }

    const rows: LayoutRow[] = checkpoints.map((cp, index) => {
      const parentId = byId.get(cp.id)?.parentId ?? null;
      const parentMeta = parentId ? byId.get(parentId) : undefined;
      return {
        checkpoint: cp,
        index,
        lane: laneOf.get(cp.id) ?? 0,
        attempt: attemptOf.get(cp.id) ?? 1,
        isAttemptStart: isAttemptStart.has(cp.id),
        parentIndex: parentMeta ? parentMeta.index : null,
        parentLane: parentId && laneOf.has(parentId) ? laneOf.get(parentId)! : null,
        isLive: liveIds.has(cp.id),
        isHead: cp.id === headId,
        status: cp.status ?? "done",
      };
    });

    let hasCost = false;
    let totalCost = 0;
    for (const cp of checkpoints) {
      if (typeof cp.cost === "number") {
        hasCost = true;
        totalCost += cp.cost;
      }
    }

    return {
      rows,
      headId,
      laneCount: maxLane + 1,
      attemptCount,
      hasCost,
      totalCost,
    };
  }, [checkpoints, head]);

  const headIndex = layout.rows.findIndex((r) => r.isHead);
  const [focusIdx, setFocusIdx] = useState(() => (headIndex >= 0 ? headIndex : 0));

  useEffect(() => {
    if (layout.rows.length === 0) return;
    setFocusIdx((prev) => {
      if (prev >= layout.rows.length) return layout.rows.length - 1;
      return prev;
    });
  }, [layout.rows.length]);

  useEffect(() => {
    if (layout.rows.length <= MAX_VISIBLE_ROWS || headIndex < 0) return;
    const rowEl = rowRefs.current[headIndex];
    rowEl?.scrollIntoView({ block: "nearest" });
  }, [layout.headId, layout.rows.length, headIndex]);

  function moveFocus(next: number) {
    if (layout.rows.length === 0) return;
    const clamped = Math.max(0, Math.min(layout.rows.length - 1, next));
    setFocusIdx(clamped);
    rowRefs.current[clamped]?.focus();
  }

  function handleRowKeyDown(row: LayoutRow, event: KeyboardEvent<HTMLLIElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveFocus(row.index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveFocus(row.index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveFocus(layout.rows.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!row.isHead && onRewind) {
        onRewind(row.checkpoint);
      }
    }
  }

  const railWidth = 22 + layout.laneCount * 14;
  const gutter = 24 + layout.laneCount * 14;
  const railHeight = Math.max(ROW_HEIGHT, layout.rows.length * ROW_HEIGHT);
  const scrolls = layout.rows.length > MAX_VISIBLE_ROWS;
  const visibleRows = Math.min(layout.rows.length, MAX_VISIBLE_ROWS);

  const summaryParts: string[] = [
    `${layout.rows.length} ${layout.rows.length === 1 ? "checkpoint" : "checkpoints"}`,
  ];
  if (layout.attemptCount > 1) {
    summaryParts.push(`${layout.attemptCount} attempts`);
  }
  if (layout.hasCost) {
    summaryParts.push(formatCost(layout.totalCost));
  }
  const summaryText = summaryParts.join(" · ");

  const edges = layout.rows
    .filter((r) => r.parentIndex !== null && r.parentLane !== null)
    .map((r) => {
      const px = 22 + r.parentLane! * 14;
      const py = r.parentIndex! * ROW_HEIGHT + ROW_HEIGHT / 2;
      const cx = 22 + r.lane * 14;
      const cy = r.index * ROW_HEIGHT + ROW_HEIGHT / 2;
      const isFork = px !== cx;
      const d = isFork
        ? `M${px} ${py}C${px} ${py + 16} ${cx} ${py + 12.8} ${cx} ${py + 27.2}V${cy}`
        : `M${px} ${py}V${cy}`;
      return {
        key: `${r.checkpoint.id}-edge`,
        d,
        isFork,
        isLive: r.isLive,
      };
    });

  const inactiveEdges = edges.filter((e) => !e.isLive);
  const liveEdges = edges.filter((e) => e.isLive);
  const headRow = layout.rows.find((r) => r.isHead);
  const headX = headRow ? 22 + headRow.lane * 14 : 22;
  const headY = headRow ? headRow.index * ROW_HEIGHT + ROW_HEIGHT / 2 : 16;

  rowRefs.current = [];

  return (
    <>
      <style href="ui-agent-checkpoints" precedence="default">
        {css}
      </style>
      <div
        className={["ui-ack", className].filter(Boolean).join(" ")}
        style={{ "--ui-ack-gutter": `${gutter}px`, "--ui-ack-rows": visibleRows } as CSSProperties}
      >
        <header className="ui-ack__head">
          <span className="ui-ack__mark" aria-hidden="true">
            <BranchMarkIcon />
          </span>
          <span className="ui-ack__title">{title}</span>
          {task && (
            <span className="ui-ack__task" title={task}>
              {task}
            </span>
          )}
          <span className="ui-ack__sum" aria-live="polite">
            {summaryText}
          </span>
        </header>

        <ol
          ref={listRef}
          className="ui-ack__list"
          aria-label={title}
          data-scrolls={scrolls ? "true" : undefined}
        >
          <svg
            className="ui-ack__rail"
            width={railWidth}
            height={railHeight}
            viewBox={`0 0 ${railWidth} ${railHeight}`}
            fill="none"
            aria-hidden="true"
          >
            <defs>
              {headRow && (
                <>
                  <clipPath id={`${uid}-head-clip`}>
                    <circle cx={headX} cy={headY} r="4.5" />
                  </clipPath>
                  <linearGradient id={`${uid}-glint`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                    <stop offset="50%" stopColor="#ffffff" stopOpacity="0.55" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                </>
              )}
            </defs>

            {inactiveEdges.map((edge) => (
              <path
                key={edge.key}
                className="ui-ack__line"
                d={edge.d}
                pathLength={1}
                data-fork={edge.isFork ? "true" : undefined}
              />
            ))}
            {liveEdges.map((edge) => (
              <path
                key={edge.key}
                className="ui-ack__line"
                d={edge.d}
                pathLength={1}
                data-live="true"
                data-fork={edge.isFork ? "true" : undefined}
              />
            ))}

            {layout.rows.map((row) => {
              const cx = 22 + row.lane * 14;
              const cy = row.index * ROW_HEIGHT + ROW_HEIGHT / 2;
              return (
                <g key={row.checkpoint.id}>
                  <circle
                    className="ui-ack__dot"
                    cx={cx}
                    cy={cy}
                    r={row.isHead ? 4.5 : 3.5}
                    data-live={row.isLive ? "true" : undefined}
                    data-head={row.isHead ? "true" : undefined}
                  />
                  {row.isHead && (
                    <g clipPath={`url(#${uid}-head-clip)`}>
                      <rect
                        key={`glint-${row.checkpoint.id}`}
                        className="ui-ack__glint"
                        x={cx - 4}
                        y={cy - 8}
                        width="8"
                        height="16"
                        fill={`url(#${uid}-glint)`}
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {layout.rows.map((row) => {
            const cp = row.checkpoint;
            const canRewind = !row.isHead && Boolean(onRewind);
            const statePhrase = row.isHead
              ? "current checkpoint"
              : row.isLive
                ? "on current path"
                : "left behind";
            const statusPhrase =
              row.status === "failed"
                ? ", failed"
                : row.status === "stopped"
                  ? ", stopped"
                  : row.status === "running"
                    ? ", running"
                    : "";
            const rowAria = `${cp.title}, attempt ${row.attempt}${statusPhrase}, ${statePhrase}`;

            return (
              <li
                key={cp.id}
                ref={(el) => {
                  rowRefs.current[row.index] = el;
                }}
                className="ui-ack__row"
                tabIndex={row.index === focusIdx ? 0 : -1}
                aria-label={rowAria}
                aria-current={row.isHead ? "step" : undefined}
                data-live={row.isLive ? "true" : undefined}
                data-head={row.isHead ? "true" : undefined}
                data-status={row.status}
                data-rewindable={canRewind ? "true" : undefined}
                onFocus={() => setFocusIdx(row.index)}
                onKeyDown={(e) => handleRowKeyDown(row, e)}
              >
                {cp.icon && (
                  <span className="ui-ack__icon" aria-hidden="true">
                    {cp.icon}
                  </span>
                )}

                <span className="ui-ack__name" title={cp.title}>
                  {cp.title}
                </span>

                {row.isAttemptStart && row.attempt > 1 && (
                  <span className="ui-ack__attempt">Attempt {row.attempt}</span>
                )}

                {row.status === "failed" && (
                  <span className="ui-ack__badge">Failed</span>
                )}

                <span className="ui-ack__meta">
                  {row.status === "stopped" && (
                    <span className="ui-ack__stopped">Stopped</span>
                  )}
                  {typeof cp.files === "number" && cp.files > 0 && (
                    <span className="ui-ack__files">
                      <SmallFolderIcon />
                      <span>{cp.files === 1 ? "1 file" : `${cp.files} files`}</span>
                    </span>
                  )}
                  {typeof cp.at === "number" && (
                    <span className="ui-ack__time">{formatTime(cp.at)}</span>
                  )}
                </span>

                {canRewind && (
                  <button
                    type="button"
                    tabIndex={-1}
                    className="ui-ack__rewind"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRewind?.(cp);
                    }}
                  >
                    <RewindIcon />
                    <span>Rewind</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

/* ---------- Inline SVG Icons ---------- */

function BranchMarkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M5 2.5v11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
      <path d="M5 8c0 2 1.6 2.6 3.2 2.6H9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
      <circle cx="5" cy="5" r="2.25" fill="currentColor" />
      <circle cx="11.25" cy="10.6" r="2.25" fill="currentColor" />
    </svg>
  );
}

function SmallFolderIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M1.5 3.3A1.3 1.3 0 0 1 2.8 2h2.1c.38 0 .74.18.97.48l.45.6c.15.2.38.32.63.32H9.2A1.3 1.3 0 0 1 10.5 4.7v.6h-9v-2Z" />
      <path d="M1.5 5h9v3.7A1.3 1.3 0 0 1 9.2 10H2.8A1.3 1.3 0 0 1 1.5 8.7V5Z" opacity="0.45" />
    </svg>
  );
}

function RewindIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.6 3.6A4 4 0 1 1 2 6.4" />
      <path d="M2.2 1.6v2.4h2.4" />
    </svg>
  );
}

/* ---------- Embedded Styles (Classic — tactile outer tray + inner white list) ---------- */

const css = `
.ui-ack {
  --ui-ack-tray: #f0f0f0;
  --ui-ack-card: #ffffff;
  --ui-ack-strong: #171717;
  --ui-ack-ink: #171717;
  --ui-ack-text: #6b6b6b;
  --ui-ack-muted: #8a8a8a;
  --ui-ack-faint: #b8b8b8;
  --ui-ack-line: #ececec;
  --ui-ack-hover: rgba(0, 0, 0, 0.03);
  --ui-ack-chip: #f5f5f5;
  --ui-ack-accent: #4fb0fe;
  --ui-ack-link: #83c7fe;
  --ui-ack-rail: #d6d6d6;
  --ui-ack-dot: #83c7fe;
  --ui-ack-head: #4fb0fe;
  --ui-ack-failed-bg: #fdecea;
  --ui-ack-failed-ink: #c4320a;
  --ui-ack-focus: var(--aui-focus, #1d93d2);
  --ui-ack-dim: 0.5;
  --ui-ack-row: 32px;
  --ui-ack-max: 456px;
  --ui-ack-edge: 0 0 0 1px var(--ui-ack-line), 0 1px 2px rgba(0, 0, 0, 0.04);

  width: 100%;
  padding: 4px;
  border-radius: 16px;
  background: var(--ui-ack-tray);
  container: ui-ack / inline-size;
  font-family: var(--aui-font, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 14px;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-ack-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-ack {
  --ui-ack-tray: #19191c;
  --ui-ack-card: #232326;
  --ui-ack-strong: #ededed;
  --ui-ack-ink: #ededed;
  --ui-ack-text: #a1a1a6;
  --ui-ack-muted: #7c7c82;
  --ui-ack-faint: #4a4a50;
  --ui-ack-line: #2a2a2e;
  --ui-ack-hover: rgba(255, 255, 255, 0.04);
  --ui-ack-chip: #2c2c30;
  --ui-ack-link: #4fb0fe;
  --ui-ack-rail: #3a3a40;
  --ui-ack-dot: #4fb0fe;
  --ui-ack-head: #4fb0fe;
  --ui-ack-failed-bg: #3b1c14;
  --ui-ack-failed-ink: #ff8a7a;
  --ui-ack-focus: rgba(77, 141, 255, 0.8);
  --ui-ack-edge: 0 0 0 1px var(--ui-ack-line), 0 1px 2px rgba(0, 0, 0, 0.3);
}

.ui-ack *,
.ui-ack *::before,
.ui-ack *::after {
  box-sizing: border-box;
}
.ui-ack button {
  font: inherit;
}

.ui-ack__head {
  display: flex;
  align-items: center;
  height: 38px;
  padding: 8px 10px 10px;
  gap: 8px;
  min-width: 0;
}
.ui-ack__mark {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-ack-accent);
}
.ui-ack__title {
  flex: none;
  font-weight: 600;
  color: var(--ui-ack-strong);
}
.ui-ack__task {
  flex: 1 1 0;
  min-width: 0;
  color: var(--ui-ack-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-ack__sum {
  flex: none;
  margin-left: auto;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-ack-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-ack__list {
  position: relative;
  margin: 0;
  padding: 4px 0;
  list-style: none;
  isolation: isolate;
  border-radius: 12px;
  background: var(--ui-ack-card);
  box-shadow: var(--ui-ack-edge);
  height: calc(var(--ui-ack-rows, 1) * var(--ui-ack-row) + 8px);
  max-height: var(--ui-ack-max);
  overflow: hidden;
  transition: height 220ms cubic-bezier(0.32, 0.72, 0.24, 1);
}
.ui-ack__list[data-scrolls="true"] {
  overflow-y: auto;
  scrollbar-width: thin;
}

/* Rail SVG */
.ui-ack__rail {
  position: absolute;
  top: 4px;
  left: 0;
  pointer-events: none;
  z-index: 2;
}
.ui-ack__line {
  stroke: var(--ui-ack-rail);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  animation: ui-ack-draw 220ms cubic-bezier(0.32, 0.72, 0.24, 1) both;
  transition: stroke 240ms ease;
}
.ui-ack__line[data-fork="true"] {
  animation-duration: 380ms;
}
.ui-ack__line[data-live="true"] {
  stroke: var(--ui-ack-link);
}
@keyframes ui-ack-draw {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}

.ui-ack__dot {
  fill: var(--ui-ack-card);
  stroke: var(--ui-ack-rail);
  stroke-width: 1.5;
  transform-box: fill-box;
  transform-origin: center;
  animation: ui-ack-pop 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: fill 220ms ease, stroke 220ms ease;
}
.ui-ack__dot[data-live="true"] {
  fill: var(--ui-ack-dot);
  stroke: var(--ui-ack-card);
}
.ui-ack__dot[data-head="true"] {
  fill: var(--ui-ack-head);
  stroke: var(--ui-ack-card);
}
@keyframes ui-ack-pop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.ui-ack__glint {
  transform-box: fill-box;
  transform-origin: center;
  animation: ui-ack-glint 700ms 120ms ease-in-out both;
}
@keyframes ui-ack-glint {
  from { transform: translateX(-10px) rotate(20deg); }
  to { transform: translateX(10px) rotate(20deg); }
}

/* Rows */
.ui-ack__row {
  position: relative;
  display: flex;
  align-items: center;
  height: var(--ui-ack-row);
  gap: 8px;
  padding: 0 14px 0 var(--ui-ack-gutter, 38px);
  outline: none;
  cursor: default;
  transition: padding-left 240ms cubic-bezier(0.32, 0.72, 0.24, 1);
  animation: ui-ack-rise 180ms ease both;
}
.ui-ack__row[data-rewindable="true"] {
  cursor: pointer;
}
@keyframes ui-ack-rise {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.ui-ack__row::before {
  content: "";
  position: absolute;
  inset: 2px 6px;
  border-radius: 8px;
  background: transparent;
  pointer-events: none;
  z-index: 0;
  transition: background-color 140ms ease;
}
.ui-ack__row:hover::before,
.ui-ack__row:focus-visible::before {
  background: var(--ui-ack-hover);
}
.ui-ack__row:focus-visible::before {
  outline: 2px solid var(--ui-ack-focus);
  outline-offset: -2px;
}

.ui-ack__row > * {
  position: relative;
  z-index: 1;
}
.ui-ack__row:not([data-live="true"]) > :not(.ui-ack__rewind) {
  opacity: var(--ui-ack-dim);
  transition: opacity 220ms ease;
}
.ui-ack__row:not([data-live="true"]):hover > :not(.ui-ack__rewind),
.ui-ack__row:not([data-live="true"]):focus-visible > :not(.ui-ack__rewind) {
  opacity: 0.8;
}

.ui-ack__icon {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--ui-ack-card);
  box-shadow: var(--ui-ack-edge);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-ack-ink);
}
.ui-ack__icon svg {
  width: 12px;
  height: 12px;
  display: block;
}

.ui-ack__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ui-ack-ink);
  font-weight: 400;
}
.ui-ack__row[data-status="running"] .ui-ack__name {
  background: linear-gradient(
      90deg,
      var(--ui-ack-ink) 0 40%,
      var(--ui-ack-faint) 50%,
      var(--ui-ack-ink) 60% 100%
    )
    0 0 / 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-ack-shine 800ms linear infinite;
}
@keyframes ui-ack-shine {
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
}

.ui-ack__attempt,
.ui-ack__badge {
  flex: none;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}
.ui-ack__attempt {
  background: var(--ui-ack-chip);
  color: var(--ui-ack-text);
}
.ui-ack__badge {
  background: var(--ui-ack-failed-bg);
  color: var(--ui-ack-failed-ink);
}

.ui-ack__meta {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ui-ack-muted);
  font-variant-numeric: tabular-nums;
  transition: opacity 120ms ease;
}
.ui-ack__stopped {
  color: var(--ui-ack-muted);
}
.ui-ack__files {
  width: 62px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--ui-ack-faint);
  white-space: nowrap;
}
.ui-ack__time {
  min-width: 32px;
  text-align: right;
  color: var(--ui-ack-muted);
}

/* Rewind Pill Button */
.ui-ack__rewind {
  position: absolute;
  top: 50%;
  right: 9px;
  z-index: 3;
  height: 22px;
  padding: 0 10px 0 8px;
  border: 0;
  border-radius: 999px;
  background: var(--ui-ack-card);
  color: var(--ui-ack-ink);
  box-shadow: var(--ui-ack-edge);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%) scale(0.95);
  transition: opacity 140ms ease, transform 140ms ease, background-color 120ms ease;
}
.ui-ack__rewind:hover {
  background: var(--ui-ack-card);
  color: var(--ui-ack-strong);
}
.ui-ack__row[data-rewindable="true"]:hover .ui-ack__meta,
.ui-ack__row[data-rewindable="true"]:focus-visible .ui-ack__meta {
  opacity: 0;
}
.ui-ack__row[data-rewindable="true"]:hover .ui-ack__rewind,
.ui-ack__row[data-rewindable="true"]:focus-visible .ui-ack__rewind {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(-50%) scale(1);
}

@container ui-ack (max-width: 440px) {
  .ui-ack__task,
  .ui-ack__files {
    display: none;
  }
}

@media (hover: none) {
  .ui-ack__rewind {
    right: 6px;
    height: 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ack__list,
  .ui-ack__row,
  .ui-ack__line,
  .ui-ack__dot,
  .ui-ack__glint,
  .ui-ack__name,
  .ui-ack__rewind {
    animation: none !important;
    transition-duration: 1ms !important;
  }
  .ui-ack__row[data-status="running"] .ui-ack__name {
    background: none;
    color: var(--ui-ack-ink);
  }
}
`;
