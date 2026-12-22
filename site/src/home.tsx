import { useState } from "react";
import { Link } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Copy01Icon,
  Tick01Icon,
  SparklesIcon,
  Message01Icon,
  WorkflowSquare01Icon,
  Layers01Icon,
  Moon02Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import { catalog, variantCount, getItem, siteOrigin, type Variant } from "./catalog";
import { GalleryPreview, Preview } from "./preview";

const Icon = ({ name, size = 16 }: { name: typeof ArrowRight01Icon; size?: number }) => (
  <HugeiconsIcon icon={name} size={size} strokeWidth={1.7} />
);

const trustSpecs = [
  "React 19",
  "TypeScript",
  "shadcn CLI",
  "MCP Ready",
  "Clean & Classic",
  "Light & Dark",
  "MIT License",
];

type WorkflowId = "research" | "drafting" | "review" | "orchestration";

type WorkflowScenario = {
  id: WorkflowId;
  label: string;
  caption: string;
  windowTitle: string;
  windowPath: string;
  status: string;
  icon: typeof SparklesIcon;
  slugs: string[];
};

const workflows: WorkflowScenario[] = [
  {
    id: "research",
    label: "Research Agent",
    caption: "Reasoning, live tool calls & approvals",
    windowTitle: "Research agent",
    windowPath: "Workspace / Q4 Brief",
    status: "Running · 3/4 steps",
    icon: SparklesIcon,
    slugs: ["thinking-loader", "tool-call-card", "progress-tracker", "decision-inbox"],
  },
  {
    id: "drafting",
    label: "Copilot & Drafting",
    caption: "AI email drafts with smart next actions",
    windowTitle: "Outreach copilot",
    windowPath: "Inbox / Executive Summary",
    status: "Ready to review",
    icon: Message01Icon,
    slugs: ["email-draft", "smart-recommendation", "message-actions"],
  },
  {
    id: "review",
    label: "Team & Telemetry",
    caption: "Collaborative review threads & weekly metrics",
    windowTitle: "Weekly digest",
    windowPath: "Analytics / Agent Runs",
    status: "Synced just now",
    icon: Layers01Icon,
    slugs: ["comment-thread", "change-summary", "tips-panel"],
  },
  {
    id: "orchestration",
    label: "Multi-Model Routing",
    caption: "Interactive model topology & agent teams",
    windowTitle: "Agent router",
    windowPath: "Runtime / Models",
    status: "4 models active",
    icon: WorkflowSquare01Icon,
    slugs: ["model-orbit", "agent-team", "number-ticker"],
  },
];

const faqs = [
  {
    q: "What is YOHO Design?",
    a: `YOHO Design is an open-source React 19 UI library built specifically for AI agents and modern applications. It includes ${catalog.length} component families (${variantCount} source variants) covering agent tool calls, human approvals, reasoning loaders, chat patterns, UI foundations, interactive illustrations, and motion.`,
  },
  {
    q: "Do I need Tailwind CSS or extra dependencies?",
    a: "No. Every component ships as a single self-contained TypeScript file with its CSS embedded inside. You can drop any file into a React 19 project with or without Tailwind.",
  },
  {
    q: "What is the difference between Clean and Classic styles?",
    a: "Supported components come in two visual variants: Clean uses crisp white surfaces with hairline borders and minimal chrome, while Classic adds gentle tactile trays and subtle depth. You can preview and install either variant independently.",
  },
  {
    q: "How can AI coding assistants install components?",
    a: "YOHO Design publishes a shadcn-compatible registry, llms.txt catalog, and an agent SKILL.md. Configure the @yoho registry in your project's components.json and connect the shadcn MCP server so assistants like Claude Code or Cursor can search and add components directly.",
  },
  {
    q: "Does it support light and dark mode?",
    a: "Yes. Every component adapts automatically when an ancestor element has a .dark class or data-theme=\"dark\" attribute, and you can freely edit the embedded CSS tokens in the copied source.",
  },
  {
    q: "What license is YOHO Design released under?",
    a: "All components and website registry items are released under the MIT License. Preserve the original copyright and permission notice included in the source files when redistributing.",
  },
];

