"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/*
 * Chat Composer (Clean) – prompt composer with model picker, voice input, app connections
 * and approval mode selector, in a single self-contained file.
 * Clean style: crisp white writing card over a quiet hairline bottom tray, with floating
 * menus that open toward available room, animated voice dictation with a blue dotted trace,
 * full keyboard navigation, dark mode, and reduced-motion support.
 * The styles are injected below, so no extra files are needed.
 */

export type ApprovalMode = "ask" | "auto" | "full";

export type ChatModel = {
  id: string;
  name: string;
  logo?: ReactNode;
  description?: string;
};

export type ChatApp = {
  id: string;
  name: string;
  logo?: ReactNode;
};

export type ChatComposerProps = {
  /** Placeholder of the message field */
  placeholder?: string;
  /** Entries of the model picker – the first is selected by default */
  models?: ChatModel[];
  /** Demo transcript that streams word by word in gray while recording */
  dictation?: string;
  /** Called on send click or Enter */
  onSend?: (message: string, details: { model: string }) => void;
  /** Called when a model is picked */
  onModelChange?: (model: ChatModel) => void;
  /** Called with the entry id picked in the plus menu */
  onAttach?: (item: string) => void;
  /** Approval mode to start with */
  approval?: ApprovalMode;
  /** Called when an approval mode is picked */
  onApprovalChange?: (mode: ApprovalMode) => void;
  /** Called by "Learn more" inside the approval menu */
  onLearnMore?: () => void;
  /** Folders in the bottom-left picker; empty list hides it */
  folders?: string[];
  /** Folder to start in */
  folder?: string;
  /** Called when a folder is picked; null when re-picking the active folder to leave it */
  onFolderChange?: (folder: string | null) => void;
  /** Apps in the bottom-right "Connect apps" menu; first three show inline marks */
  apps?: ChatApp[];
  /** Ids of apps connected to start with */
  connectedApps?: string[];
  /** Called whenever connected apps change */
  onAppsChange?: (connected: string[]) => void;
  /** Custom last row on the gray tray, replacing folder and apps */
  foot?: ReactNode;
  /** Gray bottom tray layer; turn off once a chat has started (apps move into plus menu) */
  tray?: boolean;
  className?: string;
};

type MenuKind = "plus" | "approval" | "model" | "folder" | "apps";

type MenuEntry = {
  id: string;
  label: string;
  detail?: string;
  group?: string;
  kind?: "item" | "checkbox" | "option";
  checked?: boolean;
  danger?: boolean;
  icon?: ReactNode;
  onSelect: () => void;
};

const DEFAULT_DICTATION = "Draft a short update for the team about this week's progress";

const DEFAULT_FOLDERS = ["Q3 Campaign", "Brand assets", "Hiring", "Research"];

const APPROVAL_META: Record<ApprovalMode, { label: string; detail: string; danger?: boolean }> = {
  ask: {
    label: "Request approval",
    detail: "Always ask before editing outside files or using the internet",
  },
  auto: {
    label: "Approve for me",
    detail: "Only ask for potentially unsafe actions",
  },
  full: {
    label: "Full access",
    detail: "Unrestricted access to the internet and all files on your computer",
    danger: true,
  },
};

