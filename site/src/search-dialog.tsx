import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  File01Icon,
  SparklesIcon,
  Layers01Icon,
  Image01Icon,
  BookOpen01Icon,
} from "@hugeicons/core-free-icons";
import { catalog } from "./catalog";

type ScopeId = "all" | "docs" | "agents" | "components" | "visuals";

type SearchEntry = {
  id: string;
  title: string;
  description?: string;
  path: string;
  scope: Exclude<ScopeId, "all">;
  group: string;
  kind: "page" | "heading";
  keywords: string;
  parentId?: string;
};

const scopes: { id: ScopeId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "docs", label: "Docs" },
  { id: "agents", label: "Agent UI" },
  { id: "components", label: "Components" },
  { id: "visuals", label: "Visuals" },
];

const docsIndex: SearchEntry[] = [
  {
    id: "doc-intro",
    title: "Introduction",
    description: "What YOHO Design is, how the 75 component families are organized, and how to read a component page.",
    path: "/docs",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "introduction overview open source react 19 single file mit catalog",
  },
  {
    id: "doc-install",
    title: "Installation",
    description: "Add self-contained React 19 components via shadcn CLI, @yoho short names, or manual TSX copy.",
    path: "/docs/installation",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "install installation setup shadcn cli npm pnpm yarn bun components.json @yoho",
  },
  {
    id: "doc-install-short",
    title: "Configure @yoho short names",
    path: "/docs/installation",
    scope: "docs",
    group: "Docs",
    kind: "heading",
    parentId: "doc-install",
    keywords: "short names namespace @yoho registries components.json",
  },
  {
    id: "doc-theming",
    title: "Theming",
    description: "Customize --aui-* CSS variables, Clean vs Classic visual styles, and automatic dark mode.",
    path: "/docs/theming",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "theming theme css variables tokens aui dark mode clean classic brand colors",
  },
  {
    id: "doc-theming-dark",
    title: "Dark mode",
    path: "/docs/theming",
    scope: "docs",
    group: "Docs",
    kind: "heading",
    parentId: "doc-theming",
    keywords: "dark mode data-theme .dark toggle theme",
  },
  {
    id: "doc-theming-tokens",
    title: "Design tokens (--aui-*)",
    path: "/docs/theming",
    scope: "docs",
    group: "Docs",
    kind: "heading",
    parentId: "doc-theming",
    keywords: "design tokens css variables --aui-primary --aui-surface --aui-ink --aui-radius",
  },
  {
    id: "doc-a11y",
    title: "Accessibility",
    description: "Semantic HTML elements, keyboard navigation, focus indicators and prefers-reduced-motion behavior.",
    path: "/docs/accessibility",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "accessibility a11y keyboard focus-visible aria reduced motion tab escape",
  },
  {
    id: "doc-ai",
    title: "Using with AI",
    description: "Connect Claude Code, Cursor, VS Code, or Codex to the @yoho registry via shadcn MCP and llms.txt.",
    path: "/docs/ai",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "ai mcp server claude code cursor codex llms.txt registry.json prompt",
  },
  {
    id: "doc-ai-mcp",
    title: "Connect shadcn MCP",
    path: "/docs/ai",
    scope: "docs",
    group: "Docs",
    kind: "heading",
    parentId: "doc-ai",
    keywords: "mcp server claude mcp add mcp.json config.toml",
  },
  {
    id: "doc-skill",
    title: "Agent Skill",
    description: "Install the YOHO Design SKILL.md workflow so coding agents discover and wire components cleanly.",
    path: "/docs/agent-skill",
    scope: "docs",
    group: "Docs",
    kind: "page",
    keywords: "agent skill SKILL.md curl install workflow",
  },
];

function scopeForGroup(group: string): Exclude<ScopeId, "all"> {
  if (group === "agents" || group === "chat") return "agents";
  if (group === "illustrations" || group === "motion") return "visuals";
  return "components";
}

function groupTitleForScope(scope: Exclude<ScopeId, "all">): string {
  switch (scope) {
    case "docs":
      return "Docs";
    case "agents":
      return "Agent UI";
    case "components":
      return "Components";
    case "visuals":
      return "Visuals";
  }
}

const catalogEntries: SearchEntry[] = catalog.map((item) => {
  const scope = scopeForGroup(item.group);
  return {
    id: `comp-${item.slug}`,
    title: item.title,
    description: item.description,
    path: `/component/${item.slug}`,
    scope,
    group: groupTitleForScope(scope),
    kind: "page",
    keywords: `${item.slug} ${item.title} ${item.description} ${item.category} ${item.folder} ${item.variants.join(" ")}`.toLowerCase(),
  };
});