function HeroWings() {
  return (
    <>
      <div className="lp-wing lp-wing-left" aria-hidden="true">
        <div className="lp-wing-stack">
          <div className="lp-ghost-card">
            <div className="lp-ghost-row">
              <span className="lp-ghost-title">Thinking…</span>
              <span className="lp-ghost-meta">1.2s</span>
            </div>
            <p className="lp-ghost-sub">Reviewing 4 source documents and preparing brief</p>
          </div>
          <div className="lp-ghost-card">
            <div className="lp-ghost-title">Publish weekly research brief?</div>
            <p className="lp-ghost-sub">Ready to send to workspace members with verified citations.</p>
            <div className="lp-ghost-actions">
              <span className="lp-ghost-btn lp-ghost-btn-dark">Approve</span>
              <span className="lp-ghost-btn">Review</span>
            </div>
          </div>
          <div className="lp-ghost-card">
            <div className="lp-ghost-row">
              <span className="lp-ghost-sub" style={{ marginTop: 0 }}>Ask the agent to synthesize notes…</span>
              <span className="lp-ghost-btn">Auto</span>
            </div>
          </div>
        </div>
      </div>

      <div className="lp-wing lp-wing-right" aria-hidden="true">
        <div className="lp-wing-stack">
          <div className="lp-ghost-card">
            <div className="lp-ghost-row">
              <span className="lp-ghost-mono">search_web</span>
              <span className="lp-ghost-pill"><i /> Running</span>
            </div>
            <p className="lp-ghost-sub">Found 12 relevant benchmark resources · 1.24s</p>
          </div>
          <div className="lp-ghost-card">
            <div className="lp-ghost-row">
              <span className="lp-ghost-title">Research workflow</span>
              <span className="lp-ghost-meta">3 / 4</span>
            </div>
            <p className="lp-ghost-sub">
              ✓ Read source documents<br />
              ✓ Cross-check citations<br />
              ● Draft executive summary
            </p>
          </div>
          <div className="lp-ghost-card">
            <div className="lp-ghost-row">
              <span className="lp-ghost-title">Suggested next step</span>
              <span className="lp-ghost-accent">Strong signal</span>
            </div>
            <p className="lp-ghost-sub">All sources verified — ready to compile final report.</p>
          </div>
        </div>
      </div>
    </>
  );
}