function defaultModels(): ChatModel[] {
  return [
    { id: "auto", name: "Auto", logo: <SparkleMark /> },
    { id: "claude-fable-5.1", name: "Claude Fable 5.1", logo: <AnthropicMark /> },
    { id: "claude-opus-5.5", name: "Claude Opus 5.5", logo: <AnthropicMark /> },
    { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", logo: <AnthropicMark /> },
    { id: "claude-haiku-5.5", name: "Claude Haiku 5.5", logo: <AnthropicMark /> },
    { id: "gpt-5", name: "GPT-5", logo: <OpenAiMark /> },
    { id: "gpt-5-mini", name: "GPT-5 mini", logo: <OpenAiMark /> },
  ];
}

function defaultApps(): ChatApp[] {
  return [
    { id: "gmail", name: "Gmail", logo: <GmailMark /> },
    { id: "slack", name: "Slack", logo: <SlackMark /> },
    { id: "clickup", name: "ClickUp", logo: <ClickUpMark /> },
  ];
}

export function ChatComposer({
  placeholder = "Start by typing...",
  models,
  dictation = DEFAULT_DICTATION,
  onSend,
  onModelChange,
  onAttach,
  approval = "ask",
  onApprovalChange,
  onLearnMore,
  folders = DEFAULT_FOLDERS,
  folder,
  onFolderChange,
  apps,
  connectedApps = ["gmail", "slack", "clickup"],
  onAppsChange,
  foot,
  tray = true,
  className,
}: ChatComposerProps) {
  const uid = "ui-ccc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const modelList = models?.length ? models : defaultModels();
  const appList = apps ?? defaultApps();

  const [text, setText] = useState("");
  const [selectedModelId, setSelectedModelId] = useState(modelList[0].id);
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>(approval);
  const [approvalAnimKey, setApprovalAnimKey] = useState(0);
  const [planMode, setPlanMode] = useState(false);
  const [activeFolder, setActiveFolder] = useState<string | null>(folder ?? null);
  const [connected, setConnected] = useState<string[]>(connectedApps);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [dictatedWords, setDictatedWords] = useState(0);

  // Floating menu state
  const [openMenu, setOpenMenu] = useState<MenuKind | null>(null);
  const [menuDirection, setMenuDirection] = useState<"up" | "down">("up");
  const [activeIdx, setActiveIdx] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const menuScrollRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [hasMoreScroll, setHasMoreScroll] = useState(false);
  const [fillRect, setFillRect] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });
  const triggerRefs = useRef<Record<MenuKind, HTMLButtonElement | null>>({
    plus: null,
    approval: null,
    model: null,
    folder: null,
    apps: null,
  });

  useEffect(() => {
    setApprovalMode(approval);
  }, [approval]);

  useEffect(() => {
    if (folder !== undefined) setActiveFolder(folder || null);
  }, [folder]);

  const selectedModel = modelList.find((m) => m.id === selectedModelId) ?? modelList[0];
  const words = dictation.trim().split(/\s+/).filter(Boolean);
  const streamedDictation = words.slice(0, dictatedWords).join(" ");

  // Auto-grow textarea cleanly
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 40), 180)}px`;
  }, [text, recording, streamedDictation]);

  // Press Escape anywhere to discard active voice recording
  useEffect(() => {
    if (!recording) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setRecording(false);
        setAnnouncement("Voice recording discarded");
        window.requestAnimationFrame(() => textareaRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [recording]);

  // Stream dictation word-by-word while recording
  useEffect(() => {
    if (!recording) {
      setDictatedWords(0);
      return;
    }
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDictatedWords(words.length);
      return;
    }
    setDictatedWords(0);
    const timer = window.setInterval(() => {
      setDictatedWords((count) => {
        if (count >= words.length) {
          window.clearInterval(timer);
          return count;
        }
        return count + 1;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [recording, words.length]);

  // Close menus on outside click
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [openMenu]);

  // Track gliding hover/active backdrop and scroll fade
  useLayoutEffect(() => {
    if (!openMenu) {
      setFillRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      setHasMoreScroll(false);
      return;
    }
    const scrollEl = menuScrollRef.current;
    if (scrollEl) {
      setHasMoreScroll(scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight > 2);
    }
    const activeBtn = itemRefs.current[activeIdx];
    if (activeBtn && scrollEl) {
      const top = activeBtn.offsetTop;
      const height = activeBtn.offsetHeight;
      setFillRect({ top, height, visible: true });
    }
  }, [openMenu, activeIdx, planMode, approvalMode, selectedModelId, activeFolder, connected.length]);

  function handleMenuScroll() {
    const el = menuScrollRef.current;
    if (!el) return;
    setHasMoreScroll(el.scrollHeight - el.scrollTop - el.clientHeight > 2);
  }

  function openOrToggleMenu(kind: MenuKind, initialIndex = 0) {
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    const trigger = triggerRefs.current[kind];
    if (trigger && typeof window !== "undefined") {
      const rect = trigger.getBoundingClientRect();
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      setMenuDirection(spaceAbove >= spaceBelow || spaceAbove > 280 ? "up" : "down");
    }
    setActiveIdx(initialIndex);
    setOpenMenu(kind);
  }

  function closeMenu(returnFocus = true) {
    const prev = openMenu;
    setOpenMenu(null);
    if (returnFocus && prev) {
      window.requestAnimationFrame(() => triggerRefs.current[prev]?.focus());
    }
  }

  function toggleApp(appId: string, appName: string) {
    setConnected((prev) => {
      const exists = prev.includes(appId);
      const next = exists ? prev.filter((id) => id !== appId) : [...prev, appId];
      onAppsChange?.(next);
      setAnnouncement(exists ? `Disconnected ${appName}` : `Connected ${appName}`);
      return next;
    });
  }

  function pickApproval(mode: ApprovalMode) {
    if (mode !== approvalMode) {
      setApprovalMode(mode);
      setApprovalAnimKey((k) => k + 1);
    }
    onApprovalChange?.(mode);
    setAnnouncement(`Approval mode set to ${APPROVAL_META[mode].label}`);
    closeMenu(true);
  }

  function pickModel(model: ChatModel) {
    setSelectedModelId(model.id);
    onModelChange?.(model);
    setAnnouncement(`Model set to ${model.name}`);
    closeMenu(true);
  }

  function pickFolder(name: string) {
    const next = activeFolder === name ? null : name;
    setActiveFolder(next);
    onFolderChange?.(next);
    setAnnouncement(next ? `Working in folder ${next}` : "Left folder");
    closeMenu(true);
  }

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || recording) return;
    onSend?.(trimmed, { model: selectedModel.id });
    setText("");
    setAnnouncement("Message sent");
    textareaRef.current?.focus();
  }

  function startRecording() {
    setOpenMenu(null);
    setRecording(true);
    setAnnouncement("Voice recording started");
  }

  function discardRecording() {
    setRecording(false);
    setAnnouncement("Voice recording discarded");
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function acceptRecording() {
    const spoken = streamedDictation || dictation;
    setText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    setRecording(false);
    setAnnouncement("Voice transcript added");
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  // Build entries for whichever menu is currently open
  const menuEntries: MenuEntry[] = (() => {
    if (openMenu === "plus") {
      const items: MenuEntry[] = [
        {
          id: "files",
          group: "Add",
          label: "Files and folders",
          icon: <PaperclipIcon />,
          onSelect: () => {
            onAttach?.("files");
            setAnnouncement("Selected Files and folders");
            closeMenu(true);
          },
        },
        {
          id: "claude",
          group: "Add",
          label: "Attach Claude",
          icon: <AnthropicMark />,
          onSelect: () => {
            onAttach?.("claude");
            setAnnouncement("Attached Claude");
            closeMenu(true);
          },
        },
        ...(tray && folders.length > 0
          ? [
              {
                id: "folder",
                group: "Add",
                label: "Work in a folder",
                detail: "Choose a folder for this chat",
                icon: <FolderOutlineIcon />,
                onSelect: () => {
                  onAttach?.("folder");
                  openOrToggleMenu("folder", 0);
                },
              } satisfies MenuEntry,
            ]
          : []),
        {
          id: "goal",
          group: "Add",
          label: "Goal",
          detail: "Set a goal to keep working toward",
          icon: <TargetIcon />,
          onSelect: () => {
            onAttach?.("goal");
            setAnnouncement("Selected Goal");
            closeMenu(true);
          },
        },
        {
          id: "plan",
          group: "Add",
          label: "Plan mode",
          detail: planMode ? "Turn off plan mode" : "Turn on plan mode",
          kind: "checkbox",
          checked: planMode,
          icon: <PlanIcon />,
          onSelect: () => {
            setPlanMode((v) => {
              const next = !v;
              setAnnouncement(next ? "Plan mode enabled" : "Plan mode disabled");
              return next;
            });
            onAttach?.("plan");
            closeMenu(true);
          },
        },
        {
          id: "skill",
          group: "Add",
          label: "Record a skill",
          icon: <SkillIcon />,
          onSelect: () => {
            onAttach?.("skill");
            setAnnouncement("Selected Record a skill");
            closeMenu(true);
          },
        },
        {
          id: "draw",
          group: "Add",
          label: "Draw",
          detail: "Sketch a drawing",
          icon: <DrawIcon />,
          onSelect: () => {
            onAttach?.("draw");
            setAnnouncement("Selected Draw");
            closeMenu(true);
          },
        },
        {
          id: "documents",
          group: "Plugins",
          label: "Documents",
          detail: "Create and edit documents",
          icon: <DocIcon />,
          onSelect: () => {
            onAttach?.("documents");
            setAnnouncement("Selected Documents plugin");
            closeMenu(true);
          },
        },
        {
          id: "pdf",
          group: "Plugins",
          label: "PDF",
          detail: "Read, create and verify PDFs",
          icon: <PdfIcon />,
          onSelect: () => {
            onAttach?.("pdf");
            setAnnouncement("Selected PDF plugin");
            closeMenu(true);
          },
        },
      ];

      // When bottom tray is turned off, apps move neatly into the plus menu
      if (!tray && appList.length > 0) {
        for (const app of appList) {
          items.push({
            id: `app-${app.id}`,
            group: "Apps",
            label: app.name,
            kind: "checkbox",
            checked: connected.includes(app.id),
            icon: app.logo ?? <AppFallbackMark />,
            onSelect: () => toggleApp(app.id, app.name),
          });
        }
      }
      return items;
    }

    if (openMenu === "approval") {
      return (["ask", "auto", "full"] as ApprovalMode[]).map((mode) => ({
        id: mode,
        label: APPROVAL_META[mode].label,
        detail: APPROVAL_META[mode].detail,
        kind: "option",
        checked: approvalMode === mode,
        danger: APPROVAL_META[mode].danger,
        icon: <ApprovalIcon mode={mode} />,
        onSelect: () => pickApproval(mode),
      }));
    }

    if (openMenu === "model") {
      return modelList.map((m) => ({
        id: m.id,
        label: m.name,
        detail: m.description,
        kind: "option",
        checked: selectedModel.id === m.id,
        icon: m.logo ?? <SparkleMark />,
        onSelect: () => pickModel(m),
      }));
    }

    if (openMenu === "folder") {
      return folders.map((f) => ({
        id: f,
        label: f,
        kind: "option",
        checked: activeFolder === f,
        icon: <FolderOutlineIcon />,
        onSelect: () => pickFolder(f),
      }));
    }

    if (openMenu === "apps") {
      return appList.map((app) => ({
        id: app.id,
        label: app.name,
        kind: "checkbox",
        checked: connected.includes(app.id),
        icon: app.logo ?? <AppFallbackMark />,
        onSelect: () => toggleApp(app.id, app.name),
      }));
    }

    return [];
  })();

  function handleTriggerKeyDown(kind: MenuKind, event: KeyboardEvent<HTMLButtonElement>) {
    if (openMenu === kind) {
      handleMenuKeyDown(event);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openOrToggleMenu(kind, 0);
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent) {
    if (!openMenu || !menuEntries.length) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === "Tab") {
      closeMenu(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIdx((i) => (i + 1) % menuEntries.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIdx((i) => (i - 1 + menuEntries.length) % menuEntries.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIdx(menuEntries.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      menuEntries[activeIdx]?.onSelect();
    }
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape" && recording) {
      event.preventDefault();
      discardRecording();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  }

  const canSend = text.trim().length > 0 && !recording;
  const activeOptionId = openMenu && menuEntries[activeIdx] ? `${uid}-opt-${openMenu}-${activeIdx}` : undefined;
  const showTray = tray && (Boolean(foot) || folders.length > 0 || appList.length > 0);
  const inlineApps = appList.slice(0, 3);

  function renderPopup(kind: MenuKind) {
    if (openMenu !== kind) return null;
    const isListbox = kind === "approval" || kind === "model" || kind === "folder";
    const menuLabel =
      kind === "plus"
        ? "Add to the chat"
        : kind === "approval"
          ? "Approval mode"
          : kind === "model"
            ? "Select a model"
            : kind === "folder"
              ? "Select a folder"
              : "Apps";

    let lastGroup: string | undefined;
    itemRefs.current = [];

    return (
      <div
        className={`ui-ccc__menu ui-ccc__menu--${kind} ui-ccc__menu--${menuDirection}`}
        data-inline={kind === "plus" ? "true" : undefined}
        data-above={kind === "plus" && menuDirection === "up" ? "true" : undefined}
        role={isListbox ? "listbox" : "menu"}
        aria-label={menuLabel}
        aria-activedescendant={activeOptionId}
        tabIndex={-1}
        onKeyDown={handleMenuKeyDown}
        onMouseLeave={() => setFillRect((prev) => ({ ...prev, visible: false }))}
      >
        {kind === "approval" && (
          <div className="ui-ccc__menu-top">
            <span>How should actions be approved?</span>
            <button
              type="button"
              className="ui-ccc__learn"
              onClick={() => {
                onLearnMore?.();
                closeMenu(true);
              }}
            >
              Learn more
            </button>
          </div>
        )}
        {kind === "apps" && <div className="ui-ccc__menu-group">Apps</div>}
        {kind === "folder" && <div className="ui-ccc__menu-group">Work in a folder</div>}

        <div
          ref={menuScrollRef}
          className="ui-ccc__menu-scroll"
          data-more={hasMoreScroll ? "true" : undefined}
          onScroll={handleMenuScroll}
        >
          <div
            className="ui-ccc__menu-fill"
            aria-hidden="true"
            style={{
              transform: `translateY(${fillRect.top}px)`,
              height: fillRect.height,
              opacity: fillRect.visible ? 1 : 0,
            }}
          />
          {menuEntries.map((entry, idx) => {
            const showGroup = Boolean(entry.group && entry.group !== lastGroup);
            lastGroup = entry.group;
            const role =
              entry.kind === "checkbox"
                ? "menuitemcheckbox"
                : entry.kind === "option"
                  ? "option"
                  : "menuitem";
            const isHighlighted = idx === activeIdx;

            return (
              <div key={entry.id}>
                {showGroup && (
                  <div className={idx > 0 ? "ui-ccc__menu-group ui-ccc__menu-group--gap" : "ui-ccc__menu-group"}>
                    {entry.group}
                  </div>
                )}
                <button
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  id={`${uid}-opt-${kind}-${idx}`}
                  type="button"
                  role={role}
                  aria-checked={entry.kind === "checkbox" ? Boolean(entry.checked) : undefined}
                  aria-selected={entry.kind === "option" ? Boolean(entry.checked) : undefined}
                  data-active={isHighlighted ? "true" : undefined}
                  data-danger={entry.danger ? "true" : undefined}
                  className="ui-ccc__menu-item"
                  onMouseEnter={() => {
                    setActiveIdx(idx);
                    const btn = itemRefs.current[idx];
                    if (btn) setFillRect({ top: btn.offsetTop, height: btn.offsetHeight, visible: true });
                  }}
                  onClick={entry.onSelect}
                >
                  {entry.icon && <span className="ui-ccc__menu-ico">{entry.icon}</span>}
                  <span className="ui-ccc__menu-text">
                    <span className="ui-ccc__menu-label">{entry.label}</span>
                    {entry.detail && <span className="ui-ccc__menu-detail">{entry.detail}</span>}
                  </span>
                  {entry.checked && (
                    <span className="ui-ccc__menu-check" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <>
      <style href="ui-chat-composer-clean" precedence="default">
        {css}
      </style>
      <div
        ref={rootRef}
        className={["ui-ccc", className].filter(Boolean).join(" ")}
        role="region"
        aria-label="Message composer"
        data-tray={showTray ? "true" : "false"}
      >
        <span className="ui-ccc__sr" aria-live="polite">
          {announcement}
        </span>

        {/* Floating menus anchored to the composer */}
        {renderPopup("plus")}
        {renderPopup("approval")}
        {renderPopup("model")}
        {renderPopup("folder")}
        {renderPopup("apps")}

        <div className="ui-ccc__shell">
          {/* White writing card */}
          <div
            className="ui-ccc__card"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("button")) return;
              textareaRef.current?.focus();
            }}
          >
            <div className="ui-ccc__input-wrap">
              {recording ? (
                <div className="ui-ccc__dictation" role="status" aria-label="Voice dictation preview">
                  {text.trim() && <span className="ui-ccc__dictation-solid">{text.trim()} </span>}
                  <span className="ui-ccc__dictation-stream">
                    {streamedDictation || "Listening…"}
                  </span>
                </div>
              ) : (
                <textarea
                  ref={textareaRef}
                  className="ui-ccc__textarea"
                  aria-label="Message"
                  placeholder={placeholder}
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                />
              )}
            </div>

            <div className="ui-ccc__bar">
              <div className="ui-ccc__bar-left">
                <button
                  ref={(el) => { triggerRefs.current.plus = el; }}
                  type="button"
                  className="ui-ccc__icon-btn"
                  aria-label="Add"
                  aria-haspopup="menu"
                  aria-expanded={openMenu === "plus"}
                  data-open={openMenu === "plus" || undefined}
                  onClick={() => openOrToggleMenu("plus")}
                  onKeyDown={(e) => handleTriggerKeyDown("plus", e)}
                >
                  <PlusIcon />
                </button>

                <button
                  ref={(el) => { triggerRefs.current.approval = el; }}
                  type="button"
                  className="ui-ccc__pill-btn ui-ccc__approval"
                  aria-haspopup="listbox"
                  aria-expanded={openMenu === "approval"}
                  data-open={openMenu === "approval" || undefined}
                  data-danger={approvalMode === "full" ? "true" : undefined}
                  title={APPROVAL_META[approvalMode].label}
                  onClick={() => openOrToggleMenu("approval", (["ask", "auto", "full"] as ApprovalMode[]).indexOf(approvalMode))}
                  onKeyDown={(e) => handleTriggerKeyDown("approval", e)}
                >
                  <span key={approvalAnimKey} className="ui-ccc__approval-inner">
                    <ApprovalIcon mode={approvalMode} />
                    <span className="ui-ccc__approval-label">{APPROVAL_META[approvalMode].label}</span>
                  </span>
                </button>
              </div>

              <div className="ui-ccc__bar-right">
                {recording ? (
                  <div className="ui-ccc__rec-controls">
                    <div className="ui-ccc__wave" aria-hidden="true">
                      {Array.from({ length: 16 }, (_, i) => (
                        <span key={i} style={{ animationDelay: `${(i % 6) * 110}ms` }} />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="ui-ccc__rec-btn ui-ccc__rec-discard"
                      aria-label="Discard recording"
                      title="Discard recording (Esc)"
                      onClick={discardRecording}
                    >
                      <CloseIcon />
                    </button>
                    <button
                      type="button"
                      className="ui-ccc__rec-btn ui-ccc__rec-use"
                      aria-label="Use recording"
                      title="Use recording"
                      onClick={acceptRecording}
                    >
                      <CheckIcon />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      ref={(el) => { triggerRefs.current.model = el; }}
                      type="button"
                      className="ui-ccc__pill-btn ui-ccc__model-btn"
                      aria-haspopup="listbox"
                      aria-expanded={openMenu === "model"}
                      data-open={openMenu === "model" || undefined}
                      onClick={() => openOrToggleMenu("model", Math.max(0, modelList.findIndex((m) => m.id === selectedModel.id)))}
                      onKeyDown={(e) => handleTriggerKeyDown("model", e)}
                    >
                      <span>{selectedModel.name}</span>
                      <ChevronIcon up={openMenu === "model"} />
                    </button>

                    <button
                      type="button"
                      className="ui-ccc__icon-btn"
                      aria-label="Voice input"
                      title="Voice input"
                      onClick={startRecording}
                    >
                      <MicIcon />
                    </button>

                    <button
                      type="button"
                      className="ui-ccc__send-btn"
                      aria-label="Send message"
                      disabled={!canSend}
                      onClick={handleSend}
                    >
                      <ArrowUpIcon />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom gray tray */}
          {showTray && (
            <div className="ui-ccc__tray">
              {foot ?? (
                <>
                  {folders.length > 0 ? (
                    <button
                      ref={(el) => { triggerRefs.current.folder = el; }}
                      type="button"
                      className="ui-ccc__tray-btn ui-ccc__folder-btn"
                      aria-haspopup="listbox"
                      aria-expanded={openMenu === "folder"}
                      data-open={openMenu === "folder" || undefined}
                      title={activeFolder ?? "Work in a folder"}
                      onClick={() => openOrToggleMenu("folder", activeFolder ? Math.max(0, folders.indexOf(activeFolder)) : 0)}
                      onKeyDown={(e) => handleTriggerKeyDown("folder", e)}
                    >
                      <BlueFolderIcon />
                      <span className="ui-ccc__folder-label">{activeFolder ?? "Work in a folder"}</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  {appList.length > 0 && (
                    <button
                      ref={(el) => { triggerRefs.current.apps = el; }}
                      type="button"
                      className="ui-ccc__tray-btn ui-ccc__apps-btn"
                      aria-haspopup="menu"
                      aria-expanded={openMenu === "apps"}
                      data-open={openMenu === "apps" || undefined}
                      onClick={() => openOrToggleMenu("apps", 0)}
                      onKeyDown={(e) => handleTriggerKeyDown("apps", e)}
                    >
                      <span>Connect apps</span>
                      <span className="ui-ccc__app-marks" aria-hidden="true">
                        {inlineApps.map((app) => (
                          <span
                            key={app.id}
                            className="ui-ccc__app-mark"
                            data-connected={connected.includes(app.id) ? "true" : "false"}
                          >
                            {app.logo ?? <AppFallbackMark />}
                          </span>
                        ))}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- Icons (Hugeicons Free MIT + official brand vectors) ---------- */

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M8 3.25v9.5M3.25 8h9.5" />
    </svg>
  );
}

function ApprovalIcon({ mode }: { mode: ApprovalMode }) {
  if (mode === "ask") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 11.8V5.6a1.4 1.4 0 1 1 2.8 0v5.4M11.3 10.6V4.1a1.4 1.4 0 1 1 2.8 0v6.5M14.1 10.8V5.5a1.4 1.4 0 1 1 2.8 0v6.2M16.9 9.4a1.4 1.4 0 1 1 2.8 0v4.4a6.5 6.5 0 0 1-6.5 6.5h-1.1a6 6 0 0 1-4.9-2.55l-2.6-3.7a1.45 1.45 0 0 1 2.3-1.75l1.6 1.85" />
      </svg>
    );
  }
  if (mode === "auto") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M8 12.5 10.5 15 16 9" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.925 21h-3.85c-4.63 0-6.945 0-7.799-1.506-.853-1.506.331-3.503 2.7-7.495l1.925-3.246C9.176 4.918 10.313 3 12 3s2.824 1.918 5.099 5.753l1.925 3.246c2.369 3.992 3.553 5.989 2.7 7.495C20.87 21 18.555 21 13.925 21Z" />
      <path d="M12 9v4" />
      <path d="M12 16.75h.01" />
    </svg>
  );
}

function ChevronIcon({ up }: { up?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: up ? "rotate(180deg)" : undefined, transition: "transform 160ms ease" }}
    >
      <path d="M18 9c0 0-4.419 6-6 6s-6-6-6-6" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.5 6.5a4.5 4.5 0 0 1 9 0v5a4.5 4.5 0 0 1-9 0v-5Z" />
      <path d="M12 19h-.417C8.073 19 5.077 16.462 4.5 13M12 19h.417c3.51 0 6.506-2.538 7.083-6M12 19v3" />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5.5V19" />
      <path d="M18 11s-4.419-6-6-6-6 6-6 6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 14l3.5 3.5L19 6.5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function BlueFolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M3.8 5.9A2.4 2.4 0 0 1 6.2 3.5h3.55c.72 0 1.4.34 1.84.91l.82 1.07c.34.45.87.72 1.43.72h3.96a2.4 2.4 0 0 1 2.4 2.4v3.4H3.8V5.9Z"
        fill="#00A1FF"
      />
      <path
        d="M1.65 11.15A2.55 2.55 0 0 1 4.2 8.6h15.6a2.55 2.55 0 0 1 2.55 2.55l-.95 7.2A2.8 2.8 0 0 1 18.62 20.8H5.38a2.8 2.8 0 0 1-2.78-2.45l-.95-7.2Z"
        fill="#3CC7FF"
      />
    </svg>
  );
}

function FolderOutlineIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.7c.7 0 1.35.3 1.8.8l1.2 1.2h6.3A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9Z" />
      <path d="M3 10h18" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.5 14.5l9.275-9.275A2.475 2.475 0 0 1 21 6.975a2.475 2.475 0 0 1-.725 1.75L10.243 18.758A4.243 4.243 0 0 1 3 15.758c0-1.125.447-2.204 1.243-3L13 4" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15.131 2.5A9.97 9.97 0 0 0 12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10c0-1.045-.16-2.053-.458-3" />
      <path d="M17 12a5 5 0 1 1-5-5" />
      <path d="M19.5 4.5 12 12m7.5-7.5V2m0 2.5H22" />
    </svg>
  );
}

function PlanIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.292 16A7.98 7.98 0 0 0 20 10a8 8 0 1 0-13.292 6" />
      <path d="M12 11v5" />
      <path d="M8.5 19h7" />
      <path d="M10 22h4" />
    </svg>
  );
}

function SkillIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="4.6" fill="currentColor" />
    </svg>
  );
}

function DrawIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#14b8a6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 14C6 9.6 7.5 6.4 8.5 6.4c1 0-.2 7.6 1 7.6 1.3 0 4-6.8 5-6.5.9.3-.7 6.7.7 6.7 1.2 0 2.8-2.7 4.3-4" />
      <path d="M5 18.5h8" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M6 2.5h8.2L19.5 7.8v11.7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z" fill="#3e7bfa" />
      <path d="M14.2 2.5v3.8a1.5 1.5 0 0 0 1.5 1.5h3.8L14.2 2.5Z" fill="#fff" fillOpacity="0.45" />
      <path d="M8.5 12.2h7M8.5 16h4.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M6 2.5h8.2L19.5 7.8v11.7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z" fill="#e5484d" />
      <path d="M14.2 2.5v3.8a1.5 1.5 0 0 0 1.5 1.5h3.8L14.2 2.5Z" fill="#fff" fillOpacity="0.45" />
      <path d="M8.5 12.2h7M8.5 16h4.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function SparkleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M15 2l.539 2.392a6.4 6.4 0 0 0 4.07 4.07L22 9l-2.392.539a6.4 6.4 0 0 0-4.07 4.07L15 16l-.539-2.392a6.4 6.4 0 0 0-4.07-4.07L8 9l2.392-.539a6.4 6.4 0 0 0 4.07-4.07L15 2Z" />
      <path d="M7 12l.385 1.708a4.57 4.57 0 0 0 2.907 2.907L12 17l-1.708.385a4.57 4.57 0 0 0-2.907 2.907L7 22l-.385-1.708a4.57 4.57 0 0 0-2.907-2.907L2 17l1.708-.385a4.57 4.57 0 0 0 2.907-2.907L7 12Z" />
    </svg>
  );
}

function AnthropicMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        fill="#D97757"
        d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"
      />
    </svg>
  );
}

function OpenAiMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 68.614 68.002" fill="currentColor">
      <path d="M26.3166 24.7525V18.2923C26.3166 17.7482 26.5208 17.3401 26.9966 17.0684L39.9853 9.5882C41.7533 8.56821 43.8615 8.09244 46.0372 8.09244C54.1973 8.09244 59.3658 14.4167 59.3658 21.1486C59.3658 21.6245 59.3658 22.1686 59.2976 22.7127L45.8331 14.8243C45.0172 14.3486 44.2009 14.3486 43.385 14.8243L26.3166 24.7525ZM56.6454 49.9134V34.4766C56.6454 33.5244 56.2371 32.8444 55.4213 32.3685L38.3529 22.4403L43.9291 19.244C44.405 18.9723 44.8131 18.9723 45.289 19.244L58.2776 26.7242C62.018 28.9005 64.5338 33.5244 64.5338 38.0122C64.5338 43.1802 61.4739 47.9406 56.6454 49.9128V49.9134ZM22.3045 36.3131L16.7284 33.0492C16.2526 32.7775 16.0484 32.3692 16.0484 31.8251V16.8649C16.0484 9.58891 21.6245 4.08038 29.1729 4.08038C32.0293 4.08038 34.6809 5.03262 36.9255 6.7326L23.5292 14.485C22.7134 14.9608 22.3052 15.6408 22.3052 16.5932V36.3137L22.3045 36.3131ZM34.307 43.2491L26.3166 38.7611V29.2412L34.307 24.7532L42.2968 29.2412V38.7611L34.307 43.2491ZM39.4411 63.9219C36.5848 63.9219 33.9333 62.9697 31.6886 61.2699L45.0848 53.5173C45.9007 53.0415 46.3089 52.3615 46.3089 51.4091V31.6886L51.9533 34.9525C52.4291 35.2242 52.6333 35.6324 52.6333 36.1766V51.1369C52.6333 58.4128 46.9889 63.9214 39.4411 63.9214V63.9219ZM23.3245 48.7576L10.3358 41.2775C6.59541 39.1011 4.07967 34.4773 4.07967 29.9894C4.07967 24.7532 7.2078 20.0612 12.0356 18.0889V33.5933C12.0356 34.5455 12.4439 35.2255 13.2597 35.7014L30.2605 45.5613L24.6844 48.7576C24.2086 49.0293 23.8003 49.0293 23.3245 48.7576ZM22.5769 59.9099C14.8926 59.9099 9.24834 54.1297 9.24834 46.9895C9.24834 46.4454 9.31651 45.9013 9.38411 45.3572L22.7804 53.1097C23.5962 53.5856 24.4127 53.5856 25.2284 53.1097L42.2968 43.2498V49.71C42.2968 50.2541 42.0927 50.6622 41.6168 50.9339L28.6283 58.4141C26.8601 59.4341 24.752 59.9099 22.5762 59.9099H22.5769ZM39.4411 68.0017C47.6694 68.0017 54.5372 62.1538 56.1019 54.4013C63.718 52.4291 68.6141 45.2889 68.6141 38.0129C68.6141 33.2526 66.5743 28.6288 62.9021 25.2966C63.2421 23.8685 63.4462 22.4403 63.4462 21.0129C63.4462 11.2887 55.5578 4.01207 46.4454 4.01207C44.6098 4.01207 42.8416 4.28375 41.0735 4.89614C38.0129 1.90392 33.7968 0 29.1729 0C20.9447 0 14.0769 5.84782 12.5122 13.6003C4.89614 15.5725 0 22.7127 0 29.9887C0 34.749 2.03983 39.3728 5.71204 42.705C5.37205 44.1331 5.16797 45.5613 5.16797 46.9889C5.16797 56.713 13.0563 63.9895 22.1686 63.9895C24.0044 63.9895 25.7725 63.7179 27.5407 63.1055C30.6005 66.0977 34.8166 68.0017 39.4411 68.0017Z" />
    </svg>
  );
}

function GmailMark() {
  const id = "gm" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg width="16" height="16" viewBox="0 0 56.4108 44.8722" fill="none">
      <path
        d="M44.2255 5.76727H56.4051V41.0239C56.4051 43.148 54.683 44.8701 52.5589 44.8701H46.1486C45.8961 44.8701 45.646 44.8204 45.4127 44.7237C45.1794 44.6271 44.9674 44.4854 44.7888 44.3069C44.6102 44.1283 44.4686 43.9163 44.3719 43.683C44.2753 43.4497 44.2255 43.1996 44.2255 42.947V5.76727Z"
        fill={`url(#${id}-0)`}
      />
      <path
        d="M12.1796 5.76727H0V41.0239C0 43.148 1.72213 44.8701 3.84618 44.8701H10.2565C10.509 44.8701 10.7591 44.8204 10.9924 44.7237C11.2257 44.6271 11.4377 44.4854 11.6163 44.3069C11.7949 44.1283 11.9365 43.9163 12.0332 43.683C12.1298 43.4497 12.1796 43.1996 12.1796 42.947V5.76727Z"
        fill="#FC413D"
      />
      <path
        d="M10.0085 1.42778C7.43377 -0.736342 3.5924 -0.403647 1.42828 2.17105C-0.735843 4.74543 -0.403148 8.58681 2.17155 10.7512L26.5557 31.2479C27.0178 31.6362 27.602 31.8492 28.2056 31.8492C28.8091 31.8492 29.3934 31.6362 29.8554 31.2479L54.2396 10.7509C56.814 8.58681 57.1467 4.74543 54.9825 2.17073C52.8184 -0.403648 48.977 -0.736342 46.4027 1.42778L28.2054 16.724L10.0085 1.42778Z"
        fill={`url(#${id}-1)`}
      />
      <defs>
        <linearGradient id={`${id}-0`} x1="50.3153" y1="5.76727" x2="50.3153" y2="44.8701" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60D673" />
          <stop offset="0.17" stopColor="#42C868" />
          <stop offset="0.39" stopColor="#0EBC5F" />
          <stop offset="0.62" stopColor="#00A9BB" />
          <stop offset="0.86" stopColor="#3C90FF" />
          <stop offset="1" stopColor="#3186FF" />
        </linearGradient>
        <linearGradient id={`${id}-1`} x1="0" y1="6.45153" x2="56.4107" y2="6.45153" gradientUnits="userSpaceOnUse">
          <stop offset="0.08" stopColor="#FF63A0" />
          <stop offset="0.3" stopColor="#FC413D" />
          <stop offset="0.5" stopColor="#FC413D" />
          <stop offset="0.65" stopColor="#FC413D" />
          <stop offset="0.72" stopColor="#FC5C30" />
          <stop offset="0.86" stopColor="#FEB10C" />
          <stop offset="0.91" stopColor="#FEC700" />
          <stop offset="0.96" stopColor="#FFDB0F" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SlackMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 2447.6 2452.5" fill="none">
      <g clipRule="evenodd" fillRule="evenodd">
        <path
          d="m897.4 0c-135.3.1-244.8 109.9-244.7 245.2-.1 135.3 109.5 245.1 244.8 245.2h244.8v-245.1c.1-135.3-109.5-245.1-244.9-245.3.1 0 .1 0 0 0m0 654h-652.6c-135.3.1-244.9 109.9-244.8 245.2-.2 135.3 109.4 245.1 244.7 245.3h652.7c135.3-.1 244.9-109.9 244.8-245.2.1-135.4-109.5-245.2-244.8-245.3z"
          fill="#36C5F0"
        />
        <path
          d="m2447.6 899.2c.1-135.3-109.5-245.1-244.8-245.2-135.3.1-244.9 109.9-244.8 245.2v245.3h244.8c135.3-.1 244.9-109.9 244.8-245.3zm-652.7 0v-654c.1-135.2-109.4-245-244.7-245.2-135.3.1-244.9 109.9-244.8 245.2v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.3z"
          fill="#2EB67D"
        />
        <path
          d="m1550.1 2452.5c135.3-.1 244.9-109.9 244.8-245.2.1-135.3-109.5-245.1-244.8-245.2h-244.8v245.2c-.1 135.2 109.5 245 244.8 245.2zm0-654.1h652.7c135.3-.1 244.9-109.9 244.8-245.2.2-135.3-109.4-245.1-244.7-245.3h-652.7c-135.3.1-244.9 109.9-244.8 245.2-.1 135.4 109.4 245.2 244.7 245.3z"
          fill="#ECB22E"
        />
        <path
          d="m0 1553.2c-.1 135.3 109.5 245.1 244.8 245.2 135.3-.1 244.9-109.9 244.8-245.2v-245.2h-244.8c-135.3.1-244.9 109.9-244.8 245.2zm652.7 0v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.2v-653.9c.2-135.3-109.4-245.1-244.7-245.3-135.4 0-244.9 109.8-244.8 245.1 0 0 0 .1 0 0"
          fill="#E01E5A"
        />
      </g>
    </svg>
  );
}

