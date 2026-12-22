"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/*
 * Decision Card (Clean) – an agent's question, asked right above the chat composer
 * with numbered options, Approve / Decline, preview tiles and a row for your own words,
 * in a single self-contained file.
 * Clean style: one crisp white card with hairline edge and soft lift, full keyboard
 * shortcuts (1–5, arrows, Home/End, Enter/Space, Esc), smooth fold/collapse motion,
 * container-query responsive tiles, dark mode, and reduced-motion support.
 * The styles are injected below, so no extra files are needed.
 */

export type DecisionKind = "decision" | "pick" | "approval";

export type WireBlock = {
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
  tone?: "ink" | "mid" | "soft";
};

export type DecisionOption = {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  preview?: ReactNode;
  blocks?: WireBlock[];
};

export type DecisionFact = {
  label: string;
  value: string;
};

export type Decision = {
  id: string;
  question: string;
  task?: string;
  kind?: DecisionKind;
  options?: DecisionOption[];
  facts?: DecisionFact[];
};

export type DecisionAnswer =
  | { option: string }
  | { text: string }
  | "approve"
  | "decline";

export type DecisionCardLabels = {
  needsYou: string;
  later: string;
  show: string;
  recommended: string;
  approve: string;
  decline: string;
  own: string;
  send: string;
  prev: string;
  next: string;
  waiting: (n: number) => string;
  of: (i: number, n: number) => string;
};

export type DecisionCardProps = {
  /** The open decisions, oldest first – an answered one leaves the card at once; drop it from the array in onDecide */
  decisions: Decision[];
  /** An answer: { option } for a row or tile, { text } for your own words, "approve" or "decline" */
  onDecide?: (id: string, answer: DecisionAnswer) => void;
  /** Later or Esc folded the card to one line */
  onLater?: (id: string) => void;
  /** Start folded to "2 decisions waiting · Show" */
  defaultFolded?: boolean;
  /** Change it to bring the card up – it unfolds, pulses gray once and focuses the selected row */
  reveal?: number;
  /** Every text, e.g. needsYou, later, show, recommended, approve, decline, own, waiting(n), of(i, n) */
  labels?: Partial<DecisionCardLabels>;
  /** Extra class on the root */
  className?: string;
};

const DEFAULT_LABELS: DecisionCardLabels = {
  needsYou: "Needs you",
  later: "Later",
  show: "Show",
  recommended: "Recommended",
  approve: "Approve",
  decline: "Decline",
  own: "Something else…",
  send: "Send",
  prev: "Previous decision",
  next: "Next decision",
  waiting: (n) => (n === 1 ? "1 decision waiting" : `${n} decisions waiting`),
  of: (i, n) => `${i} of ${n}`,
};

function getRowOptions(decision: Decision, labels: DecisionCardLabels): DecisionOption[] {
  if (decision.kind === "approval") {
    return [
      { id: "approve", title: labels.approve },
      { id: "decline", title: labels.decline },
    ];
  }
  return decision.options ?? [];
}

function defaultSelectedIndex(decision: Decision | null | undefined, labels: DecisionCardLabels): number {
  if (!decision) return 0;
  const opts = getRowOptions(decision, labels);
  const rec = opts.findIndex((o) => o.recommended);
  return rec >= 0 ? rec : 0;
}