/** Composed multi-component live workspace canvas — shows how YOHO primitives work together as complete AI screens. */
function WorkflowStage({ scenario, variant }: { scenario: WorkflowScenario; variant: Variant }) {
  const item = (slug: string) => getItem(slug)!;
  const pickVariant = (slug: string): Variant => {
    const found = item(slug);
    return found.variants.includes(variant) ? variant : found.variants[0];
  };

  return (
    <div className="lp-app-shell">
      <div className="lp-app-topbar">
        <div className="lp-app-brand">
          <span className="lp-app-dot" />
          <strong>{scenario.windowTitle}</strong>
          <span className="lp-app-path">{scenario.windowPath}</span>
        </div>
        <span className="lp-app-status">
          <i />
          {scenario.status}
        </span>
      </div>

      <div className="lp-app-canvas">
        {scenario.id === "research" && (
          <div className="lp-composed-grid">
            <div className="lp-composed-col">
              <div className="lp-composed-prompt">
                Audit the latest benchmark notes and draft a brief for Monday&apos;s review.
              </div>
              <div className="lp-composed-block">
                <Preview key={`thinking-${variant}`} item={item("thinking-loader")} variant={pickVariant("thinking-loader")} stage />
              </div>
              <div className="lp-composed-block">
                <Preview key={`tool-${variant}`} item={item("tool-call-card")} variant={pickVariant("tool-call-card")} stage />
              </div>
            </div>
            <div className="lp-composed-col">
              <div className="lp-composed-block">
                <Preview key={`progress-${variant}`} item={item("progress-tracker")} variant={pickVariant("progress-tracker")} stage />
              </div>
              <div className="lp-composed-block">
                <Preview key={`decision-${variant}`} item={item("decision-inbox")} variant={pickVariant("decision-inbox")} stage />
              </div>
            </div>
          </div>
        )}

        {scenario.id === "drafting" && (
          <div className="lp-composed-grid">
            <div className="lp-composed-col">
              <div className="lp-composed-block">
                <Preview key={`email-${variant}`} item={item("email-draft")} variant={pickVariant("email-draft")} stage />
              </div>
            </div>
            <div className="lp-composed-col">
              <div className="lp-composed-block">
                <Preview key={`rec-${variant}`} item={item("smart-recommendation")} variant={pickVariant("smart-recommendation")} stage />
              </div>
              <div className="lp-composed-block lp-composed-surface">
                <Preview key={`msg-${variant}`} item={item("message-actions")} variant={pickVariant("message-actions")} stage />
              </div>
            </div>
          </div>
        )}

        {scenario.id === "review" && (
          <div className="lp-composed-grid">
            <div className="lp-composed-col">
              <div className="lp-composed-block">
                <Preview key={`comment-${variant}`} item={item("comment-thread")} variant={pickVariant("comment-thread")} stage />
              </div>
            </div>
            <div className="lp-composed-col">
              <div className="lp-composed-block">
                <Preview key={`change-${variant}`} item={item("change-summary")} variant={pickVariant("change-summary")} stage />
              </div>
              <div className="lp-composed-block">
                <Preview key={`tips-${variant}`} item={item("tips-panel")} variant={pickVariant("tips-panel")} stage />
              </div>
            </div>
          </div>
        )}

        {scenario.id === "orchestration" && (
          <div className="lp-composed-grid lp-composed-grid-visual">
            <div className="lp-composed-visual-tile">
              <span className="lp-tile-kicker">Model Orbit</span>
              <div className="lp-tile-preview">
                <GalleryPreview item={item("model-orbit")} variant="default" />
              </div>
            </div>
            <div className="lp-composed-col">
              <div className="lp-composed-visual-tile lp-composed-visual-sm">
                <span className="lp-tile-kicker">Agent Team</span>
                <div className="lp-tile-preview">
                  <GalleryPreview item={item("agent-team")} variant="default" />
                </div>
              </div>
              <div className="lp-composed-surface lp-composed-center">
                <Preview item={item("number-ticker")} variant="default" stage />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="lp-app-foot">
        <span className="lp-used-label">Components in this view</span>
        <div className="lp-used-pills">
          {scenario.slugs.map((slug) => {
            const found = item(slug);
            const hasStyle = found.variants.includes(variant) && variant !== found.variants[0];
            return (
              <Link
                key={slug}
                className="lp-used-pill"
                to={`/component/${slug}${hasStyle ? `?style=${variant}` : ""}`}
              >
                <span>{found.title}</span>
                <Icon name={ArrowUpRight01Icon} size={13} />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Home({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowId>("research");
  const [stageVariant, setStageVariant] = useState<Variant>("clean");
  const [bentoVariant, setBentoVariant] = useState<Variant>("clean");
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [cliCopied, setCliCopied] = useState(false);

  const currentScenario = workflows.find((w) => w.id === activeWorkflow) ?? workflows[0];
  const toolCallItem = getItem("tool-call-card")!;
  const integrationBeamItem = getItem("integration-beam")!;
  const integrationGridItem = getItem("integration-grid")!;
  const installCmd = `npx shadcn@latest add ${siteOrigin}/r/tool-call-card-clean.json`;

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(installCmd);
      setCliCopied(true);
      window.setTimeout(() => setCliCopied(false), 1800);
    } catch {
      setCliCopied(false);
    }
  }

  return (
    <main id="main" className="lp-home">
      {/* 1. Winged Minimal Hero */}
      <section className="lp-hero">
        <HeroWings />

        <div className="lp-hero-center">
          <Link className="lp-eyebrow" to="/library">
            <span className="lp-eyebrow-badge">{catalog.length} free</span>
            <span>{variantCount} source variants · Clean &amp; Classic</span>
            <Icon name={ArrowRight01Icon} size={13} />
          </Link>

          <h1>UI for AI agents</h1>
          <p className="lp-hero-sub">
            Open-source React components for agent runs, tool calls, approvals and chat. One file each, zero CSS dependencies.
          </p>

          <div className="lp-hero-ctas">
            <Link className="lp-pill-primary" to="/library">
              Browse library
            </Link>
            <Link className="lp-pill-secondary" to="/docs">
              Get started
            </Link>
          </div>
        </div>

        <div className="lp-trust">
          <p className="lp-trust-label">Built for modern AI engineering stacks</p>
          <div className="lp-trust-items">
            {trustSpecs.map((spec) => (
              <span key={spec}>{spec}</span>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Composed AI Workflows Showcase (Distinct from /library catalog grid) */}
      <section className="lp-section lp-section-workflows">
        <div className="lp-sec-head">
          <h2>
            Complete workflows,<br />not just isolated parts
          </h2>
          <p>
            See how YOHO primitives compose into real AI workspaces — from live reasoning and tool calls to human approvals and multi-model orchestration.
          </p>
        </div>

        <div className="lp-workflow-layout">
          <aside className="lp-workflow-rail" aria-label="Agent workflow scenarios">
            <div className="lp-rail-head">
              <strong>Scenarios</strong>
              <span>{workflows.length} live views</span>
            </div>

            <div className="lp-workflow-tabs" role="tablist">
              {workflows.map((wf) => {
                const active = wf.id === activeWorkflow;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={active ? "lp-wf-tab active" : "lp-wf-tab"}
                    onClick={() => setActiveWorkflow(wf.id)}
                  >
                    <span className="lp-wf-tab-head">
                      <Icon name={wf.icon} size={15} />
                      <strong>{wf.label}</strong>
                    </span>
                    <span className="lp-wf-tab-cap">{wf.caption}</span>
                  </button>
                );
              })}
            </div>

            <div className="lp-rail-foot">
              <div className="lp-rail-style">
                <span className="lp-rail-style-label">Style</span>
                <div className="lp-mini-switch" role="group" aria-label="Workspace style">
                  <button
                    type="button"
                    className={stageVariant === "clean" ? "active" : ""}
                    onClick={() => setStageVariant("clean")}
                  >
                    Clean
                  </button>
                  <button
                    type="button"
                    className={stageVariant === "classic" ? "active" : ""}
                    onClick={() => setStageVariant("classic")}
                  >
                    Classic
                  </button>
                </div>
              </div>
              <Link className="lp-rail-all-link" to="/library">
                <span>All {catalog.length} components</span>
                <Icon name={ArrowRight01Icon} size={14} />
              </Link>
            </div>
          </aside>

          <div className="lp-workflow-stage" role="tabpanel">
            <WorkflowStage scenario={currentScenario} variant={stageVariant} />
          </div>
        </div>
      </section>

      {/* 3. Built for Agents, Code You Own (Minimalist Bento) */}
      <section className="lp-section lp-section-bento">
        <div className="lp-sec-head">
          <h2>
            Built for agents,<br />code you own
          </h2>
          <p>
            Connect once and your coding agent finds and adds the right piece. Each component lands as a single React file — yours to customize, light and dark built in.
          </p>
        </div>

        <div className="lp-bento">
          {/* Card 1 (Wide): Live Clean vs Classic comparison */}
          <article className="lp-bento-card lp-bento-wide">
            <div className="lp-bento-visual lp-bento-visual-live">
              <div className="lp-bento-toolbar">
                <span className="lp-bento-chip">Live component</span>
                <div className="lp-mini-switch" role="group" aria-label="Bento style toggle">
                  <button
                    type="button"
                    className={bentoVariant === "clean" ? "active" : ""}
                    onClick={() => setBentoVariant("clean")}
                  >
                    Clean
                  </button>
                  <button
                    type="button"
                    className={bentoVariant === "classic" ? "active" : ""}
                    onClick={() => setBentoVariant("classic")}
                  >
                    Classic
                  </button>
                </div>
              </div>
              <div className="lp-bento-stage">
                <Preview item={toolCallItem} variant={bentoVariant} stage />
              </div>
            </div>
            <div className="lp-bento-copy">
              <h3>Two thoughtful visual styles</h3>
              <p>Switch between flat hairline Clean and tactile Classic variants without rewriting a single prop.</p>
            </div>
          </article>

          {/* Card 2: MCP & AI Agent Integration */}
          <article className="lp-bento-card">
            <div className="lp-bento-visual lp-bento-visual-center">
              <GalleryPreview item={integrationBeamItem} variant="default" />
            </div>
            <div className="lp-bento-copy">
              <h3>Connect any MCP client</h3>
              <p>Works with Claude Code, Cursor, Codex and shadcn MCP via registry JSON, llms.txt and SKILL.md.</p>
            </div>
          </article>

          {/* Card 3: One command, one file */}
          <article className="lp-bento-card">
            <div className="lp-bento-visual lp-bento-visual-cli">
              <div className="lp-cli-window">
                <div className="lp-cli-tree">
                  <span>components/ui/</span>
                  <span className="active">tool-call-card-clean.tsx</span>
                  <span>decision-inbox-clean.tsx</span>
                </div>
                <div className="lp-cli-term">
                  <div className="lp-cli-term-head">
                    <span>Terminal</span>
                    <button type="button" className="lp-cli-copy" onClick={copyInstall}>
                      <Icon name={cliCopied ? Tick01Icon : Copy01Icon} size={13} />
                      <span>{cliCopied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <code>$ {installCmd}</code>
                </div>
              </div>
            </div>
            <div className="lp-bento-copy">
              <h3>One command, one file</h3>
              <p>Install through shadcn CLI or paste the TSX source directly. No package lock-in or runtime bloat.</p>
            </div>
          </article>

          {/* Card 4: Zero CSS dependencies */}
          <article className="lp-bento-card">
            <div className="lp-bento-visual lp-bento-visual-code">
              <pre className="lp-mini-code">
                <code>{`import { ToolCallCard } from
  "@/components/ui/tool-call-card-clean";

<ToolCallCard
  name="search_web"
  status="success"
  duration={1240}
/>`}</code>
              </pre>
            </div>
            <div className="lp-bento-copy">
              <h3>Yours to change</h3>
              <p>Self-contained React 19 + embedded CSS. Customize layout, tokens and motion right inside your repo.</p>
            </div>
          </article>

          {/* Card 5: Light and dark, built in */}
          <article className="lp-bento-card">
            <div className="lp-bento-visual lp-bento-visual-theme">
              <button
                type="button"
                className="lp-bento-theme-btn"
                onClick={toggleTheme}
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              >
                <Icon name={dark ? Sun03Icon : Moon02Icon} size={14} />
                <span>{dark ? "Light mode" : "Dark mode"}</span>
              </button>
              <GalleryPreview item={integrationGridItem} variant="default" />
            </div>
            <div className="lp-bento-copy">
              <h3>Light and dark, built in</h3>
              <p>Every surface, border and illustration responds cleanly to .dark or data-theme="dark".</p>
            </div>
          </article>
        </div>
      </section>

      {/* 4. Minimalist FAQ */}
      <section className="lp-section lp-section-faq">
        <div className="lp-faq-wrap">
          <h2>Questions, answered</h2>
          <div className="lp-faq-list">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className={isOpen ? "lp-faq-item open" : "lp-faq-item"} key={item.q}>
                  <button
                    type="button"
                    className="lp-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="lp-faq-chevron" aria-hidden="true">⌄</span>
                  </button>
                  {isOpen && <p className="lp-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Quiet Closing CTA */}
      <section className="lp-section lp-section-closing">
        <div className="lp-closing-card">
          <h2>Every piece, ready to ship</h2>
          <p>
            Explore all {catalog.length} open-source component families, copy their React source, or hand the registry directly to your coding agent.
          </p>
          <div className="lp-hero-ctas">
            <Link className="lp-pill-primary" to="/library">
              Browse library
            </Link>
            <Link className="lp-pill-secondary" to="/docs/ai">
              AI integration
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
