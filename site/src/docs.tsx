import { useEffect, useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  ArrowLeft01Icon,
  Copy01Icon,
  Tick01Icon,
  File01Icon,
  CodeIcon,
  SparklesIcon,
  BookOpen01Icon,
} from "@hugeicons/core-free-icons";
import { catalog, categories, variantCount, siteOrigin, GITHUB_URL } from "./catalog";

const Icon = ({ name, size = 16 }: { name: typeof ArrowRight01Icon; size?: number }) => (
  <HugeiconsIcon icon={name} size={size} strokeWidth={1.7} />
);

type DocPageId = "introduction" | "installation" | "theming" | "accessibility" | "ai" | "agent-skill";
type PackageManager = "npm" | "pnpm" | "yarn" | "bun";

const docPages: { id: DocPageId; path: string; title: string; subtitle: string }[] = [
  {
    id: "introduction",
    path: "/docs",
    title: "Introduction",
    subtitle: "What YOHO Design is, how the library is organized, and how to use each component page.",
  },
  {
    id: "installation",
    path: "/docs/installation",
    title: "Installation",
    subtitle: "Add self-contained React 19 components to your project via shadcn CLI or manual copy.",
  },
  {
    id: "theming",
    path: "/docs/theming",
    title: "Theming",
    subtitle: "Customize colors, surfaces, radii and dark mode using YOHO Design's CSS variables.",
  },
  {
    id: "accessibility",
    path: "/docs/accessibility",
    title: "Accessibility",
    subtitle: "Semantic markup, keyboard navigation, focus indicators and reduced-motion behavior.",
  },
  {
    id: "ai",
    path: "/docs/ai",
    title: "Using with AI",
    subtitle: "Connect Claude Code, Cursor, Codex or any MCP client to the YOHO Design registry.",
  },
  {
    id: "agent-skill",
    path: "/docs/agent-skill",
    title: "Agent Skill",
    subtitle: "Give AI coding agents a reusable SKILL.md workflow for discovering and installing components.",
  },
];

const pmRunners: Record<PackageManager, string> = {
  npm: "npx",
  pnpm: "pnpm dlx",
  yarn: "yarn dlx",
  bun: "bunx --bun",
};

const tokenGroups = [
  {
    group: "Ink & Typography",
    rows: [
      { token: "--aui-ink", role: "Primary text and headings", light: "#171717", dark: "rgba(255,255,255,0.9)" },
      { token: "--aui-muted", role: "Secondary copy, labels and icons", light: "#737373", dark: "rgba(255,255,255,0.62)" },
      { token: "--aui-subtle", role: "Tertiary metadata and timestamps", light: "#a3a3a3", dark: "rgba(255,255,255,0.42)" },
      { token: "--aui-placeholder", role: "Input placeholder text", light: "#a3a3a3", dark: "rgba(255,255,255,0.36)" },
      { token: "--aui-font", role: "UI sans-serif font stack", light: "Inter, system-ui", dark: "Inter, system-ui" },
      { token: "--aui-font-mono", role: "Monospace for tool names, JSON & shortcuts", light: "ui-monospace, Menlo", dark: "ui-monospace, Menlo" },
    ],
  },
  {
    group: "Surfaces & Borders",
    rows: [
      { token: "--aui-surface", role: "Card, button and popover surface", light: "#ffffff", dark: "#1c1c1e" },
      { token: "--aui-overlay", role: "Modal backdrop scrim", light: "rgba(0,0,0,0.35)", dark: "rgba(0,0,0,0.6)" },
      { token: "--aui-border", role: "Default 1px hairline border", light: "rgba(0,0,0,0.09)", dark: "rgba(255,255,255,0.1)" },
      { token: "--aui-border-strong", role: "Hover / elevated control border", light: "rgba(0,0,0,0.16)", dark: "rgba(255,255,255,0.16)" },
      { token: "--aui-primary", role: "Primary solid button & active fill", light: "#171717", dark: "rgba(255,255,255,0.9)" },
      { token: "--aui-on-primary", role: "Text / icon placed on primary fill", light: "#ffffff", dark: "#161618" },
      { token: "--aui-focus", role: "Keyboard :focus-visible ring color", light: "#1d93d2", dark: "#56b5e9" },
    ],
  },
  {
    group: "Status & Geometry",
    rows: [
      { token: "--aui-info / --aui-info-soft", role: "Running agents, active spinners & info pills", light: "#1d93d2", dark: "#56b5e9" },
      { token: "--aui-success / --aui-success-soft", role: "Completed steps and verified results", light: "#16a34a", dark: "#4ade80" },
      { token: "--aui-warning / --aui-warning-soft", role: "Pending human decisions and cautions", light: "#d97706", dark: "#fbbf24" },
      { token: "--aui-danger / --aui-danger-soft", role: "Failed tool calls and destructive actions", light: "#dc2626", dark: "#ff8a7a" },
      { token: "--aui-radius-sm / --aui-radius / --aui-radius-lg", role: "Control, card and dialog corner radii", light: "6px / 10px / 14px", dark: "6px / 10px / 14px" },
      { token: "--aui-shadow-card / --aui-shadow-popover", role: "Subtle surface and floating layer elevation", light: "Hairline shadow", dark: "Deep dark shadow" },
      { token: "--aui-ease", role: "Standard state transition easing curve", light: "cubic-bezier(0.22,1,0.36,1)", dark: "cubic-bezier(0.22,1,0.36,1)" },
    ],
  },
];

