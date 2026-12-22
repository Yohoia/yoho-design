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
 * Agent Group (Classic) – a lead agent and its subagents as a small pill of logos that unfolds
 * into the group card via a shared morph animation, showing what each subagent was handed,
 * who is at work, and the last message between them, in a single self-contained file.
 * Classic style: crisp 1px neutral borders, semibold headings, pill status badge, bordered
 * message chip, FLIP-flying logos, RTL support, dark mode, and reduced-motion support.
 * The styles are injected below, so no extra files are needed.
 */

export type GroupAgentState = "queued" | "working" | "done";

export type GroupAgent = {
  id: string;
  name: string;
  logo?: ReactNode;
  color?: string;
  task?: string;
  state?: GroupAgentState;
};

export type GroupMessage = {
  from: string;
  to: string;
  text: string;
};

export type AgentGroupProps = {
  /** What the group works on – the open card's heading */
  title: string;
  /** The agent that leads and hands the work out – first in the pill, on top of the open card */
  lead: GroupAgent;
  /** The subagents, one row each on the line from the lead */
  agents?: GroupAgent[];
  /** The last message between them – a handoff from the lead or a subagent reporting back */
  message?: GroupMessage;
  /** Logos in the folded pill before "+N", the lead's included (2–6) */
  max?: number;
  /** Shown open (controlled) */
  open?: boolean;
  /** Shown open initially (uncontrolled) */
  defaultOpen?: boolean;
  /** The group was opened or folded – by the pill, ✕, a click on the card or Escape */
  onOpenChange?: (open: boolean) => void;
  /** An extra class on the root */
  className?: string;
};

type Snapshot = {
  bg: DOMRect;
  faces: Record<string, DOMRect>;
  fromOpen: boolean;
};