function ClickUpMark() {
  const id = "cu" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg width="16" height="16" viewBox="0 0 50 60" fill="none">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M0.5 45.9L9.6 38.9C14.4 45.2 19.6 48.1 25 48.1C30.4 48.1 35.6 45.2 40.4 38.9L49.5 45.9C42.4 55.2 34.1 59.7 25 59.7C15.9 59.7 7.6 55.2 0.5 45.9Z"
        fill={`url(#${id}-0)`}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M25 15.5L9 29.4L1.4 20.6L25 0.3L48.6 20.6L41 29.4L25 15.5Z"
        fill={`url(#${id}-1)`}
      />
      <defs>
        <linearGradient id={`${id}-0`} x1="0.5" y1="49" x2="49.5" y2="49" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8930FD" />
          <stop offset="1" stopColor="#49CCF9" />
        </linearGradient>
        <linearGradient id={`${id}-1`} x1="1.4" y1="15" x2="48.6" y2="15" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF02F0" />
          <stop offset="1" stopColor="#FFC800" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function AppFallbackMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="3" y="3" width="10" height="10" rx="2.5" />
    </svg>
  );
}

/* ---------- Embedded Styles (Clean) ---------- */

const css = `
.ui-ccc {
  --ccc-surface: var(--aui-surface, #ffffff);
  --ccc-tray: #f4f4f5;
  --ccc-ink: var(--aui-ink, #171717);
  --ccc-muted: var(--aui-muted, #737373);
  --ccc-placeholder: var(--aui-placeholder, #a3a3a3);
  --ccc-border: var(--aui-border, rgba(0, 0, 0, 0.085));
  --ccc-border-strong: var(--aui-border-strong, rgba(0, 0, 0, 0.14));
  --ccc-wash: rgba(0, 0, 0, 0.045);
  --ccc-primary: var(--aui-primary, #171717);
  --ccc-on-primary: var(--aui-on-primary, #ffffff);
  --ccc-disabled-bg: #e5e5e7;
  --ccc-disabled-fg: #a1a1aa;
  --ccc-danger: var(--aui-danger, #dc2626);
  --ccc-info: var(--aui-info, #2494ea);
  --ccc-focus: var(--aui-focus, #1d93d2);
  --ccc-menu-shadow: var(--aui-shadow-popover, 0 10px 32px -6px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.07));
  --ccc-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));

  position: relative;
  width: 100%;
  max-width: 560px;
  font-family: var(--aui-font, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: 13px;
  color: var(--ccc-ink);
  container-type: inline-size;
}

:where(.dark, [data-theme="dark"]) .ui-ccc {
  --ccc-surface: var(--aui-surface, #1d1d20);
  --ccc-tray: #151517;
  --ccc-ink: var(--aui-ink, rgba(255, 255, 255, 0.92));
  --ccc-muted: var(--aui-muted, rgba(255, 255, 255, 0.56));
  --ccc-placeholder: var(--aui-placeholder, rgba(255, 255, 255, 0.36));
  --ccc-border: var(--aui-border, rgba(255, 255, 255, 0.095));
  --ccc-border-strong: var(--aui-border-strong, rgba(255, 255, 255, 0.16));
  --ccc-wash: rgba(255, 255, 255, 0.075);
  --ccc-primary: var(--aui-primary, rgba(255, 255, 255, 0.92));
  --ccc-on-primary: var(--aui-on-primary, #141416);
  --ccc-disabled-bg: rgba(255, 255, 255, 0.08);
  --ccc-disabled-fg: rgba(255, 255, 255, 0.35);
  --ccc-danger: var(--aui-danger, #ff7a6b);
  --ccc-info: var(--aui-info, #56b5e9);
  --ccc-menu-shadow: 0 14px 36px -4px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.11);
}

.ui-ccc * { box-sizing: border-box; }
.ui-ccc button, .ui-ccc textarea { font: inherit; }

.ui-ccc__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ui-ccc__shell {
  border-radius: 16px;
  background: var(--ccc-tray);
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 2px 4px 0 rgba(0, 0, 0, 0.05);
  overflow: hidden;
}
:where(.dark, [data-theme="dark"]) .ui-ccc__shell {
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 2px 6px rgba(0, 0, 0, 0.35);
}

.ui-ccc__card {
  background: var(--ccc-surface);
  border-radius: 16px;
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 2px 0 rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  cursor: text;
}
:where(.dark, [data-theme="dark"]) .ui-ccc__card {
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.09), 0 1px 2px 0 rgba(0, 0, 0, 0.3);
}

.ui-ccc__input-wrap {
  padding: 14px 14px 0;
}

.ui-ccc__textarea {
  width: 100%;
  min-height: 40px;
  max-height: 180px;
  border: 0;
  padding: 0;
  margin: 0;
  resize: none;
  background: transparent;
  color: var(--ccc-ink);
  caret-color: var(--ccc-info);
  font-size: 13px;
  line-height: 20px;
  outline: none;
  box-shadow: none;
  display: block;
}
.ui-ccc textarea:focus,
.ui-ccc textarea:focus-visible,
.ui-ccc__textarea:focus,
.ui-ccc__textarea:focus-visible {
  outline: none;
  box-shadow: none;
}
.ui-ccc__textarea::placeholder {
  color: var(--ccc-placeholder);
}

.ui-ccc__dictation {
  min-height: 40px;
  font-size: 13px;
  line-height: 20px;
  white-space: pre-wrap;
}
.ui-ccc__dictation-solid { color: var(--ccc-ink); }
.ui-ccc__dictation-stream { color: var(--ccc-muted); }

.ui-ccc__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 10px 10px;
}
.ui-ccc__bar-left,
.ui-ccc__bar-right {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.ui-ccc__icon-btn,
.ui-ccc__pill-btn {
  height: 28px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ccc-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 140ms var(--ccc-ease), color 140ms var(--ccc-ease);
}
.ui-ccc__icon-btn { width: 28px; padding: 0; flex: none; }
.ui-ccc__pill-btn { padding: 0 9px; font-size: 13px; font-weight: 450; }
.ui-ccc__icon-btn:hover,
.ui-ccc__pill-btn:hover,
.ui-ccc__icon-btn[data-open],
.ui-ccc__pill-btn[data-open] {
  background: var(--ccc-wash);
  color: var(--ccc-ink);
}

.ui-ccc__icon-btn:focus-visible,
.ui-ccc__pill-btn:focus-visible,
.ui-ccc__send-btn:focus-visible,
.ui-ccc__rec-btn:focus-visible,
.ui-ccc__tray-btn:focus-visible,
.ui-ccc__menu-item:focus-visible {
  outline: 2px solid var(--ccc-focus);
  outline-offset: 2px;
}

.ui-ccc__approval[data-danger="true"] {
  color: var(--ccc-danger);
}
.ui-ccc__approval[data-danger="true"]:hover,
.ui-ccc__approval[data-danger="true"][data-open] {
  color: var(--ccc-danger);
  background: color-mix(in srgb, var(--ccc-danger) 10%, transparent);
}
.ui-ccc__approval-inner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  animation: uiCccBlurIn 190ms var(--ccc-ease) both;
}

@keyframes uiCccBlurIn {
  from { opacity: 0.25; filter: blur(3px); transform: translateY(1px); }
  to { opacity: 1; filter: blur(0); transform: translateY(0); }
}

.ui-ccc__model-btn {
  color: var(--ccc-ink);
  font-weight: 500;
}

.ui-ccc__send-btn {
  width: 28px;
  height: 28px;
  flex: none;
  border: 0;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: var(--ccc-primary);
  color: var(--ccc-on-primary);
  cursor: pointer;
  transition: opacity 140ms var(--ccc-ease), background 140ms var(--ccc-ease), transform 140ms var(--ccc-ease);
}
.ui-ccc__send-btn:disabled {
  background: var(--ccc-disabled-bg);
  color: var(--ccc-disabled-fg);
  cursor: not-allowed;
}
.ui-ccc__send-btn:not(:disabled):hover {
  opacity: 0.88;
}

/* Recording waveform + confirm/discard controls */
.ui-ccc__rec-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ui-ccc__wave {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
  padding: 0 6px;
}
.ui-ccc__wave span {
  width: 2.5px;
  height: 3px;
  border-radius: 99px;
  background: var(--ccc-info);
  animation: uiCccWave 950ms ease-in-out infinite;
}
@keyframes uiCccWave {
  0%, 100% { height: 3px; opacity: 0.45; }
  50% { height: 12px; opacity: 1; }
}
.ui-ccc__rec-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.ui-ccc__rec-discard {
  border: 1px solid var(--ccc-border);
  background: var(--ccc-surface);
  color: var(--ccc-ink);
}
.ui-ccc__rec-discard:hover { background: var(--ccc-wash); }
.ui-ccc__rec-use {
  border: 0;
  background: var(--ccc-primary);
  color: var(--ccc-on-primary);
}
.ui-ccc__rec-use:hover { opacity: 0.88; }

/* Bottom gray tray */
.ui-ccc__tray {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 36px;
  padding: 0 6px;
}
.ui-ccc__tray-btn {
  height: 26px;
  padding: 0 8px 0 7px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ccc-muted);
  font-size: 12px;
  line-height: 16px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  transition: background 140ms var(--ccc-ease), color 140ms var(--ccc-ease);
}
.ui-ccc__tray-btn:hover,
.ui-ccc__tray-btn[data-open] {
  background: var(--ccc-wash);
  color: var(--ccc-ink);
}
.ui-ccc__folder-btn { min-width: 0; }
.ui-ccc__folder-btn svg { flex: none; }
.ui-ccc__folder-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-ccc__apps-btn { flex-shrink: 0; gap: 10px; }
.ui-ccc__app-marks {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ui-ccc__app-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 13px;
  height: 13px;
  opacity: 1;
}
.ui-ccc__app-mark svg {
  width: 13px;
  height: 13px;
  display: block;
}

/* Floating Menus */
.ui-ccc__menu {
  position: absolute;
  z-index: 30;
  background: var(--ccc-surface);
  border-radius: 10px;
  box-shadow: var(--ccc-menu-shadow);
  padding: 4px;
  min-width: 220px;
  animation: uiCccPop 180ms var(--ccc-ease) both;
}
.ui-ccc__menu[data-above="true"] {
  border-radius: 16px;
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.06), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
}
:where(.dark, [data-theme="dark"]) .ui-ccc__menu[data-above="true"] {
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 2px 6px rgba(0, 0, 0, 0.35);
}
.ui-ccc__menu--up { bottom: 78px; transform-origin: bottom center; }
.ui-ccc[data-tray="false"] .ui-ccc__menu--up { bottom: 42px; }
.ui-ccc__menu--down { top: calc(100% + 6px); transform-origin: top center; }

.ui-ccc__menu--plus { left: 0; right: 0; width: 100%; }
.ui-ccc__menu--plus.ui-ccc__menu--up { bottom: calc(100% + 6px); }
.ui-ccc__menu--approval { left: 28px; width: min(390px, 100%); }
.ui-ccc__menu--model { right: 56px; width: 244px; }
.ui-ccc__menu--folder { left: 0; width: 230px; }
.ui-ccc__menu--folder.ui-ccc__menu--up { bottom: 40px; }
.ui-ccc__menu--apps { right: 0; width: 228px; }
.ui-ccc__menu--apps.ui-ccc__menu--up { bottom: 40px; }

.ui-ccc__menu--up.ui-ccc__menu--plus,
.ui-ccc__menu--up.ui-ccc__menu--folder { transform-origin: bottom left; }
.ui-ccc__menu--up.ui-ccc__menu--model,
.ui-ccc__menu--up.ui-ccc__menu--apps { transform-origin: bottom right; }
.ui-ccc__menu--down.ui-ccc__menu--plus,
.ui-ccc__menu--down.ui-ccc__menu--folder { transform-origin: top left; }
.ui-ccc__menu--down.ui-ccc__menu--model,
.ui-ccc__menu--down.ui-ccc__menu--apps { transform-origin: top right; }

@keyframes uiCccPop {
  from { opacity: 0; transform: scale(0.97) translateY(4px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.ui-ccc__menu-scroll {
  position: relative;
  max-height: 292px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.ui-ccc__menu--plus .ui-ccc__menu-scroll {
  max-height: 152px;
}
.ui-ccc__menu--plus .ui-ccc__menu-scroll[data-more="true"]::after {
  content: "";
  position: sticky;
  display: block;
  bottom: 0;
  left: 0;
  right: 0;
  height: 28px;
  margin-top: -28px;
  background: linear-gradient(to bottom, color-mix(in srgb, var(--ccc-surface) 0%, transparent), var(--ccc-surface) 90%);
  pointer-events: none;
  z-index: 2;
}
.ui-ccc__menu-fill {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  border-radius: 6px;
  background: var(--ccc-wash);
  pointer-events: none;
  z-index: 0;
  transition: transform 190ms cubic-bezier(0.25, 1, 0.3, 1), height 190ms cubic-bezier(0.25, 1, 0.3, 1), opacity 160ms ease-out;
}
.ui-ccc__menu-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 8px 6px;
  font-size: 12px;
  color: var(--ccc-muted);
}
.ui-ccc__learn {
  border: 0;
  background: transparent;
  color: var(--ccc-muted);
  font-size: 12px;
  padding: 2px 4px;
  border-radius: 5px;
  cursor: pointer;
}
.ui-ccc__learn:hover { color: var(--ccc-ink); background: var(--ccc-wash); }

.ui-ccc__menu-group {
  padding: 6px 8px 2px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  color: var(--ccc-muted);
}
.ui-ccc__menu-group--gap {
  margin-top: 4px;
}

.ui-ccc__menu-item {
  position: relative;
  z-index: 1;
  width: 100%;
  border: 0;
  border-radius: 6px;
  padding: 6px 8px;
  background: transparent;
  color: var(--ccc-ink);
  display: flex;
  align-items: flex-start;
  gap: 10px;
  text-align: left;
  cursor: pointer;
  transition: color 110ms var(--ccc-ease);
}
.ui-ccc__menu-item[data-danger="true"] .ui-ccc__menu-label,
.ui-ccc__menu-item[data-danger="true"] .ui-ccc__menu-ico {
  color: var(--ccc-danger);
}

.ui-ccc__menu-ico {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ccc-muted);
  margin-top: 2px;
  flex: none;
}
.ui-ccc__menu-ico svg {
  width: 16px;
  height: 16px;
  display: block;
}
.ui-ccc__menu-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ui-ccc__menu[data-inline="true"] .ui-ccc__menu-text {
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
}
.ui-ccc__menu-label {
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
  white-space: nowrap;
  flex-shrink: 0;
}
.ui-ccc__menu-detail {
  font-size: 12px;
  line-height: 1.4;
  color: var(--ccc-muted);
}
.ui-ccc__menu[data-inline="true"] .ui-ccc__menu-detail {
  font-size: 13px;
  line-height: 20px;
  color: var(--ccc-placeholder);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-ccc__menu-check {
  margin-left: auto;
  color: var(--ccc-ink);
  display: inline-flex;
  align-items: center;
  margin-top: 2px;
  flex: none;
}
.ui-ccc__menu-check svg {
  width: 16px;
  height: 16px;
  display: block;
}

@container (max-width: 400px) {
  .ui-ccc__approval-label { display: none; }
  .ui-ccc__approval { width: 28px; padding: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .ui-ccc__approval-inner,
  .ui-ccc__menu,
  .ui-ccc__wave span {
    animation: none;
  }
  .ui-ccc__wave span { height: 6px; opacity: 0.7; }
  .ui-ccc * { transition-duration: 1ms !important; }
}
`;