export function DecisionCard({
  decisions,
  onDecide,
  onLater,
  defaultFolded = false,
  reveal,
  labels,
  className,
}: DecisionCardProps) {
  const uid = "ui-dcc-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const L: DecisionCardLabels = { ...DEFAULT_LABELS, ...labels };

  const [pageIdx, setPageIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(() => defaultSelectedIndex(decisions[0], L));
  const [folded, setFolded] = useState(defaultFolded);
  const [pulsing, setPulsing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");

  // Keep last visible decision during collapse-to-zero animation when decisions becomes empty
  const [lastDecision, setLastDecision] = useState<Decision | null>(decisions[0] ?? null);
  const [mounted, setMounted] = useState(decisions.length > 0);

  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const showBtnRef = useRef<HTMLButtonElement>(null);
  const pendingFocusRef = useRef<"option" | "show" | null>(null);
  const prevRevealRef = useRef<number | undefined>(reveal);
  const prevDecisionIdsRef = useRef<string[]>(decisions.map((d) => d.id));
  const hadFocusInsideRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const count = decisions.length;
  const safePageIdx = count > 0 ? Math.min(pageIdx, count - 1) : 0;
  const activeDecision = count > 0 ? decisions[safePageIdx] : null;
  const displayDecision = activeDecision ?? lastDecision;

  useEffect(() => {
    if (activeDecision) {
      setLastDecision(activeDecision);
      setMounted(true);
    } else if (mounted) {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const timer = window.setTimeout(() => setMounted(false), reduced ? 10 : 440);
      return () => window.clearTimeout(timer);
    }
  }, [activeDecision, mounted]);

  // Keep page index clamped and restore focus cleanly if parent drops the active decision
  useEffect(() => {
    const prevIds = prevDecisionIdsRef.current;
    const nextIds = decisions.map((d) => d.id);
    prevDecisionIdsRef.current = nextIds;

    if (pageIdx >= decisions.length && decisions.length > 0) {
      setPageIdx(decisions.length - 1);
    }

    const droppedFocused =
      prevIds.length > nextIds.length &&
      nextIds.length > 0 &&
      !folded &&
      (pendingFocusRef.current === "option" || hadFocusInsideRef.current);

    if (droppedFocused) {
      setSelectedIdx(defaultSelectedIndex(decisions[Math.min(pageIdx, decisions.length - 1)], L));
      pendingFocusRef.current = "option";
    }
  }, [decisions, pageIdx, folded]);

  // Reset highlighted option to the recommended entry (or first row) when switching decisions
  const currentId = activeDecision?.id;
  useEffect(() => {
    setSelectedIdx(defaultSelectedIndex(activeDecision, L));
  }, [currentId]);

  // Handle `reveal` prop changes: unfold, pulse gray once, focus selected row
  useEffect(() => {
    if (reveal === undefined) return;
    if (prevRevealRef.current === reveal) return;
    prevRevealRef.current = reveal;
    if (decisions.length === 0) return;

    setFolded(false);
    setPulsing(true);
    pendingFocusRef.current = "option";
    const timer = window.setTimeout(() => setPulsing(false), 450);
    return () => window.clearTimeout(timer);
  }, [reveal, decisions.length]);

  // Apply queued focus transitions after layout
  useLayoutEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    if (target === "show") {
      showBtnRef.current?.focus();
    } else if (target === "option" && !folded && count > 0) {
      const btn = optionRefs.current[selectedIdx] ?? optionRefs.current[0];
      btn?.focus();
    }
  }, [folded, count, safePageIdx, selectedIdx, pulsing]);

  if (!mounted || !displayDecision) {
    return (
      <>
        <style href="ui-decision-card-clean" precedence="default">
          {css}
        </style>
        <div
          ref={rootRef}
          className={["ui-dcc", className].filter(Boolean).join(" ")}
          data-mode="none"
        >
          <span className="ui-dcc__sr" aria-live="polite">
            {announcement}
          </span>
        </div>
      </>
    );
  }

  const kind: DecisionKind = displayDecision.kind ?? "decision";
  const rowOptions = getRowOptions(displayDecision, L);
  const ownNumber = rowOptions.length + 1;
  const draft = drafts[displayDecision.id] ?? "";
  const canSendOwn = draft.trim().length > 0;
  const isEmpty = count === 0;
  const mode = isEmpty ? "none" : folded ? "min" : "open";
  const tileCols = Math.max(3, Math.min(rowOptions.length, 5));

  function answerOption(opt: DecisionOption) {
    if (!activeDecision) return;
    const remaining = Math.max(0, count - 1);
    const remainingNote = remaining > 0 ? ` ${L.waiting(remaining)}.` : "";
    setAnnouncement(`${opt.title} chosen.${remainingNote}`);
    setDrafts((prev) => {
      if (!(activeDecision.id in prev)) return prev;
      const next = { ...prev };
      delete next[activeDecision.id];
      return next;
    });
    if (remaining > 0) pendingFocusRef.current = "option";

    if (activeDecision.kind === "approval") {
      onDecide?.(activeDecision.id, opt.id === "decline" ? "decline" : "approve");
    } else {
      onDecide?.(activeDecision.id, { option: opt.id });
    }
  }

  function answerOwn() {
    if (!activeDecision) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    const remaining = Math.max(0, count - 1);
    const remainingNote = remaining > 0 ? ` ${L.waiting(remaining)}.` : "";
    setAnnouncement(`“${trimmed}” sent.${remainingNote}`);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[activeDecision.id];
      return next;
    });
    if (remaining > 0) pendingFocusRef.current = "option";
    onDecide?.(activeDecision.id, { text: trimmed });
  }

  function foldCard() {
    if (!activeDecision) return;
    setFolded(true);
    pendingFocusRef.current = "show";
    setAnnouncement(`Folded. ${L.waiting(count)}.`);
    onLater?.(activeDecision.id);
  }

  function unfoldCard() {
    setFolded(false);
    pendingFocusRef.current = "option";
  }

  function goPage(delta: number) {
    if (count <= 1) return;
    setPageIdx((i) => (i + delta + count) % count);
  }

  function focusRow(idx: number) {
    setSelectedIdx(idx);
    optionRefs.current[idx]?.focus();
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isEmpty || folded) return;
    const target = event.target as HTMLElement;
    const inInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA";

    if (event.key === "Escape") {
      event.preventDefault();
      foldCard();
      return;
    }

    // Number shortcuts 1–5 (when not typing inside the custom field)
    if (!inInput && !event.metaKey && !event.ctrlKey && !event.altKey && /^[1-9]$/.test(event.key)) {
      const num = Number(event.key);
      if (num >= 1 && num <= rowOptions.length) {
        event.preventDefault();
        answerOption(rowOptions[num - 1]);
      } else if (num === ownNumber) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }
  }

  function handleOptionKeyDown(idx: number, event: KeyboardEvent<HTMLButtonElement>) {
    const isPick = kind === "pick";
    if (event.key === "ArrowDown" || (isPick && event.key === "ArrowRight")) {
      event.preventDefault();
      if (idx < rowOptions.length - 1) {
        focusRow(idx + 1);
      } else if (event.key === "ArrowDown") {
        inputRef.current?.focus();
      } else {
        focusRow(0);
      }
    } else if (event.key === "ArrowUp" || (isPick && event.key === "ArrowLeft")) {
      event.preventDefault();
      if (idx > 0) {
        focusRow(idx - 1);
      } else {
        focusRow(rowOptions.length - 1);
      }
    } else if (event.key === "Home") {
      event.preventDefault();
      focusRow(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusRow(rowOptions.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      answerOption(rowOptions[idx]);
    }
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowUp" && draft.length === 0 && rowOptions.length > 0) {
      event.preventDefault();
      focusRow(rowOptions.length - 1);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      answerOwn();
    }
  }

  const questionId = `${uid}-q`;
  optionRefs.current = [];

  return (
    <>
      <style href="ui-decision-card-clean" precedence="default">
        {css}
      </style>
      <div
        ref={rootRef}
        className={["ui-dcc", className].filter(Boolean).join(" ")}
        data-mode={mode}
        onFocusCapture={() => {
          hadFocusInsideRef.current = true;
        }}
        onBlurCapture={(e) => {
          if (!rootRef.current?.contains(e.relatedTarget as Node | null)) {
            hadFocusInsideRef.current = false;
          }
        }}
        onKeyDown={handleCardKeyDown}
      >
        <span className="ui-dcc__sr" aria-live="polite">
          {announcement}
        </span>

        <div className="ui-dcc__wrap" data-mode={mode}>
          <div className="ui-dcc__inner">
            {folded && !isEmpty ? (
              <div
                className="ui-dcc__box ui-dcc__box--min"
                role="group"
                aria-label={L.waiting(count)}
                data-pulse={pulsing ? "true" : undefined}
              >
                <div className="ui-dcc__head">
                  <span className="ui-dcc__badge">{L.needsYou}</span>
                  <span className="ui-dcc__task">{L.waiting(count)}</span>
                  <button
                    ref={showBtnRef}
                    type="button"
                    className="ui-dcc__link"
                    onClick={unfoldCard}
                  >
                    {L.show}
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="ui-dcc__box"
                role="group"
                aria-labelledby={questionId}
                data-pulse={pulsing ? "true" : undefined}
              >
                <div className="ui-dcc__head">
                  <span className="ui-dcc__badge">{L.needsYou}</span>
                  <span className="ui-dcc__task" title={displayDecision.task}>
                    {displayDecision.task ?? ""}
                  </span>
                  {count > 1 && (
                    <div className="ui-dcc__pager" aria-label="Decision navigation">
                      <button
                        type="button"
                        className="ui-dcc__page"
                        aria-label={L.prev}
                        onClick={() => goPage(-1)}
                      >
                        <ChevronLeftIcon />
                      </button>
                      <span className="ui-dcc__count">{L.of(safePageIdx + 1, count)}</span>
                      <button
                        type="button"
                        className="ui-dcc__page"
                        aria-label={L.next}
                        onClick={() => goPage(1)}
                      >
                        <ChevronRightIcon />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="ui-dcc__link"
                    aria-keyshortcuts="Escape"
                    onClick={foldCard}
                  >
                    {L.later}
                  </button>
                </div>

                <div key={displayDecision.id} className="ui-dcc__body">
                  <div id={questionId} className="ui-dcc__q">
                    {displayDecision.question}
                  </div>

                  {kind === "approval" && displayDecision.facts && displayDecision.facts.length > 0 && (
                    <dl className="ui-dcc__facts">
                      {displayDecision.facts.map((fact) => (
                        <div key={fact.label} className="ui-dcc__fact">
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {kind === "pick" ? (
                    <div
                      className="ui-dcc__tiles"
                      role="listbox"
                      aria-labelledby={questionId}
                      style={{ "--ui-dcc-cols": tileCols } as CSSProperties}
                    >
                      {rowOptions.map((opt, idx) => {
                        const selected = idx === selectedIdx;
                        return (
                          <button
                            key={opt.id}
                            ref={(el) => {
                              optionRefs.current[idx] = el;
                            }}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            aria-keyshortcuts={String(idx + 1)}
                            tabIndex={selected ? 0 : -1}
                            className="ui-dcc__tile"
                            onFocus={() => setSelectedIdx(idx)}
                            onClick={() => answerOption(opt)}
                            onKeyDown={(e) => handleOptionKeyDown(idx, e)}
                          >
                            <div className="ui-dcc__frame" aria-hidden="true">
                              {opt.preview ?? <WirePreview blocks={opt.blocks} />}
                              {opt.recommended && (
                                <span className="ui-dcc__tag ui-dcc__tag--tile">{L.recommended}</span>
                              )}
                            </div>
                            <div className="ui-dcc__row">
                              <span className="ui-dcc__key" aria-hidden="true">
                                {idx + 1}
                              </span>
                              <span className="ui-dcc__copy">
                                <span className="ui-dcc__title">{opt.title}</span>
                                {opt.summary && <span className="ui-dcc__summary">{opt.summary}</span>}
                              </span>
                              {opt.recommended && (
                                <span className="ui-dcc__tag ui-dcc__tag--row">{L.recommended}</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="ui-dcc__list" role="listbox" aria-labelledby={questionId}>
                      {rowOptions.map((opt, idx) => {
                        const selected = idx === selectedIdx;
                        return (
                          <button
                            key={opt.id}
                            ref={(el) => {
                              optionRefs.current[idx] = el;
                            }}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            aria-keyshortcuts={String(idx + 1)}
                            tabIndex={selected ? 0 : -1}
                            className="ui-dcc__opt"
                            onFocus={() => setSelectedIdx(idx)}
                            onClick={() => answerOption(opt)}
                            onKeyDown={(e) => handleOptionKeyDown(idx, e)}
                          >
                            <span className="ui-dcc__row">
                              <span className="ui-dcc__key" aria-hidden="true">
                                {idx + 1}
                              </span>
                              <span className="ui-dcc__copy">
                                <span className="ui-dcc__title">{opt.title}</span>
                                {opt.summary && <span className="ui-dcc__summary">{opt.summary}</span>}
                              </span>
                              {opt.recommended && <span className="ui-dcc__tag">{L.recommended}</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className="ui-dcc__own"
                    onClick={() => inputRef.current?.focus()}
                  >
                    <span className="ui-dcc__key" aria-hidden="true">
                      {ownNumber}
                    </span>
                    <input
                      ref={inputRef}
                      type="text"
                      className="ui-dcc__input"
                      aria-label={L.own}
                      aria-keyshortcuts={String(ownNumber)}
                      placeholder={L.own}
                      value={draft}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [displayDecision.id]: e.target.value }))
                      }
                      onKeyDown={handleInputKeyDown}
                    />
                    <button
                      type="button"
                      className="ui-dcc__send"
                      aria-label={L.send}
                      aria-disabled={!canSendOwn}
                      tabIndex={canSendOwn ? 0 : -1}
                      data-shown={canSendOwn ? "true" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        answerOwn();
                      }}
                    >
                      <ArrowUpIcon />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Built-in Wireframe Preview & Hugeicons Free (MIT) Icons ---------- */

function WirePreview({ blocks }: { blocks?: WireBlock[] }) {
  const items: WireBlock[] = blocks ?? [
    { x: 16, y: 18, w: 52, h: 6, rx: 3, tone: "ink" },
    { x: 16, y: 30, w: 88, h: 5, rx: 2.5, tone: "mid" },
    { x: 16, y: 40, w: 72, h: 5, rx: 2.5, tone: "soft" },
    { x: 16, y: 54, w: 34, h: 12, rx: 4, tone: "mid" },
  ];
  return (
    <svg className="ui-dcc__wire" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid meet" fill="none">
      <rect className="ui-dcc__wire-page" x="0.5" y="0.5" width="119" height="79" rx="6" />
      {items.map((b, i) => (
        <rect
          key={i}
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          rx={b.rx ?? 3}
          data-tone={b.tone ?? "soft"}
        />
      ))}
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 6C15 6 9 10.42 9 12C9 13.58 15 18 15 18" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6C9 6 15 10.42 15 12C15 13.58 9 18 9 18" />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5.5V19" />
      <path d="M18 11C18 11 13.58 5 12 5C10.42 5 6 11 6 11" />
    </svg>
  );
}

/* ---------- Embedded Styles (Clean) ---------- */

const css = `
.ui-dcc {
  --ui-dcc-card: var(--aui-surface, #ffffff);
  --ui-dcc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-dcc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-dcc-muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --ui-dcc-faint: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --ui-dcc-line: var(--aui-border, rgba(0, 0, 0, 0.06));
  --ui-dcc-fill: var(--aui-subtle, rgba(0, 0, 0, 0.05));
  --ui-dcc-well: var(--aui-subtle, rgba(0, 0, 0, 0.025));
  --ui-dcc-pulse: rgba(0, 0, 0, 0.045);
  --ui-dcc-wait-bg: #ff9c0029;
  --ui-dcc-wait-fg: var(--aui-warning, #b25e00);
  --ui-dcc-wire-ink: rgba(0, 0, 0, 0.42);
  --ui-dcc-wire-mid: rgba(0, 0, 0, 0.16);
  --ui-dcc-wire-soft: rgba(0, 0, 0, 0.07);
  --ui-dcc-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-dcc-solid: var(--aui-primary, rgba(0, 0, 0, 0.88));
  --ui-dcc-on-solid: var(--aui-on-primary, #fcfcfc);
  --ui-dcc-placeholder: var(--aui-placeholder, rgba(0, 0, 0, 0.36));
  --ui-dcc-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-dcc-float: 0 0 0 0.5px rgba(0, 0, 0, 0.07), 0 1px 2px rgba(0, 0, 0, 0.05), 0 10px 28px -12px rgba(0, 0, 0, 0.16);
  --ui-dcc-ease: cubic-bezier(0.23, 1, 0.32, 1);

  width: 100%;
  container: ui-dcc / inline-size;
  font-family: var(--aui-font, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dcc-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-dcc {
  --ui-dcc-card: #1c1c1f;
  --ui-dcc-ink: rgba(255, 255, 255, 0.9);
  --ui-dcc-text: rgba(255, 255, 255, 0.62);
  --ui-dcc-muted: rgba(255, 255, 255, 0.45);
  --ui-dcc-faint: rgba(255, 255, 255, 0.28);
  --ui-dcc-line: rgba(255, 255, 255, 0.08);
  --ui-dcc-fill: rgba(255, 255, 255, 0.07);
  --ui-dcc-well: rgba(255, 255, 255, 0.035);
  --ui-dcc-wait-bg: #fb6a0025;
  --ui-dcc-wait-fg: #ffb35c;
  --ui-dcc-wire-ink: rgba(255, 255, 255, 0.5);
  --ui-dcc-wire-mid: rgba(255, 255, 255, 0.2);
  --ui-dcc-wire-soft: rgba(255, 255, 255, 0.08);
  --ui-dcc-focus: rgba(77, 141, 255, 0.8);
  --ui-dcc-solid: rgba(255, 255, 255, 0.92);
  --ui-dcc-on-solid: #141416;
  --ui-dcc-placeholder: rgba(255, 255, 255, 0.32);
  --ui-dcc-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.4);
  --ui-dcc-float: 0 0 0 0.5px rgba(255, 255, 255, 0.12), 0 12px 28px -10px rgba(0, 0, 0, 0.6);
}

.ui-dcc *,
.ui-dcc *::before,
.ui-dcc *::after {
  box-sizing: border-box;
}
.ui-dcc button,
.ui-dcc input {
  font: inherit;
}

.ui-dcc__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ui-dcc__wrap {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 420ms var(--ui-dcc-ease), opacity 260ms ease;
}
.ui-dcc__wrap[data-mode="none"] {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}
.ui-dcc__inner {
  min-height: 0;
  overflow: visible;
  margin: -8px;
  padding: 8px;
}
.ui-dcc__wrap[data-mode="none"] .ui-dcc__inner {
  overflow: hidden;
  margin: 0;
  padding: 0;
}

.ui-dcc__box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border-radius: calc(var(--aui-radius-lg, 10px) + 4px);
  background: var(--ui-dcc-card);
  box-shadow: var(--ui-dcc-float);
  animation: ui-dcc-in 260ms ease both;
  transition: background-color 400ms ease;
}
.ui-dcc__box[data-pulse="true"] {
  background: color-mix(in srgb, var(--ui-dcc-card), #808080 9%);
}

@keyframes ui-dcc-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.ui-dcc__head {
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 2px 0 6px;
  gap: 8px;
  min-width: 0;
}
.ui-dcc__badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ui-dcc-wait-bg);
  color: var(--ui-dcc-wait-fg);
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.ui-dcc__task {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 20px;
  color: var(--ui-dcc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dcc__pager {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--ui-dcc-muted);
}
.ui-dcc__page {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-dcc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-dcc__page:hover {
  background: var(--ui-dcc-fill);
  color: var(--ui-dcc-ink);
}
.ui-dcc__count {
  min-width: 6ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
  color: var(--ui-dcc-muted);
  font-size: 12px;
}
.ui-dcc__link {
  flex: none;
  height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-dcc-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-dcc__link:hover {
  background: var(--ui-dcc-fill);
  color: var(--ui-dcc-ink);
}

.ui-dcc__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  animation: ui-dcc-fade 220ms ease both;
}
@keyframes ui-dcc-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.ui-dcc__q {
  padding: 4px 6px 2px;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-dcc-ink);
}

/* Facts (Approval) */
.ui-dcc__facts {
  display: grid;
  grid-template-columns: minmax(56px, max-content) minmax(0, 1fr);
  gap: 2px 12px;
  margin: 0;
  padding: 2px 6px 4px;
}
.ui-dcc__fact {
  display: contents;
}
.ui-dcc__facts dt {
  margin: 0;
  max-width: 112px;
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dcc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dcc__facts dd {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dcc-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Option List */
.ui-dcc__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
}
.ui-dcc__opt {
  width: 100%;
  min-height: 36px;
  padding: 4px 8px 4px 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-dcc-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}
.ui-dcc__opt:hover,
.ui-dcc__list:focus-within .ui-dcc__opt[aria-selected="true"] {
  background: var(--ui-dcc-fill);
}
.ui-dcc__row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ui-dcc__key {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--ui-dcc-fill);
  color: var(--ui-dcc-muted);
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
  transition: background-color 140ms ease, box-shadow 140ms ease, color 140ms ease;
}
.ui-dcc__opt:hover .ui-dcc__key,
.ui-dcc__list:focus-within .ui-dcc__opt[aria-selected="true"] .ui-dcc__key,
.ui-dcc__tile:hover .ui-dcc__key,
.ui-dcc__tiles:focus-within .ui-dcc__tile[aria-selected="true"] .ui-dcc__key {
  background: var(--ui-dcc-card);
  box-shadow: var(--ui-dcc-shadow);
  color: var(--ui-dcc-ink);
}
.ui-dcc__copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.ui-dcc__title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-dcc-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ui-dcc__summary {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-dcc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dcc__tag {
  flex: none;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ui-dcc-fill);
  color: var(--ui-dcc-text);
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
  transition: background-color 140ms ease, box-shadow 140ms ease;
}
.ui-dcc__opt:hover .ui-dcc__tag,
.ui-dcc__list:focus-within .ui-dcc__opt[aria-selected="true"] .ui-dcc__tag {
  background: var(--ui-dcc-card);
  box-shadow: var(--ui-dcc-shadow);
}

/* Preview Tiles (Pick) */
.ui-dcc__tiles {
  display: grid;
  grid-template-columns: repeat(var(--ui-dcc-cols, 3), minmax(0, 1fr));
  gap: 4px;
}
.ui-dcc__tile {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ui-dcc-ink);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: background-color 140ms ease;
}
.ui-dcc__tile:hover,
.ui-dcc__tiles:focus-within .ui-dcc__tile[aria-selected="true"] {
  background: var(--ui-dcc-fill);
}
.ui-dcc__frame {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  padding: 6px;
  border-radius: 7px;
  background: var(--ui-dcc-well);
  box-shadow: inset 0 0 0 1px var(--ui-dcc-line);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.ui-dcc__tag--tile {
  position: absolute;
  top: 6px;
  right: 6px;
  background: var(--ui-dcc-card);
  box-shadow: var(--ui-dcc-shadow);
}
.ui-dcc__tag--row {
  display: none;
}
.ui-dcc__tile .ui-dcc__row {
  align-items: flex-start;
  gap: 8px;
  padding: 0 2px 2px;
}
.ui-dcc__tile .ui-dcc__key {
  width: 20px;
  height: 20px;
  font-size: 11px;
}
.ui-dcc__wire {
  width: 100%;
  height: 100%;
  display: block;
}
.ui-dcc__wire-page {
  fill: var(--ui-dcc-card);
}
.ui-dcc__wire [data-tone="ink"] { fill: var(--ui-dcc-wire-ink); }
.ui-dcc__wire [data-tone="mid"] { fill: var(--ui-dcc-wire-mid); }
.ui-dcc__wire [data-tone="soft"] { fill: var(--ui-dcc-wire-soft); }

/* Custom Input Row */
.ui-dcc__own {
  display: flex;
  align-items: center;
  min-height: 36px;
  padding: 4px 6px;
  gap: 10px;
  border-radius: 8px;
  cursor: text;
  transition: background-color 140ms ease, box-shadow 140ms ease;
}
.ui-dcc__own:hover {
  background: var(--ui-dcc-well);
}
.ui-dcc__own:focus-within {
  background: var(--ui-dcc-well);
  box-shadow: inset 0 0 0 1px var(--ui-dcc-line);
}
.ui-dcc__own:focus-within .ui-dcc__key {
  background: var(--ui-dcc-card);
  box-shadow: var(--ui-dcc-shadow);
  color: var(--ui-dcc-ink);
}
.ui-dcc__input {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ui-dcc-ink);
  font-size: 13px;
  line-height: 20px;
  outline: none;
  box-shadow: none;
}
.ui-dcc input:focus,
.ui-dcc input:focus-visible,
.ui-dcc__input:focus,
.ui-dcc__input:focus-visible {
  outline: none;
  box-shadow: none;
}
.ui-dcc__input::placeholder {
  color: var(--ui-dcc-placeholder);
}
.ui-dcc__send {
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--ui-dcc-solid);
  color: var(--ui-dcc-on-solid);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transform: scale(0.8);
  pointer-events: none;
  transition: opacity 150ms ease, transform 150ms var(--ui-dcc-ease);
}
.ui-dcc__send[data-shown="true"] {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}
.ui-dcc__send[data-shown="true"]:active {
  transform: scale(0.92);
}

/* Keyboard Focus Rings (only on keyboard, never on custom text input) */
.ui-dcc__page:focus-visible,
.ui-dcc__link:focus-visible,
.ui-dcc__opt:focus-visible,
.ui-dcc__tile:focus-visible,
.ui-dcc__send:focus-visible {
  outline: 2px solid var(--ui-dcc-focus);
  outline-offset: 1px;
}

/* Container Responsive: below 420px tiles turn into rows */
@container ui-dcc (max-width: 420px) {
  .ui-dcc__tiles {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .ui-dcc__tile {
    padding: 4px 8px 4px 6px;
    border-radius: 8px;
  }
  .ui-dcc__frame {
    display: none;
  }
  .ui-dcc__tile .ui-dcc__row {
    align-items: center;
    gap: 10px;
    padding: 0;
    min-height: 28px;
  }
  .ui-dcc__tile .ui-dcc__key {
    width: 22px;
    height: 22px;
    font-size: 12px;
  }
  .ui-dcc__tag--tile {
    display: none;
  }
  .ui-dcc__tag--row {
    display: inline-flex;
  }
}

/* Touch hit targets */
@media (pointer: coarse) {
  .ui-dcc__opt,
  .ui-dcc__own {
    min-height: 44px;
  }
  .ui-dcc__page,
  .ui-dcc__link {
    position: relative;
    height: 32px;
  }
  .ui-dcc__page {
    width: 32px;
  }
  .ui-dcc__page::after,
  .ui-dcc__link::after {
    content: "";
    position: absolute;
    inset: -4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-dcc__wrap,
  .ui-dcc__box,
  .ui-dcc__body,
  .ui-dcc__send {
    animation: none;
    transition-duration: 1ms !important;
  }
}
`;
