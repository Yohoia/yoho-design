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
 * Decision Card (Classic) – an agent's question, asked right above the chat composer
 * inside a tactile two-layer gray tray + white card, with numbered options, Approve / Decline,
 * preview tiles and a row for your own words, in a single self-contained file.
 * Classic style: header sits in the outer tray bezel above the elevated white body card,
 * with crisp neutral hex tokens, full keyboard shortcuts (1–5, arrows, Home/End, Enter/Space, Esc),
 * smooth fold/collapse motion, dark mode, and reduced-motion support.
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
  const uid = "ui-dc-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const L: DecisionCardLabels = { ...DEFAULT_LABELS, ...labels };

  const [pageIdx, setPageIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(() => defaultSelectedIndex(decisions[0], L));
  const [folded, setFolded] = useState(defaultFolded);
  const [pulsing, setPulsing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");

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

  const currentId = activeDecision?.id;
  useEffect(() => {
    setSelectedIdx(defaultSelectedIndex(activeDecision, L));
  }, [currentId]);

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
        <style href="ui-decision-card" precedence="default">
          {css}
        </style>
        <div
          ref={rootRef}
          className={["ui-dc", className].filter(Boolean).join(" ")}
          data-mode="none"
        >
          <span className="ui-dc__sr" aria-live="polite">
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
      <style href="ui-decision-card" precedence="default">
        {css}
      </style>
      <div
        ref={rootRef}
        className={["ui-dc", className].filter(Boolean).join(" ")}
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
        <span className="ui-dc__sr" aria-live="polite">
          {announcement}
        </span>

        <div className="ui-dc__wrap" data-mode={mode}>
          <div className="ui-dc__inner">
            {folded && !isEmpty ? (
              <div
                className="ui-dc__box ui-dc__box--min"
                role="group"
                aria-label={L.waiting(count)}
                data-pulse={pulsing ? "true" : undefined}
              >
                <div className="ui-dc__head">
                  <span className="ui-dc__badge">{L.needsYou}</span>
                  <span className="ui-dc__task">{L.waiting(count)}</span>
                  <button
                    ref={showBtnRef}
                    type="button"
                    className="ui-dc__link"
                    onClick={unfoldCard}
                  >
                    {L.show}
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="ui-dc__box"
                role="group"
                aria-labelledby={questionId}
                data-pulse={pulsing ? "true" : undefined}
              >
                <div className="ui-dc__head">
                  <span className="ui-dc__badge">{L.needsYou}</span>
                  <span className="ui-dc__task" title={displayDecision.task}>
                    {displayDecision.task ?? ""}
                  </span>
                  {count > 1 && (
                    <div className="ui-dc__pager" aria-label="Decision navigation">
                      <button
                        type="button"
                        className="ui-dc__page"
                        aria-label={L.prev}
                        onClick={() => goPage(-1)}
                      >
                        <ChevronLeftIcon />
                      </button>
                      <span className="ui-dc__count">{L.of(safePageIdx + 1, count)}</span>
                      <button
                        type="button"
                        className="ui-dc__page"
                        aria-label={L.next}
                        onClick={() => goPage(1)}
                      >
                        <ChevronRightIcon />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="ui-dc__link"
                    aria-keyshortcuts="Escape"
                    onClick={foldCard}
                  >
                    {L.later}
                  </button>
                </div>

                <div key={displayDecision.id} className="ui-dc__body">
                  <div id={questionId} className="ui-dc__q">
                    {displayDecision.question}
                  </div>

                  {kind === "approval" && displayDecision.facts && displayDecision.facts.length > 0 && (
                    <dl className="ui-dc__facts">
                      {displayDecision.facts.map((fact) => (
                        <div key={fact.label} className="ui-dc__fact">
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {kind === "pick" ? (
                    <div
                      className="ui-dc__tiles"
                      role="listbox"
                      aria-labelledby={questionId}
                      style={{ "--ui-dc-cols": tileCols } as CSSProperties}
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
                            className="ui-dc__tile"
                            onFocus={() => setSelectedIdx(idx)}
                            onClick={() => answerOption(opt)}
                            onKeyDown={(e) => handleOptionKeyDown(idx, e)}
                          >
                            <div className="ui-dc__frame" aria-hidden="true">
                              {opt.preview ?? <WirePreview blocks={opt.blocks} />}
                              {opt.recommended && (
                                <span className="ui-dc__tag ui-dc__tag--tile">{L.recommended}</span>
                              )}
                            </div>
                            <div className="ui-dc__row">
                              <span className="ui-dc__key" aria-hidden="true">
                                {idx + 1}
                              </span>
                              <span className="ui-dc__copy">
                                <span className="ui-dc__title">{opt.title}</span>
                                {opt.summary && <span className="ui-dc__summary">{opt.summary}</span>}
                              </span>
                              {opt.recommended && (
                                <span className="ui-dc__tag ui-dc__tag--row">{L.recommended}</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="ui-dc__list" role="listbox" aria-labelledby={questionId}>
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
                            className="ui-dc__opt"
                            onFocus={() => setSelectedIdx(idx)}
                            onClick={() => answerOption(opt)}
                            onKeyDown={(e) => handleOptionKeyDown(idx, e)}
                          >
                            <span className="ui-dc__row">
                              <span className="ui-dc__key" aria-hidden="true">
                                {idx + 1}
                              </span>
                              <span className="ui-dc__copy">
                                <span className="ui-dc__title">{opt.title}</span>
                                {opt.summary && <span className="ui-dc__summary">{opt.summary}</span>}
                              </span>
                              {opt.recommended && <span className="ui-dc__tag">{L.recommended}</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className="ui-dc__own"
                    onClick={() => inputRef.current?.focus()}
                  >
                    <span className="ui-dc__key" aria-hidden="true">
                      {ownNumber}
                    </span>
                    <input
                      ref={inputRef}
                      type="text"
                      className="ui-dc__input"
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
                      className="ui-dc__send"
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
    <svg className="ui-dc__wire" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid meet" fill="none">
      <rect className="ui-dc__wire-page" x="0.5" y="0.5" width="119" height="79" rx="6" />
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

/* ---------- Embedded Styles (Classic — tactile two-layer tray + white card) ---------- */

const css = `
.ui-dc {
  --ui-dc-tray: #f0f0f0;
  --ui-dc-tray-pulse: #e4e4e4;
  --ui-dc-card: var(--aui-surface, #ffffff);
  --ui-dc-ink: var(--aui-ink, #171717);
  --ui-dc-text: #6b6b6b;
  --ui-dc-muted: #8a8a8a;
  --ui-dc-line: #ececec;
  --ui-dc-fill: #f2f2f2;
  --ui-dc-well: #f7f7f7;
  --ui-dc-wait-bg: #fff1e0;
  --ui-dc-wait-fg: #b25e00;
  --ui-dc-wire-ink: rgba(23, 23, 23, 0.42);
  --ui-dc-wire-mid: rgba(23, 23, 23, 0.16);
  --ui-dc-wire-soft: rgba(23, 23, 23, 0.08);
  --ui-dc-focus: var(--aui-focus, #1d93d2);
  --ui-dc-solid: var(--aui-primary, #171717);
  --ui-dc-on-solid: var(--aui-on-primary, #ffffff);
  --ui-dc-placeholder: #a3a3a3;
  --ui-dc-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.05);
  --ui-dc-ease: cubic-bezier(0.23, 1, 0.32, 1);

  width: 100%;
  container: ui-dc / inline-size;
  font-family: var(--aui-font, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dc-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-dc {
  --ui-dc-tray: #19191c;
  --ui-dc-tray-pulse: #26262a;
  --ui-dc-card: #232326;
  --ui-dc-ink: #ededed;
  --ui-dc-text: #a1a1aa;
  --ui-dc-muted: #7e7e86;
  --ui-dc-line: #2f2f34;
  --ui-dc-fill: #2c2c31;
  --ui-dc-well: #1e1e21;
  --ui-dc-wait-bg: #3a2712;
  --ui-dc-wait-fg: #ffb35c;
  --ui-dc-wire-ink: rgba(255, 255, 255, 0.5);
  --ui-dc-wire-mid: rgba(255, 255, 255, 0.2);
  --ui-dc-wire-soft: rgba(255, 255, 255, 0.09);
  --ui-dc-focus: rgba(77, 141, 255, 0.8);
  --ui-dc-solid: #ededed;
  --ui-dc-on-solid: #141416;
  --ui-dc-placeholder: rgba(255, 255, 255, 0.34);
  --ui-dc-shadow: 0 0 0 1px rgba(255, 255, 255, 0.1), 0 1px 2px rgba(0, 0, 0, 0.45);
}

.ui-dc *,
.ui-dc *::before,
.ui-dc *::after {
  box-sizing: border-box;
}
.ui-dc button,
.ui-dc input {
  font: inherit;
}

.ui-dc__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ui-dc__wrap {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 420ms var(--ui-dc-ease), opacity 260ms ease;
}
.ui-dc__wrap[data-mode="none"] {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}
.ui-dc__inner {
  min-height: 0;
  overflow: visible;
  margin: -8px;
  padding: 8px;
}
.ui-dc__wrap[data-mode="none"] .ui-dc__inner {
  overflow: hidden;
  margin: 0;
  padding: 0;
}

.ui-dc__box {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 4px;
  border-radius: calc(var(--aui-radius-lg, 16px) + 2px);
  background: var(--ui-dc-tray);
  animation: ui-dc-in 260ms ease both;
  transition: background-color 400ms ease;
}
.ui-dc__box[data-pulse="true"] {
  background: var(--ui-dc-tray-pulse);
}

@keyframes ui-dc-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.ui-dc__head {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 4px 0 8px;
  gap: 8px;
  min-width: 0;
}
.ui-dc__badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ui-dc-wait-bg);
  color: var(--ui-dc-wait-fg);
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.ui-dc__task {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 20px;
  color: var(--ui-dc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dc__pager {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--ui-dc-muted);
}
.ui-dc__page {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-dc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-dc__page:hover {
  background: var(--ui-dc-card);
  color: var(--ui-dc-ink);
}
.ui-dc__count {
  min-width: 6ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
  color: var(--ui-dc-muted);
  font-size: 12px;
}
.ui-dc__link {
  flex: none;
  height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-dc-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-dc__link:hover {
  background: var(--ui-dc-card);
  color: var(--ui-dc-ink);
}

.ui-dc__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border-radius: calc(var(--aui-radius-lg, 16px) - 2px);
  background: var(--ui-dc-card);
  box-shadow: 0 0 0 1px var(--ui-dc-line), 0 1px 2px rgba(0, 0, 0, 0.04);
  animation: ui-dc-fade 220ms ease both;
}
@keyframes ui-dc-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.ui-dc__q {
  padding: 4px 6px 2px;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-dc-ink);
}

/* Facts (Approval) */
.ui-dc__facts {
  display: grid;
  grid-template-columns: minmax(56px, max-content) minmax(0, 1fr);
  gap: 2px 12px;
  margin: 0;
  padding: 2px 6px 4px;
}
.ui-dc__fact {
  display: contents;
}
.ui-dc__facts dt {
  margin: 0;
  max-width: 112px;
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dc__facts dd {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-dc-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Option List */
.ui-dc__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
}
.ui-dc__opt {
  width: 100%;
  min-height: 36px;
  padding: 4px 8px 4px 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-dc-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease;
}
.ui-dc__opt:hover,
.ui-dc__list:focus-within .ui-dc__opt[aria-selected="true"] {
  background: var(--ui-dc-fill);
}
.ui-dc__row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ui-dc__key {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--ui-dc-fill);
  color: var(--ui-dc-muted);
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
  transition: background-color 140ms ease, box-shadow 140ms ease, color 140ms ease;
}
.ui-dc__opt:hover .ui-dc__key,
.ui-dc__list:focus-within .ui-dc__opt[aria-selected="true"] .ui-dc__key,
.ui-dc__tile:hover .ui-dc__key,
.ui-dc__tiles:focus-within .ui-dc__tile[aria-selected="true"] .ui-dc__key {
  background: var(--ui-dc-card);
  box-shadow: var(--ui-dc-shadow);
  color: var(--ui-dc-ink);
}
.ui-dc__copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.ui-dc__title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--ui-dc-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ui-dc__summary {
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-dc-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-dc__tag {
  flex: none;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ui-dc-fill);
  color: var(--ui-dc-text);
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
  transition: background-color 140ms ease, box-shadow 140ms ease;
}
.ui-dc__opt:hover .ui-dc__tag,
.ui-dc__list:focus-within .ui-dc__opt[aria-selected="true"] .ui-dc__tag {
  background: var(--ui-dc-card);
  box-shadow: var(--ui-dc-shadow);
}

/* Preview Tiles (Pick) */
.ui-dc__tiles {
  display: grid;
  grid-template-columns: repeat(var(--ui-dc-cols, 3), minmax(0, 1fr));
  gap: 4px;
}
.ui-dc__tile {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ui-dc-ink);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: background-color 140ms ease;
}
.ui-dc__tile:hover,
.ui-dc__tiles:focus-within .ui-dc__tile[aria-selected="true"] {
  background: var(--ui-dc-fill);
}
.ui-dc__frame {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  padding: 6px;
  border-radius: 7px;
  background: var(--ui-dc-well);
  box-shadow: inset 0 0 0 1px var(--ui-dc-line);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.ui-dc__tag--tile {
  position: absolute;
  top: 6px;
  right: 6px;
  background: var(--ui-dc-card);
  box-shadow: var(--ui-dc-shadow);
}
.ui-dc__tag--row {
  display: none;
}
.ui-dc__tile .ui-dc__row {
  align-items: flex-start;
  gap: 8px;
  padding: 0 2px 2px;
}
.ui-dc__tile .ui-dc__key {
  width: 20px;
  height: 20px;
  font-size: 11px;
}
.ui-dc__wire {
  width: 100%;
  height: 100%;
  display: block;
}
.ui-dc__wire-page {
  fill: var(--ui-dc-card);
}
.ui-dc__wire [data-tone="ink"] { fill: var(--ui-dc-wire-ink); }
.ui-dc__wire [data-tone="mid"] { fill: var(--ui-dc-wire-mid); }
.ui-dc__wire [data-tone="soft"] { fill: var(--ui-dc-wire-soft); }

/* Custom Input Row */
.ui-dc__own {
  display: flex;
  align-items: center;
  min-height: 36px;
  padding: 4px 6px;
  gap: 10px;
  border-radius: 8px;
  cursor: text;
  transition: background-color 140ms ease, box-shadow 140ms ease;
}
.ui-dc__own:hover {
  background: var(--ui-dc-well);
}
.ui-dc__own:focus-within {
  background: var(--ui-dc-well);
  box-shadow: inset 0 0 0 1px var(--ui-dc-line);
}
.ui-dc__own:focus-within .ui-dc__key {
  background: var(--ui-dc-card);
  box-shadow: var(--ui-dc-shadow);
  color: var(--ui-dc-ink);
}
.ui-dc__input {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ui-dc-ink);
  font-size: 13px;
  line-height: 20px;
  outline: none;
  box-shadow: none;
}
.ui-dc input:focus,
.ui-dc input:focus-visible,
.ui-dc__input:focus,
.ui-dc__input:focus-visible {
  outline: none;
  box-shadow: none;
}
.ui-dc__input::placeholder {
  color: var(--ui-dc-placeholder);
}
.ui-dc__send {
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--ui-dc-solid);
  color: var(--ui-dc-on-solid);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transform: scale(0.8);
  pointer-events: none;
  transition: opacity 150ms ease, transform 150ms var(--ui-dc-ease);
}
.ui-dc__send[data-shown="true"] {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}
.ui-dc__send[data-shown="true"]:active {
  transform: scale(0.92);
}

.ui-dc__page:focus-visible,
.ui-dc__link:focus-visible,
.ui-dc__opt:focus-visible,
.ui-dc__tile:focus-visible,
.ui-dc__send:focus-visible {
  outline: 2px solid var(--ui-dc-focus);
  outline-offset: 1px;
}

@container ui-dc (max-width: 420px) {
  .ui-dc__tiles {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .ui-dc__tile {
    padding: 4px 8px 4px 6px;
    border-radius: 8px;
  }
  .ui-dc__frame {
    display: none;
  }
  .ui-dc__tile .ui-dc__row {
    align-items: center;
    gap: 10px;
    padding: 0;
    min-height: 28px;
  }
  .ui-dc__tile .ui-dc__key {
    width: 22px;
    height: 22px;
    font-size: 12px;
  }
  .ui-dc__tag--tile {
    display: none;
  }
  .ui-dc__tag--row {
    display: inline-flex;
  }
}

@media (pointer: coarse) {
  .ui-dc__opt,
  .ui-dc__own {
    min-height: 44px;
  }
  .ui-dc__page,
  .ui-dc__link {
    position: relative;
    height: 32px;
  }
  .ui-dc__page {
    width: 32px;
  }
  .ui-dc__page::after,
  .ui-dc__link::after {
    content: "";
    position: absolute;
    inset: -4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-dc__wrap,
  .ui-dc__box,
  .ui-dc__body,
  .ui-dc__send {
    animation: none;
    transition-duration: 1ms !important;
  }
}
`;