export function AgentGroup({
  title,
  lead,
  agents = [],
  message,
  max = 4,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: AgentGroupProps) {
  const uid = "ui-agp-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : internalOpen;

  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const snapshotRef = useRef<Snapshot | null>(null);
  const prevOpenRef = useRef<boolean>(isOpen);
  const userTriggeredRef = useRef<"open" | "close" | null>(null);

  const clampedMax = Math.max(2, Math.min(6, Math.floor(max)));
  const allAgents = [lead, ...agents];
  const pillAgents = allAgents.slice(0, clampedMax);
  const overflowCount = Math.max(0, allAgents.length - pillAgents.length);

  const workingCount = agents.filter((a) => a.state === "working").length;
  const doneCount = agents.filter((a) => a.state === "done").length;

  function captureSnapshot(currentlyOpen: boolean) {
    const bgEl = bgRef.current;
    const rootEl = rootRef.current;
    if (!bgEl || !rootEl) return;
    const faces: Record<string, DOMRect> = {};
    rootEl.querySelectorAll<HTMLElement>("[data-face-id]").forEach((el) => {
      const id = el.dataset.faceId;
      if (id && !faces[id]) faces[id] = el.getBoundingClientRect();
    });
    snapshotRef.current = {
      bg: bgEl.getBoundingClientRect(),
      faces,
      fromOpen: currentlyOpen,
    };
  }

  useLayoutEffect(() => {
    const prev = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (prev !== isOpen && userTriggeredRef.current) {
      const intent = userTriggeredRef.current;
      userTriggeredRef.current = null;
      if (intent === "open") {
        window.requestAnimationFrame(() => closeRef.current?.focus());
      } else if (intent === "close") {
        window.requestAnimationFrame(() => pillRef.current?.focus());
      }
    }

    const snap = snapshotRef.current;
    if (!snap || snap.fromOpen === isOpen) return;
    snapshotRef.current = null;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const bgEl = bgRef.current;
    const rootEl = rootRef.current;
    if (!bgEl || !rootEl) return;

    const ease = "cubic-bezier(0.32, 0.72, 0, 1)";
    const duration = isOpen ? 420 : 360;

    const newBg = bgEl.getBoundingClientRect();
    const dxBg = snap.bg.left - newBg.left;
    const dyBg = snap.bg.top - newBg.top;
    const startRadius = snap.fromOpen ? "16px" : "21px";
    const endRadius = isOpen ? "16px" : "21px";

    bgEl.style.transition = "none";
    bgEl.style.left = `${dxBg}px`;
    bgEl.style.top = `${dyBg}px`;
    bgEl.style.width = `${snap.bg.width}px`;
    bgEl.style.height = `${snap.bg.height}px`;
    bgEl.style.right = "auto";
    bgEl.style.bottom = "auto";
    bgEl.style.borderRadius = startRadius;
    void bgEl.getBoundingClientRect();

    bgEl.style.transition = `left ${duration}ms ${ease}, top ${duration}ms ${ease}, width ${duration}ms ${ease}, height ${duration}ms ${ease}, border-radius ${duration}ms ${ease}`;
    bgEl.style.left = "0px";
    bgEl.style.top = "0px";
    bgEl.style.width = `${newBg.width}px`;
    bgEl.style.height = `${newBg.height}px`;
    bgEl.style.borderRadius = endRadius;

    const clearBg = () => {
      bgEl.style.transition = "";
      bgEl.style.left = "";
      bgEl.style.top = "";
      bgEl.style.width = "";
      bgEl.style.height = "";
      bgEl.style.right = "";
      bgEl.style.bottom = "";
      bgEl.style.borderRadius = "";
    };
    bgEl.addEventListener("transitionend", clearBg, { once: true });
    window.setTimeout(clearBg, duration + 60);

    rootEl.querySelectorAll<HTMLElement>("[data-face-id]").forEach((el) => {
      const id = el.dataset.faceId;
      if (!id || !snap.faces[id]) return;
      const oldR = snap.faces[id];
      const newR = el.getBoundingClientRect();
      const dx = oldR.left + oldR.width / 2 - (newR.left + newR.width / 2);
      const dy = oldR.top + oldR.height / 2 - (newR.top + newR.height / 2);
      const scale = newR.width > 0 ? oldR.width / newR.width : 1;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(scale - 1) < 0.02) return;

      el.style.transition = "none";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
      el.style.zIndex = "4";
      void el.getBoundingClientRect();

      el.style.transition = `transform ${duration}ms ${ease}`;
      el.style.transform = "translate3d(0, 0, 0) scale(1)";
      const clearFace = () => {
        el.style.transition = "";
        el.style.transform = "";
        el.style.zIndex = "";
      };
      el.addEventListener("transitionend", clearFace, { once: true });
      window.setTimeout(clearFace, duration + 60);
    });
  }, [isOpen]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => captureSnapshot(isOpen));
    return () => window.cancelAnimationFrame(id);
  });

  function setNextOpen(next: boolean, fromUser = true) {
    if (next === isOpen) return;
    captureSnapshot(isOpen);
    if (fromUser) userTriggeredRef.current = next ? "open" : "close";
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  }

  function handleOpenKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setNextOpen(false, true);
    }
  }

  const lookupAgent = (id: string) => allAgents.find((a) => a.id === id);
  const msgFrom = message ? lookupAgent(message.from) : undefined;
  const msgTo = message ? lookupAgent(message.to) : undefined;
  const msgFromName = msgFrom ? msgFrom.name : message?.from ?? "";
  const msgToName = msgTo ? msgTo.name : message?.to ?? "";

  const pillAriaParts = [
    `${title}: ${lead.name} leads ${agents.length} ${agents.length === 1 ? "subagent" : "subagents"}`,
  ];
  if (workingCount > 0) pillAriaParts.push(`${workingCount} at work`);
  if (doneCount > 0 && doneCount === agents.length) pillAriaParts.push("all done");
  else if (doneCount > 0) pillAriaParts.push(`${doneCount} done`);
  const pillAriaLabel = `${pillAriaParts.join(", ")}. Show the group`;

  const headingId = `${uid}-title`;
  const scrolls = agents.length > 8;

  return (
    <>
      <style href="ui-agent-group" precedence="default">
        {css}
      </style>
      <div
        ref={rootRef}
        className={["ui-agp", className].filter(Boolean).join(" ")}
        data-open={isOpen ? "true" : undefined}
      >
        <div ref={bgRef} className="ui-agp__bg" data-open={isOpen ? "true" : undefined} aria-hidden="true" />

        {!isOpen ? (
          <button
            ref={pillRef}
            type="button"
            className="ui-agp__pill"
            aria-expanded="false"
            aria-label={pillAriaLabel}
            onClick={() => setNextOpen(true, true)}
          >
            <span className="ui-agp__stack" aria-hidden="true">
              {pillAgents.map((agent) => (
                <AgentFace key={agent.id} agent={agent} size="pill" />
              ))}
            </span>
            <span className="ui-agp__more" aria-hidden="true">
              {overflowCount > 0 && <span>+{overflowCount}</span>}
              <ChevronDownIcon />
            </span>
          </button>
        ) : (
          <div
            className="ui-agp__open"
            role="group"
            aria-labelledby={headingId}
            onKeyDown={handleOpenKeyDown}
            onClick={() => setNextOpen(false, true)}
          >
            <button
              ref={closeRef}
              type="button"
              className="ui-agp__close"
              aria-label="Fold the group"
              aria-expanded="true"
              onClick={(e) => {
                e.stopPropagation();
                setNextOpen(false, true);
              }}
            >
              <CloseIcon />
            </button>

            <div className="ui-agp__head">
              <AgentFace agent={lead} size="lead" />
              <div className="ui-agp__head-copy">
                <div id={headingId} className="ui-agp__title" title={title}>
                  {title}
                </div>
                <div className="ui-agp__meta">
                  <span className="ui-agp__lead-note">
                    {agents.length === 0
                      ? `${lead.name} has no subagents yet`
                      : `${lead.name} leads ${agents.length} ${agents.length === 1 ? "subagent" : "subagents"}`}
                  </span>
                  {workingCount > 0 && (
                    <span className="ui-agp__tag">{workingCount} at work</span>
                  )}
                </div>
              </div>
            </div>

            {agents.length > 0 && (
              <div
                className="ui-agp__subs"
                data-scroll={scrolls ? "true" : undefined}
                tabIndex={scrolls ? 0 : undefined}
                aria-label="Subagents"
              >
                {agents.map((agent, index) => {
                  const state: GroupAgentState = agent.state ?? "queued";
                  const stateLabel =
                    state === "working" ? "at work" : state === "done" ? "done" : "queued";
                  return (
                    <div
                      key={agent.id}
                      className="ui-agp__sub"
                      data-state={state}
                      data-first={index === 0 ? "true" : undefined}
                      aria-label={`${agent.name}, ${stateLabel}${agent.task ? `, ${agent.task}` : ""}`}
                    >
                      <span className="ui-agp__stem" aria-hidden="true" />
                      <span className="ui-agp__twig" aria-hidden="true" />
                      <AgentFace agent={agent} size="sub" />
                      <span className="ui-agp__name" title={agent.name}>
                        {agent.name}
                      </span>
                      {agent.task && (
                        <span className="ui-agp__task" title={agent.task}>
                          {agent.task}
                        </span>
                      )}
                      <StatusGlyph state={state} />
                    </div>
                  );
                })}
              </div>
            )}

            {message && (
              <div
                className="ui-agp__msg"
                aria-label={`Last message, from ${msgFromName} to ${msgToName}: ${message.text}`}
              >
                <div
                  key={`${message.from}:${message.to}:${message.text}`}
                  className="ui-agp__msgin"
                >
                  <div className="ui-agp__who" aria-hidden="true">
                    {msgFrom && <AgentFace agent={msgFrom} size="msg" trackFace={false} />}
                    <span className="ui-agp__whoname">{msgFromName}</span>
                    <ArrowRightIcon />
                    {msgTo && <AgentFace agent={msgTo} size="msg" trackFace={false} />}
                    <span className="ui-agp__whoname">{msgToName}</span>
                  </div>
                  <div className="ui-agp__msgtext" title={message.text}>
                    {message.text}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- Faces, Pixel Marks & Status Icons ---------- */

function AgentFace({
  agent,
  size,
  trackFace = true,
}: {
  agent: GroupAgent;
  size: "pill" | "lead" | "sub" | "msg";
  trackFace?: boolean;
}) {
  const isWorking = agent.state === "working";
  return (
    <span
      className={`ui-agp__face ui-agp__face--${size}`}
      data-face-id={trackFace ? agent.id : undefined}
      data-state={agent.state ?? "queued"}
      aria-hidden="true"
    >
      {agent.logo ? (
        <span className="ui-agp__logo">{agent.logo}</span>
      ) : (
        <span
          className="ui-agp__mark"
          data-live={isWorking ? "true" : undefined}
          style={agent.color ? ({ "--ui-agp-agent": agent.color } as CSSProperties) : undefined}
        >
          <i /><i /><i />
          <i /><i /><i />
          <i /><i /><i />
        </span>
      )}
    </span>
  );
}

function StatusGlyph({ state }: { state: GroupAgentState }) {
  if (state === "working") {
    return (
      <svg key="working" className="ui-agp__st" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle className="ui-agp__sttrack" cx="8" cy="8" r="5.75" />
        <circle className="ui-agp__stspin" cx="8" cy="8" r="5.75" pathLength={1} />
      </svg>
    );
  }
  if (state === "done") {
    return (
      <svg key="done" className="ui-agp__st" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle className="ui-agp__stfill" cx="8" cy="8" r="7" />
        <path className="ui-agp__stcheck" d="M5.2 8.2l1.9 1.9 3.7-3.9" />
      </svg>
    );
  }
  return (
    <svg key="queued" className="ui-agp__st" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle className="ui-agp__stwait" cx="8" cy="8" r="5.75" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg className="ui-agp__arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" />
    </svg>
  );
}

/* ---------- Embedded Styles (Classic — crisp 1px borders + semibold + pill badge) ---------- */

const css = `
.ui-agp {
  --ui-agp-bg: #ffffff;
  --ui-agp-ink: #171717;
  --ui-agp-text: #5f5f63;
  --ui-agp-muted: #8a8a8f;
  --ui-agp-pend: #b9b9be;
  --ui-agp-line: #d9d9dd;
  --ui-agp-hover: #f4f4f5;
  --ui-agp-chip: #f4f4f5;
  --ui-agp-chip-edge: #ececee;
  --ui-agp-agent: #1d93d2;
  --ui-agp-spin: #0070d6;
  --ui-agp-tag: #0b5fbf;
  --ui-agp-tag-bg: #e3effd;
  --ui-agp-track: #ececee;
  --ui-agp-done: #ececee;
  --ui-agp-shim: rgba(0, 0, 0, 0.22);
  --ui-agp-focus: var(--aui-focus, #1d93d2);
  --ui-agp-face-bg: #ffffff;
  --ui-agp-logo-ink: #0d0d0d;
  --ui-agp-shadow: 0 0 0 1px #e6e6e8, 0 1px 2px rgba(0, 0, 0, 0.04), 0 6px 16px -10px rgba(0, 0, 0, 0.14);
  --ui-agp-shadow-hover: 0 0 0 1px #dcdce0, 0 2px 4px rgba(0, 0, 0, 0.06), 0 8px 20px -10px rgba(0, 0, 0, 0.18);
  --ui-agp-face: 0 0 0 1px #e6e6e8;
  --ui-agp-stack-ring: 0 0 0 2px var(--ui-agp-bg), 0 0 0 3px #e6e6e8;
  --ui-agp-ease: cubic-bezier(0.32, 0.72, 0, 1);

  position: relative;
  display: inline-flex;
  max-width: 100%;
  font-family: var(--aui-font, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  line-height: 20px;
  letter-spacing: -0.006em;
  color: var(--ui-agp-ink);
  -webkit-font-smoothing: antialiased;
}

:where(.dark, [data-theme="dark"]) .ui-agp {
  --ui-agp-bg: #161618;
  --ui-agp-ink: #ededed;
  --ui-agp-text: #a1a1a6;
  --ui-agp-muted: #7c7c82;
  --ui-agp-pend: #55555a;
  --ui-agp-line: #38383d;
  --ui-agp-hover: #1c1c1f;
  --ui-agp-chip: #1c1c1f;
  --ui-agp-chip-edge: #26262a;
  --ui-agp-agent: #4fb0fe;
  --ui-agp-spin: #4fb0fe;
  --ui-agp-tag: #8cc4ff;
  --ui-agp-tag-bg: #142a42;
  --ui-agp-track: #2a2a2e;
  --ui-agp-done: #2a2a2e;
  --ui-agp-shim: rgba(255, 255, 255, 0.38);
  --ui-agp-focus: rgba(77, 141, 255, 0.8);
  --ui-agp-face-bg: #26262a;
  --ui-agp-logo-ink: #ededed;
  --ui-agp-shadow: 0 0 0 1px #2a2a2e, 0 1px 2px rgba(0, 0, 0, 0.3), 0 10px 24px -10px rgba(0, 0, 0, 0.6);
  --ui-agp-shadow-hover: 0 0 0 1px #38383e, 0 2px 4px rgba(0, 0, 0, 0.35), 0 12px 28px -10px rgba(0, 0, 0, 0.7);
  --ui-agp-face: 0 0 0 1px #2a2a2e;
  --ui-agp-stack-ring: 0 0 0 2px var(--ui-agp-bg), 0 0 0 3px #2a2a2e;
}

.ui-agp *,
.ui-agp *::before,
.ui-agp *::after {
  box-sizing: border-box;
}
.ui-agp button {
  font: inherit;
}

.ui-agp__bg {
  position: absolute;
  inset: 0;
  border-radius: 21px;
  background: var(--ui-agp-bg);
  box-shadow: var(--ui-agp-shadow);
  pointer-events: none;
  z-index: 0;
  transition: box-shadow 200ms ease;
}
.ui-agp__bg[data-open="true"] {
  border-radius: 16px;
}
.ui-agp:not([data-open="true"]):hover .ui-agp__bg {
  box-shadow: var(--ui-agp-shadow-hover);
}

.ui-agp__pill {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  height: 42px;
  padding: 0 10px 0 6px;
  gap: 6px;
  border: 0;
  border-radius: 21px;
  background: transparent;
  color: var(--ui-agp-ink);
  cursor: pointer;
}
.ui-agp__pill:focus-visible {
  outline: 2px solid var(--ui-agp-focus);
  outline-offset: 2px;
}
.ui-agp__stack {
  display: inline-flex;
  align-items: center;
}
.ui-agp__stack > .ui-agp__face + .ui-agp__face {
  margin-inline-start: -8px;
}
.ui-agp__more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ui-agp-muted);
  font-variant-numeric: tabular-nums;
}

.ui-agp__face {
  position: relative;
  flex: none;
  border-radius: 999px;
  background: var(--ui-agp-face-bg);
  color: var(--ui-agp-logo-ink);
  box-shadow: var(--ui-agp-face);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: opacity 220ms ease;
}
.ui-agp__face--pill {
  width: 30px;
  height: 30px;
  box-shadow: var(--ui-agp-stack-ring);
}
.ui-agp__face--lead {
  width: 24px;
  height: 24px;
  margin-top: 2px;
}
.ui-agp__face--sub {
  width: 20px;
  height: 20px;
}
.ui-agp__face--msg {
  width: 16px;
  height: 16px;
}
.ui-agp__sub[data-state="queued"] .ui-agp__face--sub {
  opacity: 0.6;
}
.ui-agp__logo {
  width: 54%;
  height: 54%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ui-agp__logo svg {
  width: 100%;
  height: 100%;
  display: block;
}
.ui-agp__mark {
  display: grid;
  grid-template-columns: repeat(3, 3px);
  gap: 1.5px;
}
.ui-agp__face--msg .ui-agp__mark {
  grid-template-columns: repeat(3, 2px);
  gap: 1px;
}
.ui-agp__mark i {
  display: block;
  width: 3px;
  height: 3px;
  border-radius: 0.75px;
  background: var(--ui-agp-agent);
}
.ui-agp__face--msg .ui-agp__mark i {
  width: 2px;
  height: 2px;
}
.ui-agp__mark i:nth-child(even) {
  opacity: 0.3;
}
.ui-agp__mark[data-live="true"] i:nth-child(odd) {
  animation: ui-agp-pixel 1.2s ease-in-out infinite;
}
.ui-agp__mark[data-live="true"] i:nth-child(even) {
  animation: ui-agp-pixel 1.2s 0.6s ease-in-out infinite;
}
@keyframes ui-agp-pixel {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 1; }
}

.ui-agp__open {
  position: relative;
  z-index: 1;
  width: 340px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.ui-agp__close {
  position: absolute;
  top: 10px;
  inset-inline-end: 8px;
  z-index: 3;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ui-agp-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  animation: ui-agp-reveal 320ms var(--ui-agp-ease) both;
  transition: background-color 140ms ease, color 140ms ease;
}
.ui-agp__close::after {
  content: "";
  position: absolute;
  inset: -8px;
}
.ui-agp__close:hover {
  background: var(--ui-agp-hover);
  color: var(--ui-agp-ink);
}
.ui-agp__close:focus-visible {
  outline: 2px solid var(--ui-agp-focus);
  outline-offset: 1px;
}

.ui-agp__head {
  display: flex;
  align-items: flex-start;
  padding: 12px 44px 10px 12px;
  gap: 10px;
  min-width: 0;
}
.ui-agp__head-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: ui-agp-reveal 340ms var(--ui-agp-ease) both;
}
.ui-agp__title {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--ui-agp-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-agp__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-agp-muted);
  min-width: 0;
}
.ui-agp__lead-note {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-agp__tag {
  flex: none;
  height: 16px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--ui-agp-tag-bg);
  color: var(--ui-agp-tag);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}

.ui-agp__subs {
  padding: 0 12px 4px;
  display: flex;
  flex-direction: column;
}
.ui-agp__subs[data-scroll="true"] {
  max-height: 265px;
  overflow-y: auto;
  scrollbar-width: thin;
  mask-image: linear-gradient(to bottom, #000 calc(100% - 22px), transparent);
}
.ui-agp__subs[data-scroll="true"]:focus-visible {
  outline: 2px solid var(--ui-agp-focus);
  outline-offset: -2px;
  border-radius: 8px;
}

.ui-agp__sub {
  position: relative;
  display: flex;
  align-items: center;
  height: 30px;
  gap: 8px;
  padding-inline-start: 26px;
  min-width: 0;
}
.ui-agp__stem {
  position: absolute;
  inset-inline-start: 11.25px;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: var(--ui-agp-line);
  pointer-events: none;
  animation: ui-agp-reveal 360ms var(--ui-agp-ease) both;
}
.ui-agp__sub[data-first="true"] .ui-agp__stem {
  top: -10px;
}
.ui-agp__sub:last-child .ui-agp__stem {
  display: none;
}
.ui-agp__twig {
  position: absolute;
  inset-inline-start: 11.25px;
  top: 0;
  width: 11px;
  height: 50%;
  border-inline-start: 1.5px solid var(--ui-agp-line);
  border-bottom: 1.5px solid var(--ui-agp-line);
  border-end-start-radius: 8px;
  pointer-events: none;
  animation: ui-agp-reveal 360ms var(--ui-agp-ease) both;
}
.ui-agp__sub[data-first="true"] .ui-agp__twig {
  top: -10px;
  height: calc(50% + 10px);
}

.ui-agp__name {
  flex: none;
  max-width: 40%;
  font-size: 13px;
  font-weight: 600;
  color: var(--ui-agp-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  animation: ui-agp-reveal 340ms var(--ui-agp-ease) both;
  transition: color 200ms ease;
}
.ui-agp__task {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  color: var(--ui-agp-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  animation: ui-agp-reveal 340ms var(--ui-agp-ease) both;
  transition: color 200ms ease;
}
.ui-agp__sub[data-state="queued"] .ui-agp__name {
  color: var(--ui-agp-muted);
}
.ui-agp__sub[data-state="queued"] .ui-agp__task {
  color: var(--ui-agp-pend);
}
.ui-agp__sub[data-state="working"] .ui-agp__task {
  background: linear-gradient(
      90deg,
      var(--ui-agp-ink) 0%,
      var(--ui-agp-ink) 38%,
      var(--ui-agp-shim) 50%,
      var(--ui-agp-ink) 62%,
      var(--ui-agp-ink) 100%
    )
    0 0 / 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-agp-shimmer 2.2s linear infinite;
}
@keyframes ui-agp-shimmer {
  from { background-position: 100% 0; }
  to { background-position: -100% 0; }
}

.ui-agp__st {
  flex: none;
  display: block;
  animation: ui-agp-pop 320ms var(--ui-agp-ease) both;
}
@keyframes ui-agp-pop {
  from { opacity: 0; transform: scale(0.7); }
  to { opacity: 1; transform: scale(1); }
}
.ui-agp__stwait {
  stroke: var(--ui-agp-pend);
  stroke-width: 1.3;
  stroke-dasharray: 2 2.2;
}
.ui-agp__sttrack {
  stroke: var(--ui-agp-track);
  stroke-width: 1.5;
}
.ui-agp__stspin {
  stroke: var(--ui-agp-spin);
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-dasharray: 0.28 0.72;
  transform-box: fill-box;
  transform-origin: center;
  animation: ui-agp-spin 900ms linear infinite;
}
@keyframes ui-agp-spin {
  to { transform: rotate(360deg); }
}
.ui-agp__stfill {
  fill: var(--ui-agp-done);
}
.ui-agp__stcheck {
  stroke: var(--ui-agp-text);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ui-agp__msg {
  margin: 8px 12px 12px;
  padding: 8px 10px 9px;
  border-radius: 10px;
  background: var(--ui-agp-chip);
  box-shadow: inset 0 0 0 1px var(--ui-agp-chip-edge);
  animation: ui-agp-reveal 360ms var(--ui-agp-ease) both;
}
.ui-agp__msgin {
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: ui-agp-in 380ms var(--ui-agp-ease) both;
}
@keyframes ui-agp-in {
  from { opacity: 0; filter: blur(3px); transform: translateY(4px); }
  to { opacity: 1; filter: none; transform: none; }
}
@keyframes ui-agp-reveal {
  from { opacity: 0; filter: blur(3px); }
  to { opacity: 1; filter: none; }
}
.ui-agp__who {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  line-height: 16px;
  color: var(--ui-agp-muted);
  min-width: 0;
}
.ui-agp__whoname {
  font-weight: 600;
  color: var(--ui-agp-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-agp__arrow {
  flex: none;
  color: var(--ui-agp-muted);
}
:dir(rtl) .ui-agp__arrow {
  transform: scaleX(-1);
}
.ui-agp__msgtext {
  font-size: 13px;
  line-height: 20px;
  color: var(--ui-agp-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .ui-agp *,
  .ui-agp *::before,
  .ui-agp *::after {
    animation: none !important;
    transition-duration: 1ms !important;
  }
  .ui-agp__sub[data-state="working"] .ui-agp__task {
    background: none;
    color: var(--ui-agp-ink);
  }
}
`;