const allEntries: SearchEntry[] = [...docsIndex, ...catalogEntries];
const totalPagesCount = docsIndex.filter((e) => e.kind === "page").length + catalogEntries.length;

const curatedIds = [
  "doc-intro",
  "doc-install",
  "doc-ai",
  "comp-tool-call-card",
  "comp-decision-inbox",
  "comp-thinking-loader",
  "comp-button",
  "comp-dialog",
  "comp-code-block",
  "comp-model-orbit",
  "comp-integration-beam",
  "comp-number-ticker",
];

function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <span key={idx} className="cmd-match">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function EntryIcon({ entry }: { entry: SearchEntry }) {
  if (entry.kind === "heading") {
    return <span className="cmd-hash" aria-hidden="true">#</span>;
  }
  const icon =
    entry.scope === "docs"
      ? BookOpen01Icon
      : entry.scope === "agents"
        ? SparklesIcon
        : entry.scope === "visuals"
          ? Image01Icon
          : entry.id.startsWith("comp-")
            ? File01Icon
            : Layers01Icon;
  return (
    <span className="cmd-item-icon" aria-hidden="true">
      <HugeiconsIcon icon={icon} size={15} strokeWidth={1.7} />
    </span>
  );
}

export function SearchTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="cmd-trigger"
      onClick={onOpen}
      aria-label="Search components and documentation"
      aria-keyshortcuts="Meta+K Control+K"
    >
      <HugeiconsIcon icon={Search01Icon} size={14} strokeWidth={1.8} />
      <span className="cmd-trigger-label">Search...</span>
      <span className="cmd-kbd-group" aria-hidden="true">
        <kbd>⌘</kbd>
        <kbd>K</kbd>
      </span>
    </button>
  );
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<ScopeId>("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setScope("all");
    setSelectedIdx(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const { groups, flatItems } = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const tokens = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];

    let matched: SearchEntry[];
    if (!tokens.length) {
      if (scope === "all") {
        matched = curatedIds
          .map((id) => allEntries.find((e) => e.id === id))
          .filter((e): e is SearchEntry => Boolean(e));
      } else {
        matched = allEntries.filter((e) => e.scope === scope && e.kind === "page");
      }
    } else {
      const scoped = scope === "all" ? allEntries : allEntries.filter((e) => e.scope === scope);
      const scored = scoped
        .map((entry) => {
          const titleLower = entry.title.toLowerCase();
          const descLower = (entry.description ?? "").toLowerCase();
          const pathLower = entry.path.toLowerCase();
          const hay = `${titleLower} ${descLower} ${pathLower} ${entry.keywords}`;
          if (!tokens.every((t) => hay.includes(t))) return null;
          let score = 0;
          if (titleLower === trimmed) score += 100;
          else if (titleLower.startsWith(trimmed)) score += 60;
          else if (titleLower.includes(trimmed)) score += 35;
          if (pathLower.includes(trimmed)) score += 20;
          if (descLower.includes(trimmed)) score += 12;
          if (entry.kind === "page") score += 10;
          return { entry, score };
        })
        .filter((x): x is { entry: SearchEntry; score: number } => Boolean(x))
        .sort((a, b) => b.score - a.score);

      // Keep nested headings directly beneath their parent page when both match
      const pageHits = scored.filter((s) => s.entry.kind === "page");
      const headingHits = scored.filter((s) => s.entry.kind === "heading");
      const ordered: SearchEntry[] = [];
      const placedHeadings = new Set<string>();
      for (const { entry } of pageHits) {
        ordered.push(entry);
        for (const h of headingHits) {
          if (h.entry.parentId === entry.id) {
            ordered.push(h.entry);
            placedHeadings.add(h.entry.id);
          }
        }
      }
      for (const h of headingHits) {
        if (!placedHeadings.has(h.entry.id)) ordered.push(h.entry);
      }
      matched = ordered.slice(0, 24);
    }

    const grouped = new Map<string, SearchEntry[]>();
    if (tokens.length) {
      if (matched.length) grouped.set("Results", matched);
    } else {
      for (const entry of matched) {
        const list = grouped.get(entry.group) ?? [];
        list.push(entry);
        grouped.set(entry.group, list);
      }
    }

    const outGroups = Array.from(grouped.entries()).map(([label, items]) => ({ label, items }));
    const outFlat = outGroups.flatMap((g) => g.items);
    return { groups: outGroups, flatItems: outFlat };
  }, [query, scope]);

  const trimmedQuery = query.trim();
  const isNoResults = trimmedQuery.length > 0 && flatItems.length === 0;
  const selectableCount = isNoResults ? 1 : flatItems.length;

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, scope]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('[data-selected="true"]');
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx, open]);

  function openEntry(entry: SearchEntry) {
    onClose();
    navigate(entry.path);
  }

  function openFallbackLibrary() {
    const q = trimmedQuery;
    onClose();
    navigate(`/library?q=${encodeURIComponent(q)}`);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (selectableCount > 0) setSelectedIdx((i) => (i + 1) % selectableCount);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (selectableCount > 0) setSelectedIdx((i) => (i - 1 + selectableCount) % selectableCount);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (isNoResults) {
        openFallbackLibrary();
      } else if (flatItems[selectedIdx]) {
        openEntry(flatItems[selectedIdx]);
      }
    }
  }

  if (!open) return null;

  let runningIndex = -1;

  return (
    <div className="cmd-portal" onKeyDown={handleKeyDown}>
      <div className="cmd-overlay" onClick={onClose} aria-hidden="true" />
      <div
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search YOHO Design"
      >
        {/* Row 1: Search Input */}
        <div className="cmd-input-row">
          <span className="cmd-input-icon" aria-hidden="true">
            <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.8} />
          </span>
          <input
            ref={inputRef}
            className="cmd-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={120}
            placeholder="Search components, docs, or styles…"
            aria-label="Search components and docs"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="cmd-esc-btn"
            onClick={onClose}
            aria-label="Close search"
          >
            <kbd>Esc</kbd>
          </button>
        </div>

        {/* Row 2: Scope Filter Pills */}
        <div className="cmd-scopes" role="group" aria-label="Search scope">
          {scopes.map((s) => (
            <button
              key={s.id}
              type="button"
              className={scope === s.id ? "cmd-scope-pill active" : "cmd-scope-pill"}
              aria-pressed={scope === s.id}
              onClick={() => {
                setScope(s.id);
                inputRef.current?.focus();
              }}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Row 3: Scrollable List */}
        <div className="cmd-list" ref={listRef} role="listbox">
          {isNoResults ? (
            <div className="cmd-empty-wrap">
              <div className="cmd-empty-msg">No results for “{trimmedQuery}”</div>
              <button
                type="button"
                role="option"
                aria-selected={selectedIdx === 0}
                data-selected={selectedIdx === 0 ? "true" : "false"}
                className="cmd-item cmd-item-compact"
                onMouseMove={() => setSelectedIdx(0)}
                onClick={openFallbackLibrary}
              >
                <span className="cmd-item-icon" aria-hidden="true">
                  <HugeiconsIcon icon={SparklesIcon} size={15} strokeWidth={1.7} />
                </span>
                <span className="cmd-item-body">
                  <span className="cmd-item-title">Filter “{trimmedQuery}” in Library</span>
                </span>
                <span className="cmd-enter-hint" aria-hidden="true">↵</span>
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <div className="cmd-group" key={group.label}>
                <div className="cmd-group-heading">{group.label}</div>
                {group.items.map((entry) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isSelected = idx === selectedIdx;
                  const isHeading = entry.kind === "heading";
                  const showDesc = Boolean(trimmedQuery && entry.description && !isHeading);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-selected={isSelected ? "true" : "false"}
                      className={
                        isHeading
                          ? "cmd-item cmd-item-heading"
                          : showDesc
                            ? "cmd-item cmd-item-rich"
                            : "cmd-item"
                      }
                      onMouseMove={() => {
                        if (selectedIdx !== idx) setSelectedIdx(idx);
                      }}
                      onClick={() => openEntry(entry)}
                    >
                      <EntryIcon entry={entry} />
                      <span className="cmd-item-body">
                        <span className="cmd-item-title">
                          {highlightMatch(entry.title, trimmedQuery)}
                        </span>
                        {showDesc && (
                          <span className="cmd-item-desc">
                            {highlightMatch(entry.description!, trimmedQuery)}
                          </span>
                        )}
                        {!isHeading && (
                          <span className="cmd-item-path">
                            {highlightMatch(entry.path, trimmedQuery)}
                          </span>
                        )}
                      </span>
                      <span className="cmd-enter-hint" aria-hidden="true">↵</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Row 4: Footer */}
        <div className="cmd-footer">
          <span className="cmd-footer-hint">
            <span className="cmd-footer-arrows" aria-hidden="true">↑ ↓</span>
            <span>Navigate</span>
          </span>
          <span className="cmd-footer-hint">
            <span className="cmd-footer-arrows" aria-hidden="true">↵</span>
            <span>Open</span>
          </span>
          <span className="cmd-footer-status" role="status">
            {trimmedQuery
              ? `${flatItems.length} ${flatItems.length === 1 ? "result" : "results"}`
              : `${totalPagesCount} pages`}
          </span>
        </div>
      </div>
    </div>
  );
}
