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
 * Agent Checkpoints (Clean) – an agent's run as a line of checkpoints, like git for agents,
 * in a single self-contained file. Rewind to any checkpoint and a new attempt branches out on
 * its own blue rail lane while the abandoned attempt turns gray and fades back but stays.
 * Clean style: crisp white card, hairline shadow, animated SVG rail & glint dot, running text
 * shimmer, fixed 30px rows, keyboard roving focus, dark mode, and reduced-motion support.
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

const ROW_HEIGHT = 30;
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
  const uid = "ui-ackc-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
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

  // Keep the current head checkpoint scrolled into view once the list overflows 14 rows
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

  // Draw inactive rail segments first, live blue segments on top
  const edges = layout.rows
    .filter((r) => r.parentIndex !== null && r.parentLane !== null)
    .map((r) => {
      const px = 22 + r.parentLane! * 14;
      const py = r.parentIndex! * ROW_HEIGHT + ROW_HEIGHT / 2;
      const cx = 22 + r.lane * 14;
      const cy = r.index * ROW_HEIGHT + ROW_HEIGHT / 2;
      const isFork = px !== cx;
      const d = isFork
        ? `M${px} ${py}C${px} ${py + 15} ${cx} ${py + 12} ${cx} ${py + 25.5}V${cy}`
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
  const headY = headRow ? headRow.index * ROW_HEIGHT + ROW_HEIGHT / 2 : 15;

  rowRefs.current = [];

  return (
    <>
      <style href="ui-agent-checkpoints-clean" precedence="default">
        {css}
      </style>
      <div
        className={["ui-ackc", className].filter(Boolean).join(" ")}
        style={{ "--ui-ackc-gutter": `${gutter}px`, "--ui-ackc-rows": visibleRows } as CSSProperties}
      >
        <header className="ui-ackc__head">
          <span className="ui-ackc__mark" aria-hidden="true">
            <BranchMarkIcon />
          </span>
          <span className="ui-ackc__title">{title}</span>
          {task && (
            <span className="ui-ackc__task" title={task}>
              {task}
            </span>
          )}
          <span className="ui-ackc__sum" aria-live="polite">
            {summaryText}
          </span>
        </header>

        <ol
          ref={listRef}
          className="ui-ackc__list"
          aria-label={title}
          data-scrolls={scrolls ? "true" : undefined}
        >
          <svg
            className="ui-ackc__rail"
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
                className="ui-ackc__line"
                d={edge.d}
                pathLength={1}
                data-fork={edge.isFork ? "true" : undefined}
              />
            ))}
            {liveEdges.map((edge) => (
              <path
                key={edge.key}
                className="ui-ackc__line"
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
                    className="ui-ackc__dot"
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
                        className="ui-ackc__glint"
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
                className="ui-ackc__row"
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
                  <span className="ui-ackc__icon" aria-hidden="true">
                    {cp.icon}
                  </span>
                )}

                <span className="ui-ackc__name" title={cp.title}>
                  {cp.title}
                </span>

                {row.isAttemptStart && row.attempt > 1 && (
                  <span className="ui-ackc__attempt">Attempt {row.attempt}</span>
                )}

                {row.status === "failed" && (
                  <span className="ui-ackc__badge">Failed</span>
                )}

                <span className="ui-ackc__meta">
                  {row.status === "stopped" && (
                    <span className="ui-ackc__stopped">Stopped</span>
                  )}
                  {typeof cp.files === "number" && cp.files > 0 && (
                    <span className="ui-ackc__files">
                      <SmallFolderIcon />
                      <span>{cp.files === 1 ? "1 file" : `${cp.files} files`}</span>
                    </span>
                  )}
                  {typeof cp.at === "number" && (
                    <span className="ui-ackc__time">{formatTime(cp.at)}</span>
                  )}
                </span>

                {canRewind && (
                  <button
                    type="button"
                    tabIndex={-1}
                    className="ui-ackc__rewind"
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

/* ---------- Embedded Styles (Clean) ---------- */

const css = `
.ui-ackc {
  --ui-ackc-card: #ffffff;
  --ui-ackc-strong: #000000;
  --ui-ackc-ink: rgba(0, 0, 0, 0.88);
  --ui-ackc-text: rgba(0, 0, 0, 0.61);
  --ui-ackc-muted: rgba(0, 0, 0, 0.45);
  --ui-ackc-faint: rgba(0, 0, 0, 0.27);
  --ui-ackc-line: rgba(0, 0, 0, 0.06);
  --ui-ackc-hover: rgba(0, 0, 0, 0.025);
  --ui-ackc-chip: rgba(0, 0, 0, 0.05);
  --ui-ackc-link: #83c7fe;
  --ui-ackc-rail: rgba(0, 0, 0, 0.12);
  --ui-ackc-dot: #83c7fe;
  --ui-ackc-head: #0070d6;
  --ui-ackc-failed-bg: color-mix(in srgb, #f04438 8%, transparent);
  --ui-ackc-failed-ink: #c4320a;
  --ui-ackc-focus: rgba(0, 96, 226, 0.7);
  --ui-ackc-dim: 0.5;
  --ui-ackc-row: 30px;
  --ui-ackc-max: 420px;
  --ui-ackc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);

  width: 100%;
  border-radius: 12px;
  background: var(--ui-ackc-card);
  box-shadow: var(--ui-ackc-shadow);
  container: ui-ackc / inline-size;
  font-family: var(--aui-font, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-ackc-ink);
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
}

:where(.dark, [data-theme="dark"]) .ui-ackc {
  --ui-ackc-card: #1c1c1f;
  --ui-ackc-strong: #ffffff;
  --ui-ackc-ink: rgba(255, 255, 255, 0.9);
  --ui-ackc-text: rgba(255, 255, 255, 0.62);
  --ui-ackc-muted: rgba(255, 255, 255, 0.45);
  --ui-ackc-faint: rgba(255, 255, 255, 0.28);
  --ui-ackc-line: rgba(255, 255, 255, 0.08);
  --ui-ackc-hover: rgba(255, 255, 255, 0.04);
  --ui-ackc-chip: rgba(255, 255, 255, 0.07);
  --ui-ackc-link: #0190fe;
  --ui-ackc-rail: rgba(255, 255, 255, 0.16);
  --ui-ackc-dot: #0190fe;
  --ui-ackc-head: #4fb0fe;
  --ui-ackc-failed-bg: color-mix(in srgb, #ff6b5f 14%, transparent);
  --ui-ackc-failed-ink: #ff8a7a;
  --ui-ackc-focus: rgba(77, 141, 255, 0.8);
  --ui-ackc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
}

.ui-ackc *,
.ui-ackc *::before,
.ui-ackc *::after {
  box-sizing: border-box;
}
.ui-ackc button {
  font: inherit;
}

.ui-ackc__head {
  display: flex;
  align-items: center;
  height: 38px;
  padding: 12px 16px 6px 14px;
  gap: 8px;
  min-width: 0;
}
.ui-ackc__mark {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-ackc-muted);
}
.ui-ackc__title {
  flex: none;
  font-weight: 500;
  color: var(--ui-ackc-strong);
}
.ui-ackc__task {
  flex: 1 1 0;
  min-width: 0;
  color: var(--ui-ackc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-ackc__sum {
  flex: none;
  margin-left: auto;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ackc-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-ackc__list {
  position: relative;
  margin: 0;
  padding: 0 0 10px;
  list-style: none;
  isolation: isolate;
  height: calc(var(--ui-ackc-rows, 1) * var(--ui-ackc-row) + 10px);
  max-height: calc(var(--ui-ackc-max) + 10px);
  overflow: hidden;
  transition: height 220ms cubic-bezier(0.32, 0.72, 0.24, 1);
}
.ui-ackc__list[data-scrolls="true"] {
  overflow-y: auto;
  scrollbar-width: thin;
}

/* Rail SVG */
.ui-ackc__rail {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 2;
}
.ui-ackc__line {
  stroke: var(--ui-ackc-rail);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  animation: ui-ackc-draw 220ms cubic-bezier(0.32, 0.72, 0.24, 1) both;
  transition: stroke 240ms ease;
}
.ui-ackc__line[data-fork="true"] {
  animation-duration: 380ms;
}
.ui-ackc__line[data-live="true"] {
  stroke: var(--ui-ackc-link);
}
@keyframes ui-ackc-draw {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}

.ui-ackc__dot {
  fill: var(--ui-ackc-card);
  stroke: var(--ui-ackc-rail);
  stroke-width: 1.5;
  transform-box: fill-box;
  transform-origin: center;
  animation: ui-ackc-pop 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: fill 220ms ease, stroke 220ms ease;
}
.ui-ackc__dot[data-live="true"] {
  fill: var(--ui-ackc-dot);
  stroke: var(--ui-ackc-card);
}
.ui-ackc__dot[data-head="true"] {
  fill: var(--ui-ackc-head);
  stroke: var(--ui-ackc-card);
}
@keyframes ui-ackc-pop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.ui-ackc__glint {
  transform-box: fill-box;
  transform-origin: center;
  animation: ui-ackc-glint 700ms 120ms ease-in-out both;
}
@keyframes ui-ackc-glint {
  from { transform: translateX(-10px) rotate(20deg); }
  to { transform: translateX(10px) rotate(20deg); }
}

/* Rows */
.ui-ackc__row {
  position: relative;
  display: flex;
  align-items: center;
  height: var(--ui-ackc-row);
  gap: 8px;
  padding: 0 14px 0 var(--ui-ackc-gutter, 38px);
  outline: none;
  cursor: default;
  transition: padding-left 240ms cubic-bezier(0.32, 0.72, 0.24, 1);
  animation: ui-ackc-rise 180ms ease both;
}
.ui-ackc__row[data-rewindable="true"] {
  cursor: pointer;
}
@keyframes ui-ackc-rise {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.ui-ackc__row::before {
  content: "";
  position: absolute;
  inset: 2px 6px;
  border-radius: 7px;
  background: transparent;
  pointer-events: none;
  z-index: 0;
  transition: background-color 140ms ease;
}
.ui-ackc__row:hover::before,
.ui-ackc__row:focus-visible::before {
  background: var(--ui-ackc-hover);
}
.ui-ackc__row:focus-visible::before {
  outline: 2px solid var(--ui-ackc-focus);
  outline-offset: -2px;
}

.ui-ackc__row > * {
  position: relative;
  z-index: 1;
}
.ui-ackc__row:not([data-live="true"]) > :not(.ui-ackc__rewind) {
  opacity: var(--ui-ackc-dim);
  transition: opacity 220ms ease;
}
.ui-ackc__row:not([data-live="true"]):hover > :not(.ui-ackc__rewind),
.ui-ackc__row:not([data-live="true"]):focus-visible > :not(.ui-ackc__rewind) {
  opacity: 0.8;
}

.ui-ackc__icon {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  margin-right: -1px;
  background: var(--ui-ackc-card);
  box-shadow: var(--ui-ackc-shadow);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-ackc-ink);
}
.ui-ackc__icon svg {
  width: 11px;
  height: 11px;
  display: block;
}

.ui-ackc__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ui-ackc-ink);
  font-weight: 400;
}
.ui-ackc__row[data-status="running"] .ui-ackc__name {
  background: linear-gradient(
      90deg,
      var(--ui-ackc-ink) 0 40%,
      var(--ui-ackc-faint) 50%,
      var(--ui-ackc-ink) 60% 100%
    )
    0 0 / 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-ackc-shine 800ms linear infinite;
}
@keyframes ui-ackc-shine {
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
}

.ui-ackc__attempt,
.ui-ackc__badge {
  flex: none;
  height: 18px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.ui-ackc__attempt {
  background: var(--ui-ackc-chip);
  color: var(--ui-ackc-text);
}
.ui-ackc__badge {
  background: var(--ui-ackc-failed-bg);
  color: var(--ui-ackc-failed-ink);
}

.ui-ackc__meta {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-ackc-muted);
  font-variant-numeric: tabular-nums;
  transition: opacity 120ms ease;
}
.ui-ackc__stopped {
  color: var(--ui-ackc-muted);
}
.ui-ackc__files {
  width: 58px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--ui-ackc-faint);
  white-space: nowrap;
}
.ui-ackc__time {
  min-width: 30px;
  text-align: right;
  color: var(--ui-ackc-muted);
}

/* Rewind Action Button (replaces meta in place on hover / focus-visible) */
.ui-ackc__rewind {
  position: absolute;
  top: 50%;
  right: 8px;
  z-index: 3;
  height: 22px;
  padding: 0 9px 0 7px;
  border: 0;
  border-radius: 6px;
  background: var(--ui-ackc-card);
  color: var(--ui-ackc-ink);
  box-shadow: var(--ui-ackc-shadow);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%) scale(0.95);
  transition: opacity 140ms ease, transform 140ms ease, background-color 120ms ease;
}
.ui-ackc__rewind:hover {
  background: var(--ui-ackc-card);
  color: var(--ui-ackc-strong);
}
.ui-ackc__row[data-rewindable="true"]:hover .ui-ackc__meta,
.ui-ackc__row[data-rewindable="true"]:focus-visible .ui-ackc__meta {
  opacity: 0;
}
.ui-ackc__row[data-rewindable="true"]:hover .ui-ackc__rewind,
.ui-ackc__row[data-rewindable="true"]:focus-visible .ui-ackc__rewind {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(-50%) scale(1);
}

@container ui-ackc (max-width: 420px) {
  .ui-ackc__task,
  .ui-ackc__files {
    display: none;
  }
}

@media (hover: none) {
  .ui-ackc__rewind {
    right: 6px;
    height: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ackc__list,
  .ui-ackc__row,
  .ui-ackc__line,
  .ui-ackc__dot,
  .ui-ackc__glint,
  .ui-ackc__name,
  .ui-ackc__rewind {
    animation: none !important;
    transition-duration: 1ms !important;
  }
  .ui-ackc__row[data-status="running"] .ui-ackc__name {
    background: none;
    color: var(--ui-ackc-ink);
  }
}
`;