function CodeCard({ label, code }: { label?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="doc-code-card">
      <div className="doc-code-head">
        <span>{label ?? "Code"}</span>
        <button type="button" className="doc-copy-btn" onClick={handleCopy}>
          <Icon name={copied ? Tick01Icon : Copy01Icon} size={13} />
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function PmTabs({ pm, onChange }: { pm: PackageManager; onChange: (pm: PackageManager) => void }) {
  return (
    <div className="doc-pm-tabs" role="tablist" aria-label="Package manager">
      {(["npm", "pnpm", "yarn", "bun"] as PackageManager[]).map((item) => (
        <button
          key={item}
          type="button"
          role="tab"
          aria-selected={pm === item}
          className={pm === item ? "active" : ""}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

function isColorSwatch(val: string) {
  return val.startsWith("#") || val.startsWith("rgba(");
}

export function DocsLayout({ forcedPage }: { forcedPage?: DocPageId }) {
  const { section } = useParams();
  const pageId: DocPageId =
    forcedPage ??
    (docPages.some((p) => p.id === section) ? (section as DocPageId) : "introduction");

  const [pm, setPm] = useState<PackageManager>("npm");
  const [skillContent, setSkillContent] = useState<string>("");
  const origin = siteOrigin;
  const runner = pmRunners[pm];

  const currentIdx = docPages.findIndex((p) => p.id === pageId);
  const current = docPages[currentIdx] ?? docPages[0];
  const prevPage = currentIdx > 0 ? docPages[currentIdx - 1] : null;
  const nextPage = currentIdx < docPages.length - 1 ? docPages[currentIdx + 1] : null;

  useEffect(() => {
    if (pageId !== "agent-skill") return;
    const controller = new AbortController();
    fetch("/skills/yoho-design/SKILL.md", { signal: controller.signal })
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => setSkillContent(text))
      .catch(() => {});
    return () => controller.abort();
  }, [pageId]);

  const registryJson = JSON.stringify(
    {
      registries: {
        "@yoho": `${origin}/r/{name}.json`,
      },
    },
    null,
    2,
  );

  const manualComponentsJson = JSON.stringify(
    {
      $schema: "https://ui.shadcn.com/schema.json",
      style: "new-york",
      tsx: true,
      aliases: {
        components: "@/components",
        ui: "@/components/ui",
        utils: "@/lib/utils",
      },
      registries: {
        "@yoho": `${origin}/r/{name}.json`,
      },
    },
    null,
    2,
  );

  const mcpJson = JSON.stringify(
    {
      mcpServers: {
        shadcn: {
          command: "npx",
          args: ["shadcn@latest", "mcp"],
        },
      },
    },
    null,
    2,
  );

  const codexToml = `[mcp_servers.shadcn]
command = "npx"
args = ["shadcn@latest", "mcp"]`;

  const brandOverrideCss = `:root {
  --aui-primary: #0f172a;
  --aui-on-primary: #ffffff;
  --aui-info: #2563eb;
  --aui-focus: #2563eb;
  --aui-radius: 10px;
}

.dark,
[data-theme="dark"] {
  --aui-primary: #f8fafc;
  --aui-on-primary: #0f172a;
  --aui-surface: #14161a;
  --aui-info: #60a5fa;
}`;

  const usageSnippet = `import { ToolCallCard } from "@/components/ui/tool-call-card-clean";

export function AgentRun() {
  return (
    <ToolCallCard
      name="search_web"
      status="success"
      summary="Found 12 relevant benchmark sources"
      duration={1240}
      args={{ query: "AI agent design patterns" }}
      result={{ sources: 12, relevant: true }}
    />
  );
}`;

  return (
    <main id="main" className="docs-shell">
      <aside className="docs-nav-rail" aria-label="Documentation navigation">
        <div className="docs-rail-sticky">
          <div className="docs-rail-group">
            <span className="docs-rail-heading">
              <Icon name={BookOpen01Icon} size={14} />
              <span>Documentation</span>
            </span>
            {docPages.map((page) => (
              <NavLink
                key={page.id}
                to={page.path}
                end={page.path === "/docs"}
                className={({ isActive }) =>
                  isActive || (page.id === "introduction" && pageId === "introduction") || (page.id === "ai" && pageId === "ai")
                    ? "docs-rail-link active"
                    : "docs-rail-link"
                }
              >
                {page.title}
              </NavLink>
            ))}
          </div>

          <div className="docs-rail-divider" />

          <div className="docs-rail-group">
            <span className="docs-rail-heading">
              <Icon name={CodeIcon} size={14} />
              <span>Quick Links</span>
            </span>
            <Link className="docs-rail-link" to="/library">
              Component library <small>{catalog.length}</small>
            </Link>
            <a className="docs-rail-link" href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub <Icon name={ArrowUpRight01Icon} size={13} />
            </a>
            <a className="docs-rail-link" href="/r/registry.json">
              Registry JSON <Icon name={ArrowUpRight01Icon} size={13} />
            </a>
            <a className="docs-rail-link" href="/llms.txt">
              llms.txt <Icon name={ArrowUpRight01Icon} size={13} />
            </a>
            <a className="docs-rail-link" href="/LICENSE.txt">
              MIT License <Icon name={ArrowUpRight01Icon} size={13} />
            </a>
          </div>
        </div>
      </aside>

      <article className="docs-article">
        <div className="docs-mobile-nav">
          {docPages.map((page) => (
            <Link
              key={page.id}
              to={page.path}
              className={page.id === pageId ? "docs-mobile-pill active" : "docs-mobile-pill"}
            >
              {page.title}
            </Link>
          ))}
        </div>

        <div className="breadcrumb-line">
          <Link to="/docs">Docs</Link>
          <span>▸</span>
          <span>{current.title}</span>
        </div>

        <header className="docs-header">
          <h1>{current.title}</h1>
          <p className="docs-subtitle">{current.subtitle}</p>
        </header>

        {/* ---------- 1. INTRODUCTION ---------- */}
        {pageId === "introduction" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>What YOHO Design is</h2>
              <p>
                YOHO Design is an open-source library of <strong>{catalog.length}</strong> React 19 component families ({variantCount} source variants) built for AI agents and the applications around them. Install any component through the shadcn CLI or copy its source by hand — each item lands in your repository as a single TypeScript file with its CSS embedded inside.
              </p>
              <p>
                Every interactive preview on this site imports and runs the exact TSX file you install, so the keyboard behavior, visual states, Clean/Classic styles and motion you test here are identical to what runs in your app.
              </p>
            </section>

            <section className="docs-sec">
              <h2>How it is organized</h2>
              <p>
                The catalog spans four source folders: <strong>Components</strong> for agent workflows and application primitives, <strong>Blocks</strong> for reusable page sections, <strong>Illustrations</strong> for interactive scenes, and <strong>Motion</strong> for text, numeric and loading effects. All {catalog.length} families are grouped into 9 categories:
              </p>

              <div className="doc-table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Components</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => {
                      const items = catalog.filter((i) => i.group === cat.id);
                      return (
                        <tr key={cat.id}>
                          <td className="doc-table-cat">
                            <Link to={`/library/${cat.id}`}>{cat.label}</Link>
                            <small>{items.length}</small>
                          </td>
                          <td className="doc-table-items">
                            {items.map((item, idx) => (
                              <span key={item.slug}>
                                <Link to={`/component/${item.slug}`}>{item.title}</Link>
                                {idx < items.length - 1 ? ", " : ""}
                              </span>
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="docs-sec">
              <h2>Reading a component page</h2>
              <ul className="doc-list">
                <li>
                  <strong>Preview &amp; Source code</strong> — Interact with the live React example, reset stateful demos, or switch directly to the Source code tab to inspect props and embedded CSS.
                </li>
                <li>
                  <strong>Clean &amp; Classic styles</strong> — Supported components include both a crisp hairline <code>Clean</code> variant (<code>*-clean.tsx</code>) and a tactile <code>Classic</code> variant (<code>*.tsx</code>). Switch styles in the toolbar to update the preview, source and install command together.
                </li>
                <li>
                  <strong>One-line installation</strong> — Copy the shadcn CLI command or download the standalone <code>.tsx</code> file directly.
                </li>
                <li>
                  <strong>Instant search</strong> — Press <kbd>⌘K</kbd> (or <kbd>Ctrl+K</kbd>) from any page to jump straight into component search.
                </li>
              </ul>
            </section>

            <section className="docs-sec">
              <h2>Open source &amp; ownership</h2>
              <p>
                Every component in YOHO Design is free and released under the <a className="doc-inline-link" href="/LICENSE.txt">MIT License</a> on <a className="doc-inline-link" href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub ↗</a>. Because files are copied into your own codebase rather than hidden behind a black-box dependency, you have full ownership to adapt markup, tokens and state handling. Preserve the MIT copyright header included in distributed files.
              </p>
            </section>

            <section className="docs-sec">
              <h2>Next steps</h2>
              <div className="doc-next-grid">
                <Link className="doc-next-card" to="/docs/installation">
                  <strong>Installation</strong>
                  <span>Configure shadcn CLI or @yoho short names in two minutes.</span>
                  <Icon name={ArrowRight01Icon} size={15} />
                </Link>
                <Link className="doc-next-card" to="/docs/theming">
                  <strong>Theming</strong>
                  <span>Override --aui-* tokens and enable automatic dark mode.</span>
                  <Icon name={ArrowRight01Icon} size={15} />
                </Link>
                <Link className="doc-next-card" to="/docs/ai">
                  <strong>Using with AI</strong>
                  <span>Wire up shadcn MCP, llms.txt and the YOHO Agent Skill.</span>
                  <Icon name={ArrowRight01Icon} size={15} />
                </Link>
              </div>
            </section>
          </div>
        )}

        {/* ---------- 2. INSTALLATION ---------- */}
        {pageId === "installation" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>Requirements</h2>
              <p>
                YOHO Design targets <strong>React 19</strong> and TypeScript (Vite, Next.js, Remix, or any modern React bundler). Each component uses React 19&apos;s hoisted <code>&lt;style href=&quot;...&quot; precedence=&quot;default&quot;&gt;</code> tag, so <strong>no Tailwind setup, PostCSS plugin, or global stylesheet import is required</strong>.
              </p>
            </section>

            <section className="docs-sec">
              <h2>1. Initialize components.json</h2>
              <p>
                If your project does not already have shadcn initialized, run the init command or create a minimal <code>components.json</code> at your project root.
              </p>
              <PmTabs pm={pm} onChange={setPm} />
              <CodeCard label="Terminal" code={`${runner} shadcn@latest init`} />
              <CodeCard label="components.json" code={manualComponentsJson} />
            </section>

            <section className="docs-sec">
              <h2>2. Install a component</h2>
              <p>
                Install any of the {variantCount} source variants directly from the public registry URL. Append <code>-clean</code> for the Clean style, or omit it for Classic / default items.
              </p>
              <PmTabs pm={pm} onChange={setPm} />
              <CodeCard
                label="Terminal"
                code={`${runner} shadcn@latest add ${origin}/r/tool-call-card-clean.json`}
              />
              <p>Import the installed file directly into your React tree — styles are injected automatically once per component:</p>
              <CodeCard label="app/agent-run.tsx" code={usageSnippet} />
            </section>

            <section className="docs-sec">
              <h2>3. Optional: Configure @yoho short names</h2>
              <p>
                Register the <code>@yoho</code> namespace in <code>components.json</code> so you and your coding agents can install components by short name without pasting full URLs.
              </p>
              <CodeCard label="components.json" code={registryJson} />
              <PmTabs pm={pm} onChange={setPm} />
              <CodeCard
                label="Terminal"
                code={`${runner} shadcn@latest add @yoho/tool-call-card-clean @yoho/decision-inbox-clean`}
              />
            </section>

            <section className="docs-sec">
              <h2>4. Manual copy &amp; paste</h2>
              <p>
                Prefer not to use the shadcn CLI? Open any component in the <Link className="doc-inline-link" to="/library">Library</Link>, pick <strong>Clean</strong> or <strong>Classic</strong>, switch to the <strong>Source code</strong> tab, and click <strong>Copy source</strong> or <strong>Download TSX</strong>. Drop the file anywhere in your repository and import it directly.
              </p>
            </section>
          </div>
        )}

        {/* ---------- 3. THEMING ---------- */}
        {pageId === "theming" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>Self-contained styles &amp; dual variants</h2>
              <p>
                Every component carries its own scoped stylesheet using React 19&apos;s native style hoisting, so adding a component never conflicts with Tailwind CSS, CSS Modules, or existing resets. Supported components ship in two visual systems:
              </p>
              <ul className="doc-list">
                <li>
                  <strong>Clean (<code>*-clean.tsx</code>)</strong> — Crisp white surfaces, hairline borders, quiet spacing and minimal chrome. Ideal for airy modern workspaces.
                </li>
                <li>
                  <strong>Classic (<code>*.tsx</code>)</strong> — Softly recessed trays, tactile elevation and warmer surface hierarchy.
                </li>
              </ul>
            </section>

            <section className="docs-sec">
              <h2>Dark mode</h2>
              <p>
                Every component listens automatically to <code>:where(.dark, [data-theme=&quot;dark&quot;])</code> on any ancestor element (typically <code>&lt;html&gt;</code>). No extra theme provider or context wrapper is required.
              </p>
              <CodeCard
                label="Toggle dark mode"
                code={`// Works with either class or data attribute
document.documentElement.dataset.theme = "dark";
// or
document.documentElement.classList.add("dark");`}
              />
            </section>

            <section className="docs-sec">
              <h2>Design tokens (--aui-*)</h2>
              <p>
                All YOHO Design components read from a shared set of optional <code>--aui-*</code> CSS variables with built-in fallbacks. Define only the tokens you want to customize in your global stylesheet:
              </p>

              {tokenGroups.map((group) => (
                <div key={group.group} className="doc-token-group">
                  <h3>{group.group}</h3>
                  <div className="doc-table-wrap">
                    <table className="doc-table doc-token-table">
                      <thead>
                        <tr>
                          <th>Token</th>
                          <th>Role</th>
                          <th>Light fallback</th>
                          <th>Dark fallback</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((row) => (
                          <tr key={row.token}>
                            <td>
                              <code className="doc-token-code">{row.token}</code>
                            </td>
                            <td>{row.role}</td>
                            <td>
                              <span className="doc-swatch-val">
                                {isColorSwatch(row.light) && (
                                  <i className="doc-swatch" style={{ background: row.light }} />
                                )}
                                <span>{row.light}</span>
                              </span>
                            </td>
                            <td>
                              <span className="doc-swatch-val">
                                {isColorSwatch(row.dark) && (
                                  <i className="doc-swatch" style={{ background: row.dark }} />
                                )}
                                <span>{row.dark}</span>
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </section>

            <section className="docs-sec">
              <h2>Bring your own brand</h2>
              <p>
                Drop a small token block into your app&apos;s root stylesheet to align every installed YOHO component with your brand palette and border radius:
              </p>
              <CodeCard label="globals.css" code={brandOverrideCss} />
            </section>
          </div>
        )}

        {/* ---------- 4. ACCESSIBILITY ---------- */}
        {pageId === "accessibility" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>Core principles</h2>
              <ul className="doc-list">
                <li>
                  <strong>Native elements first</strong> — Interactive controls use real <code>&lt;button&gt;</code>, <code>&lt;input&gt;</code>, <code>&lt;label&gt;</code> and landmark elements before layering ARIA attributes.
                </li>
                <li>
                  <strong>Visible focus rings</strong> — Keyboard navigation renders crisp <code>:focus-visible</code> outlines styled through <code>--aui-focus</code> while suppressing rings on mouse clicks.
                </li>
                <li>
                  <strong>Accessible labels</strong> — Icon-only buttons require a descriptive <code>label</code> / <code>aria-label</code>, and decorative illustrations expose a concise <code>role=&quot;img&quot;</code> summary.
                </li>
                <li>
                  <strong>Live status updates</strong> — Asynchronous agent states (such as <code>ThinkingLoader</code>, <code>ToolCallCard</code> errors and <code>NotificationStack</code>) announce changes politely without stealing focus.
                </li>
              </ul>
            </section>

            <section className="docs-sec">
              <h2>Keyboard interaction</h2>
              <p>
                All interactive components support standard keyboard flows out of the box: <kbd>Tab</kbd> and <kbd>Shift+Tab</kbd> move through controls, <kbd>Enter</kbd> and <kbd>Space</kbd> trigger actions, <kbd>Escape</kbd> closes dialogs, popovers and menus, and arrow keys navigate roving controls such as <code>SegmentedControl</code>, <code>ToggleGroup</code>, <code>TreeView</code>, <code>Select</code> and <code>CoverFlow</code>.
              </p>
            </section>

            <section className="docs-sec">
              <h2>Reduced motion</h2>
              <p>
                Animated components and illustrations check <code>@media (prefers-reduced-motion: reduce)</code> (and <code>window.matchMedia</code> for JS-driven physics scenes such as <code>ModelWheel</code>, <code>AgentTeam</code>, <code>FrostCloud</code> and <code>GlowCloud</code>). When reduced motion is enabled in the operating system, scenes settle gracefully to their completed resting state without continuous loops or spring bounce.
              </p>
            </section>
          </div>
        )}

        {/* ---------- 5. USING WITH AI ---------- */}
        {pageId === "ai" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>1. Register the @yoho namespace</h2>
              <p>
                Add the YOHO Design registry to your project&apos;s <code>components.json</code>. Both the shadcn CLI and the shadcn MCP server read this namespace to discover and install all {variantCount} source variants.
              </p>
              <CodeCard label="components.json" code={registryJson} />
            </section>

            <section className="docs-sec">
              <h2>2. Connect shadcn MCP</h2>
              <p>
                Configure the official shadcn MCP server in your coding assistant so it can search <code>@yoho</code>, inspect component props, and install files directly into your workspace.
              </p>
              <CodeCard
                label="Claude Code (Terminal)"
                code={`claude mcp add shadcn -- npx shadcn@latest mcp`}
              />
              <CodeCard label="Cursor / VS Code (.cursor/mcp.json)" code={mcpJson} />
              <CodeCard label="Codex (~/.codex/config.toml)" code={codexToml} />
              <p>
                <a className="doc-inline-link" href="https://ui.shadcn.com/docs/registry/mcp" target="_blank" rel="noreferrer">
                  Read the official shadcn MCP documentation ↗
                </a>
              </p>
            </section>

            <section className="docs-sec">
              <h2>3. Machine-readable endpoints</h2>
              <p>
                YOHO Design exposes static endpoints built alongside the website so any LLM or agent can fetch component metadata or single-item JSON directly:
              </p>
              <div className="resource-list">
                <a href="/llms.txt">
                  <Icon name={File01Icon} size={18} />
                  <span>
                    <strong>llms.txt</strong>
                    <small>{origin}/llms.txt — Plain-text catalog of all {catalog.length} component families</small>
                  </span>
                  <Icon name={ArrowUpRight01Icon} size={16} />
                </a>
                <a href="/r/registry.json">
                  <Icon name={CodeIcon} size={18} />
                  <span>
                    <strong>Registry index</strong>
                    <small>{origin}/r/registry.json — Full shadcn manifest of {variantCount} variants</small>
                  </span>
                  <Icon name={ArrowUpRight01Icon} size={16} />
                </a>
                <a href="/skills/yoho-design/SKILL.md">
                  <Icon name={SparklesIcon} size={18} />
                  <span>
                    <strong>YOHO Design Skill</strong>
                    <small>{origin}/skills/yoho-design/SKILL.md — Step-by-step instructions for coding agents</small>
                  </span>
                  <Icon name={ArrowUpRight01Icon} size={16} />
                </a>
              </div>
              <CodeCard
                label="Single component JSON"
                code={`${origin}/r/tool-call-card-clean.json`}
              />
            </section>

            <section className="docs-sec">
              <h2>4. Example prompt</h2>
              <p>Once your registry and MCP server are configured, ask your assistant in plain language:</p>
              <CodeCard
                label="Prompt"
                code={`Search the @yoho registry for tool call and human approval components.
Install tool-call-card-clean and decision-inbox-clean, inspect their exported props,
and wire them into our agent run panel with live status updates.`}
              />
            </section>
          </div>
        )}

        {/* ---------- 6. AGENT SKILL ---------- */}
        {pageId === "agent-skill" && (
          <div className="docs-body">
            <section className="docs-sec">
              <h2>Install the YOHO Design Skill</h2>
              <p>
                Give Claude Code, Cursor, Codex, or Antigravity a local <code>SKILL.md</code> file so the agent knows how to query <code>llms.txt</code>, pick between Clean and Classic variants, inspect props, and preserve the MIT notice automatically.
              </p>
              <CodeCard
                label="Terminal"
                code={`mkdir -p .agents/skills/yoho-design && curl -fsSL ${origin}/skills/yoho-design/SKILL.md -o .agents/skills/yoho-design/SKILL.md`}
              />
            </section>

            <section className="docs-sec">
              <h2>What&apos;s inside SKILL.md</h2>
              <p>
                Below is the live <code>SKILL.md</code> generated and served directly from this deployment:
              </p>
              <CodeCard
                label="skills/yoho-design/SKILL.md"
                code={
                  skillContent ||
                  `---\nname: yoho-design\ndescription: Find and install YOHO Design React UI components for AI agents, chat, and application interfaces.\n---\n\n# YOHO Design\n\n1. Read ${origin}/llms.txt or query the registry at ${origin}/r/registry.json.\n2. Select a component and style that match the user's task.\n3. Inspect the TSX source in the registry item to learn its props and intended behavior.\n4. Install using \`npx shadcn@latest add ${origin}/r/<name>.json\` or copy the source into a React 19 project.\n5. Connect the component to the application's runtime data, callbacks, and permissions. Preserve its MIT notice.`
                }
              />
            </section>

            <section className="docs-sec">
              <h2>Try it in your editor</h2>
              <CodeCard
                label="Example task"
                code={`Use the yoho-design skill to build a research agent sidebar with a ThinkingLoader,
ToolCallGroup, ProgressTracker, and a DecisionInbox approval gate in the Clean style.`}
              />
            </section>
          </div>
        )}

        {/* Bottom Prev / Next Pagination */}
        <nav className="docs-pager" aria-label="Documentation pagination">
          {prevPage ? (
            <Link className="docs-pager-link" to={prevPage.path}>
              <span className="docs-pager-dir">
                <Icon name={ArrowLeft01Icon} size={14} /> Previous
              </span>
              <strong>{prevPage.title}</strong>
            </Link>
          ) : (
            <div />
          )}
          {nextPage ? (
            <Link className="docs-pager-link next" to={nextPage.path}>
              <span className="docs-pager-dir">
                Next <Icon name={ArrowRight01Icon} size={14} />
              </span>
              <strong>{nextPage.title}</strong>
            </Link>
          ) : (
            <Link className="docs-pager-link next" to="/library">
              <span className="docs-pager-dir">
                Explore <Icon name={ArrowRight01Icon} size={14} />
              </span>
              <strong>Component library</strong>
            </Link>
          )}
        </nav>
      </article>
    </main>
  );
}
