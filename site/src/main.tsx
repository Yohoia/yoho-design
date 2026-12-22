import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon, ArrowUpRight01Icon, ArrowLeft01Icon, Search01Icon, Moon02Icon, Sun03Icon,
  Menu01Icon, Cancel01Icon, Copy01Icon, Tick01Icon, Download01Icon, GithubIcon,
  GridViewIcon, SparklesIcon, Message01Icon, Layers01Icon, TextAlignLeftIcon, Compass01Icon,
  Notification01Icon, PackageIcon, Image01Icon, WorkflowSquare01Icon, CodeIcon, RefreshIcon, File01Icon,
} from "@hugeicons/core-free-icons";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { catalog, categories, variantCount, getItem, fileName, type CatalogItem, type Variant } from "./catalog";
import { GalleryPreview, Preview } from "./preview";
import { YohoMark } from "./brand";
import "./styles.css";

const Icon = ({ name, size = 18 }: { name: typeof Search01Icon; size?: number }) => <HugeiconsIcon icon={name} size={size} strokeWidth={1.7} />;
const categoryIcons: Record<string, typeof Search01Icon> = { agents: SparklesIcon, chat: Message01Icon, foundations: Layers01Icon, inputs: TextAlignLeftIcon, navigation: Compass01Icon, feedback: Notification01Icon, blocks: PackageIcon, illustrations: Image01Icon, motion: WorkflowSquare01Icon };
const featured = ["tool-call-card", "decision-inbox", "progress-tracker", "smart-recommendation", "model-orbit", "integration-beam"].map((slug) => getItem(slug)!);
const origin = window.location.origin;

function Brand() { return <Link className="brand" to="/" aria-label="YOHO Design home"><YohoMark className="brand-mark" /><span>YOHO<span className="brand-design"> Design</span></span></Link>; }

function Header({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { setMenu(false); }, [location.pathname]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  function search(event: FormEvent) { event.preventDefault(); navigate(`/library${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`); input.current?.blur(); }
  return <header className="site-header"><div className="header-inner"><a className="skip-link" href="#main">Skip to content</a><Brand />
    <nav className={menu ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation"><NavLink to="/" end>Home</NavLink><NavLink to="/library">Library</NavLink><NavLink to="/docs">Documentation</NavLink><NavLink to="/ai">AI integration</NavLink></nav>
    <div className="header-actions"><form className="header-search" onSubmit={search}><Icon name={Search01Icon} size={17} /><input ref={input} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search components" aria-label="Search components" /><kbd>⌘ K</kbd></form><button className="icon-control" onClick={toggleTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}><Icon name={dark ? Sun03Icon : Moon02Icon} /></button><button className="icon-control mobile-menu" onClick={() => setMenu(!menu)} aria-label={menu ? "Close navigation" : "Open navigation"} aria-expanded={menu}><Icon name={menu ? Cancel01Icon : Menu01Icon} /></button></div>
  </div></header>;
}

function Footer() { return <footer className="site-footer"><div className="footer-inner"><Brand /><p>Open-source components for AI products.</p><div><Link to="/docs">Documentation</Link><a href="/LICENSE.txt">MIT License</a></div></div></footer>; }

function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError(true); }
  }
  return <button onClick={copy} className={`copy-button ${className}`} title={error ? "Clipboard unavailable" : copied ? "Copied" : label} aria-label={error ? "Clipboard unavailable" : copied ? "Copied" : label}><Icon name={copied ? Tick01Icon : Copy01Icon} size={16} />{error ? "Unavailable" : copied ? "Copied" : label}</button>;
}

function HeroWorkspace() {
  const tool = getItem("tool-call-card")!, thinking = getItem("thinking-loader")!, recommendation = getItem("decision-inbox")!;
  return <div className="hero-demo" aria-label="Live research agent interface"><div className="hero-grid" /><div className="workspace-window"><div className="workspace-head"><div className="workspace-app-icon"><Icon name={SparklesIcon} size={18} /></div><div><strong>Research agent</strong><span>Workspace / Research</span></div><span className="workspace-status"><i /> Running</span></div><div className="workspace-body"><div className="workspace-prompt">Review the research and prepare a brief.</div><div className="workspace-agent"><span className="workspace-agent-badge"><Icon name={SparklesIcon} size={14} /></span><span>Agent activity</span></div><Preview item={thinking} stage /><Preview item={tool} stage /><div className="workspace-divider" /><span className="workspace-caption">Awaiting your review</span><Preview item={recommendation} stage /></div></div><div className="hero-demo-label"><span className="live-dot" /> Live component preview <Icon name={CodeIcon} size={16} /></div></div>;
}

function ComponentCard({ item, variant }: { item: CatalogItem; variant?: Variant }) {
  const selected = variant && item.variants.includes(variant) ? variant : item.variants[0];
  const detailUrl = `/component/${item.slug}${selected !== item.variants[0] ? `?style=${selected}` : ""}`;
  return <article className="component-card"><div className="card-preview"><GalleryPreview key={selected} item={item} variant={selected} /><Link className="card-expand" to={detailUrl} aria-label={`Open ${item.title}`} title={`Open ${item.title}`}><Icon name={ArrowUpRight01Icon} size={17} /></Link></div><div className="card-info"><div className="card-title-row"><Link to={detailUrl}>{item.title}</Link><span>{item.variants.length > 1 ? "2 styles" : item.category}</span></div><p>{item.description}</p></div></article>;
}

function Home() {
  return <main id="main" className="home-main"><section className="home-hero" data-enter><div className="hero-copy"><div className="hero-kicker"><span className="live-dot" /> Open-source React library</div><h1>Interfaces for<br className="hero-break" /> the agent era<span>.</span></h1><p>Build thoughtful AI experiences with ready-to-use components for agent workflows, conversations, and the rest of your product.</p><div className="hero-actions"><Link className="primary-button" to="/library">Explore components <Icon name={ArrowRight01Icon} size={19} /></Link><Link className="secondary-button" to="/docs">Get started</Link></div><div className="hero-facts"><span><strong>{catalog.length}</strong> components</span><span><strong>{variantCount}</strong> source files</span><span>MIT license</span></div></div><HeroWorkspace /></section>
    <section className="home-section"><div className="section-head"><div><span className="section-kicker">Component library</span><h2>Made for AI products.</h2></div><Link className="text-link" to="/library">View all components <Icon name={ArrowRight01Icon} /></Link></div><div className="component-grid featured-grid">{featured.map(item => <ComponentCard key={item.slug} item={item} />)}</div></section>
    <section className="home-section categories-section"><div className="section-head"><div><span className="section-kicker">Explore by category</span><h2>Everything in its place.</h2></div></div><div className="category-grid">{categories.map(category => <Link className="category-card" key={category.id} to={`/library/${category.id}`}><div className="category-icon"><Icon name={categoryIcons[category.id]} size={24} /></div><div><strong>{category.label}</strong><span>{catalog.filter(item => item.group === category.id).length} components</span></div><Icon name={ArrowRight01Icon} /></Link>)}</div></section>
    <section className="home-section integration-banner"><div><h2>Designed for developers and agents.</h2><p>Install a component with shadcn, copy its TypeScript source, or give your coding agent the registry.</p></div><Link className="primary-button" to="/ai">AI integration <Icon name={ArrowRight01Icon} /></Link></section>
  </main>;
}

function Sidebar({ active }: { active?: string }) { return <aside className="library-sidebar"><div className="sidebar-sticky"><span className="sidebar-label">Library</span><NavLink className={!active ? "sidebar-link selected" : "sidebar-link"} to="/library" end><Icon name={GridViewIcon} size={17} /> <span>All components</span><small>{catalog.length}</small></NavLink><span className="sidebar-label sidebar-gap">Categories</span>{categories.map(category => <NavLink className={active === category.id ? "sidebar-link selected" : "sidebar-link"} to={`/library/${category.id}`} key={category.id}><Icon name={categoryIcons[category.id]} size={17} /><span>{category.label}</span><small>{catalog.filter(item => item.group === category.id).length}</small></NavLink>)}<div className="sidebar-divider" /><NavLink className="sidebar-link" to="/docs"><Icon name={CodeIcon} size={17} /><span>Getting started</span></NavLink><NavLink className="sidebar-link" to="/ai"><Icon name={SparklesIcon} size={17} /><span>AI integration</span></NavLink></div></aside>; }

function VariantControl({ variant, onChange, variants = ["clean", "classic"] }: { variant: Variant; onChange: (variant: Variant) => void; variants?: Variant[] }) { return variants.length > 1 ? <div className="variant-control" role="group" aria-label="Visual style">{variants.map(value => <button key={value} className={value === variant ? "selected" : ""} aria-pressed={value === variant} onClick={() => onChange(value)}>{value === "clean" ? "Clean" : "Classic"}</button>)}</div> : null; }

function Library() {
  const { group } = useParams();
  const [search, setSearch] = useSearchParams();
  const query = search.get("q") ?? "";
  const [variant, setVariant] = useState<Variant>("clean");
  const navigate = useNavigate();
  const category = categories.find(item => item.id === group);
  const items = catalog.filter(item => (!group || item.group === group) && `${item.title} ${item.description} ${item.category}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <main id="main" className="library-layout"><Sidebar active={group} /><div className="library-main"><div className="library-intro"><div className="breadcrumb-line"><Link to="/">Home</Link><span>/</span><span>Library</span>{category && <><span>/</span><span>{category.label}</span></>}</div><h1>{category?.label ?? "Component library"}</h1><p>{group ? `Explore ${category?.label.toLowerCase() ?? "this category"} with interactive previews and editable React source.` : "Explore the complete collection of React components for agent-powered applications."}</p></div><div className="library-toolbar"><div className="library-search"><Icon name={Search01Icon} /><input placeholder="Filter components…" value={query} onChange={event => { const value = event.target.value; setSearch(value ? { q: value } : {}, { replace: true }); }} aria-label="Filter components" />{query && <button className="icon-control" aria-label="Clear search" onClick={() => setSearch({})}><Icon name={Cancel01Icon} size={15} /></button>}</div><select className="mobile-category" value={group ?? ""} onChange={event => navigate(event.target.value ? `/library/${event.target.value}` : "/library")} aria-label="Category"><option value="">All components</option>{categories.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select><VariantControl variant={variant} onChange={setVariant} /><span className="results-count">{items.length} {items.length === 1 ? "component" : "components"}</span></div>{items.length ? <div className="component-grid library-grid">{items.map(item => <ComponentCard key={`${item.slug}-${variant}`} item={item} variant={variant} />)}</div> : <div className="no-results"><Icon name={Search01Icon} size={36} /><h2>No components found</h2><p>Try a different search or browse all components.</p><Link to="/library" className="secondary-button">Browse all</Link></div>}</div></main>;
}

function Detail() {
  const { slug } = useParams();
  const item = getItem(slug ?? "");
  if (!item) return <NotFound />;
  return <ComponentDetail key={item.slug} item={item} />;
}
function ComponentDetail({ item }: { item: CatalogItem }) {
  const [search, setSearch] = useSearchParams();
  const requested = search.get("style") as Variant | null;
  const variant = requested && item.variants.includes(requested) ? requested : item.variants[0];
  const [tab, setTab] = useState<"preview" | "source">("preview");
  const [reset, setReset] = useState(0);
  const [source, setSource] = useState("");
  const [sourceError, setSourceError] = useState(false);
  const name = fileName(item, variant);
  const command = `npx shadcn@latest add ${origin}/r/${name}.json`;
  useEffect(() => {
    const controller = new AbortController();
    setSource(""); setSourceError(false);
    fetch(`/r/${name}.json`, { signal: controller.signal }).then(response => { if (!response.ok) throw Error("Source not available"); return response.json(); }).then(data => setSource(data.files[0].content)).catch(error => { if (error.name !== "AbortError") setSourceError(true); });
    return () => controller.abort();
  }, [name]);
  function download() { const url = URL.createObjectURL(new Blob([source], { type: "text/plain" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${name}.tsx`; anchor.click(); URL.revokeObjectURL(url); }
  const related = catalog.filter(other => other.group === item.group && other.slug !== item.slug).slice(0, 3);
  return <main id="main" className="library-layout"><Sidebar active={item.group} /><div className="library-main detail-main"><div className="breadcrumb-line"><Link to="/library">Library</Link><span>/</span><Link to={`/library/${item.group}`}>{item.category}</Link><span>/</span><span>{item.title}</span></div><div className="detail-heading"><div><h1>{item.title}</h1><p>{item.description}</p></div><span className="license-chip"><span className="live-dot" /> Open source</span></div><div className="detail-preview"><div className="detail-preview-toolbar"><div className="detail-tabs" role="tablist" aria-label="Component view"><button role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")} className={tab === "preview" ? "selected" : ""}>Preview</button><button role="tab" aria-selected={tab === "source"} onClick={() => setTab("source")} className={tab === "source" ? "selected" : ""}>Source code</button></div><div className="detail-controls"><VariantControl variant={variant} variants={item.variants} onChange={value => setSearch({ style: value }, { replace: true })} />{tab === "preview" ? <button className="icon-control" title="Reset preview" aria-label="Reset preview" onClick={() => setReset(n => n + 1)}><Icon name={RefreshIcon} size={18} /></button> : source && <CopyButton text={source} label="Copy source" />}</div></div>{tab === "preview" ? <div className="detail-stage" role="tabpanel"><Preview key={`${name}-${reset}`} item={item} variant={variant} /></div> : <div className="source-pane" role="tabpanel">{sourceError ? <p>Source could not be loaded.</p> : source ? <pre><code>{source}</code></pre> : <p>Loading source…</p>}</div>}<div className="detail-preview-footer"><span><Icon name={CodeIcon} size={15} /> {name}.tsx</span>{source && <button onClick={download} className="text-link"><Icon name={Download01Icon} size={16} /> Download TSX</button>}</div></div><section className="detail-section"><h2>Installation</h2><p>Run this command in your React project with shadcn initialized.</p><div className="command-box"><code>{command}</code><CopyButton text={command} label="Copy" /></div><p className="detail-note">This component is self-contained and includes its styles. You can also download the source file and import it directly.</p></section><section className="detail-section"><h2>Usage</h2><p>Import the component from the path created by your shadcn configuration.</p><div className="command-box"><code>{`import { ${item.slug === "otp-input" ? "OtpInput" : item.slug === "resizable" ? "ResizablePanelGroup" : item.slug === "region-dach" ? "RegionDach" : item.slug === "shimmer-loader" ? "ShimmerText" : item.title.replaceAll(" ", "")} } from "@/components/ui/${name}";`}</code></div><p className="detail-note">Review the exported props in the source tab to connect the component to your application data.</p></section>{related.length > 0 && <section className="detail-section"><div className="section-head"><h2>Related components</h2><Link className="text-link" to={`/library/${item.group}`}>View category <Icon name={ArrowRight01Icon} size={16} /></Link></div><div className="related-links">{related.map(other => <Link to={`/component/${other.slug}`} key={other.slug}><strong>{other.title}</strong><span>{other.description}</span><Icon name={ArrowRight01Icon} size={17} /></Link>)}</div></section>}</div></main>;
}

function DocumentPage({ ai = false }: { ai?: boolean }) {
  const registryConfig = JSON.stringify({ registries: { "@yoho": `${origin}/r/{name}.json` } }, null, 2);
  const command = `npx shadcn@latest add ${origin}/r/tool-call-card-clean.json`;
  const mcpConfig = JSON.stringify({ mcpServers: { shadcn: { command: "npx", args: ["shadcn@latest", "mcp"] } } }, null, 2);
  return <main id="main" className="docs-layout"><aside className="docs-sidebar"><span className="sidebar-label">Documentation</span><NavLink to="/docs" className="sidebar-link">Getting started</NavLink><NavLink to="/ai" className="sidebar-link">AI integration</NavLink><Link className="sidebar-link" to="/library">Component library</Link></aside><article className="docs-content"><div className="breadcrumb-line"><Link to="/">Home</Link><span>/</span><span>{ai ? "AI integration" : "Documentation"}</span></div><h1>{ai ? "Build with AI" : "Getting started"}</h1><p className="docs-lead">{ai ? "Give your coding assistant access to the YOHO Design component library." : "Install and customize React components for your AI applications."}</p>{ai ? <><h2>Connect the registry</h2><p>Add the YOHO namespace to your project's components.json. Coding assistants can find and install components through the shadcn registry.</p><CodeSnippet text={registryConfig} /><h2>Use shadcn MCP</h2><p>Configure the shadcn MCP server in your coding assistant, then ask it to search or install items from the configured @yoho namespace. The registry must be reachable from your assistant.</p><CodeSnippet text={mcpConfig} /><a className="text-link" href="https://ui.shadcn.com/docs/registry/mcp" target="_blank" rel="noreferrer">shadcn MCP documentation <Icon name={ArrowUpRight01Icon} size={15} /></a><h2>Agent resources</h2><div className="resource-list"><a href="/llms.txt"><Icon name={File01Icon} /> <span><strong>llms.txt</strong><small>Machine-readable component catalog</small></span><Icon name={ArrowUpRight01Icon} /></a><a href="/r/registry.json"><Icon name={CodeIcon} /><span><strong>Registry index</strong><small>All source variants and installation names</small></span><Icon name={ArrowUpRight01Icon} /></a><a href="/skills/yoho-design/SKILL.md"><Icon name={SparklesIcon} /><span><strong>YOHO Design Skill</strong><small>Instructions for AI coding agents</small></span><Icon name={ArrowUpRight01Icon} /></a></div></> : <><h2>Requirements</h2><p>React 19 and a React-compatible application. Each component includes its own CSS and runs independently.</p><h2>Install a component</h2><p>If your application has shadcn configured, run the install command from a component page. For example:</p><CodeSnippet text={command} /><h2>Configure short names</h2><p>Add the YOHO namespace to components.json to install items by name.</p><CodeSnippet text={registryConfig} /><CodeSnippet text="npx shadcn@latest add @yoho/tool-call-card-clean" /><h2>Copy and paste</h2><p>Open any component, choose a visual style, and download or copy its TSX source from the Source code tab.</p><h2>Theming</h2><p>Use a <code>.dark</code> class or <code>data-theme="dark"</code> on an ancestor to switch supported components to dark mode. Customize the CSS included in the source file to match your own design.</p><h2>License</h2><p>YOHO Design is available under the MIT License. Distributed source files include the original copyright and permission notice.</p><a className="text-link" href="/LICENSE.txt">Read the MIT license <Icon name={ArrowUpRight01Icon} size={15} /></a></>}<div className="docs-next"><Link className="primary-button" to="/library">Browse components <Icon name={ArrowRight01Icon} /></Link></div></article></main>;
}
function CodeSnippet({ text }: { text: string }) { return <div className="docs-code"><pre><code>{text}</code></pre><CopyButton text={text} /></div>; }
function NotFound() { return <main id="main" className="not-found"><h1>Page not found</h1><p>Browse the component library to find what you need.</p><Link to="/library" className="primary-button">Open library <Icon name={ArrowRight01Icon} /></Link></main>; }
function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("yoho-theme") === "dark");
  const location = useLocation();
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; localStorage.setItem("yoho-theme", dark ? "dark" : "light"); }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => { const item = location.pathname.startsWith("/component/") ? getItem(location.pathname.split("/")[2]) : undefined; document.title = `${item?.title ?? (location.pathname === "/" ? "UI for AI agents" : "Component library")} — YOHO Design`; }, [location.pathname]);
  return <><Header dark={dark} toggleTheme={() => setDark(value => !value)} /><Routes><Route path="/" element={<Home />} /><Route path="/library" element={<Library />} /><Route path="/library/:group" element={<Library />} /><Route path="/component/:slug" element={<Detail />} /><Route path="/docs" element={<DocumentPage />} /><Route path="/ai" element={<DocumentPage ai />} /><Route path="*" element={<NotFound />} /></Routes><Footer /></>;
}

createRoot(document.getElementById("root")!).render(<BrowserRouter><App /></BrowserRouter>);
