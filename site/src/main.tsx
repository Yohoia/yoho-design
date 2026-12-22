import { useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon, ArrowUpRight01Icon, Search01Icon, Moon02Icon, Sun03Icon,
  Menu01Icon, Cancel01Icon, Copy01Icon, Tick01Icon, Download01Icon,
  GridViewIcon, SparklesIcon, Message01Icon, Layers01Icon, TextAlignLeftIcon, Compass01Icon,
  Notification01Icon, PackageIcon, Image01Icon, WorkflowSquare01Icon, CodeIcon, RefreshIcon,
} from "@hugeicons/core-free-icons";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { catalog, categories, getItem, fileName, siteOrigin, GITHUB_URL, type CatalogItem, type Variant } from "./catalog";
import { GalleryPreview, Preview } from "./preview";
import { YohoMark } from "./brand";
import { Home } from "./home";
import { DocsLayout } from "./docs";
import "./styles.css";

const Icon = ({ name, size = 18 }: { name: typeof Search01Icon; size?: number }) => <HugeiconsIcon icon={name} size={size} strokeWidth={1.7} />;
const categoryIcons: Record<string, typeof Search01Icon> = { agents: SparklesIcon, chat: Message01Icon, foundations: Layers01Icon, inputs: TextAlignLeftIcon, navigation: Compass01Icon, feedback: Notification01Icon, blocks: PackageIcon, illustrations: Image01Icon, motion: WorkflowSquare01Icon };

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="YOHO Design home">
      <YohoMark className="brand-mark" />
      <span>YOHO<span className="brand-design"> Design</span></span>
    </Link>
  );
}

/** Single unified header across every route — no layout shift, width jump, or changing controls. */
function Header({ dark, setTheme }: { dark: boolean; setTheme: (isDark: boolean) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setMenu(false); }, [location.pathname]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  function search(event: FormEvent) {
    event.preventDefault();
    navigate(`/library${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
    input.current?.blur();
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="header-left">
          <Brand />
          <nav className={menu ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
            <NavLink to="/library">Library</NavLink>
            <NavLink to="/docs">Docs</NavLink>
          </nav>
        </div>

        <div className="header-actions">
          <form className="header-search" onSubmit={search}>
            <Icon name={Search01Icon} size={15} />
            <input
              ref={input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search components"
              aria-label="Search components"
            />
            <kbd>⌘K</kbd>
          </form>

          <div className="theme-segmented" role="radiogroup" aria-label="Color theme">
            <button
              type="button"
              role="radio"
              aria-checked={!dark}
              aria-label="Light mode"
              title="Light mode"
              className={!dark ? "active" : ""}
              onClick={() => setTheme(false)}
            >
              <Icon name={Sun03Icon} size={14} />
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={dark}
              aria-label="Dark mode"
              title="Dark mode"
              className={dark ? "active" : ""}
              onClick={() => setTheme(true)}
            >
              <Icon name={Moon02Icon} size={14} />
            </button>
          </div>

          <button
            className="icon-control mobile-menu"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? "Close navigation" : "Open navigation"}
            aria-expanded={menu}
          >
            <Icon name={menu ? Cancel01Icon : Menu01Icon} size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <Brand />
          <p>Agent-ready React UI for AI products —<br />one file each, zero CSS dependencies.</p>
          <span className="footer-license-note">Open-source · MIT License</span>
        </div>
        <div className="footer-cols">
          <div className="footer-col">
            <strong>Library</strong>
            <Link to="/library">All components</Link>
            <Link to="/library/agents">Agent UI</Link>
            <Link to="/library/foundations">Foundations</Link>
            <Link to="/library/illustrations">Illustrations</Link>
            <Link to="/library/motion">Motion</Link>
          </div>
          <div className="footer-col">
            <strong>Documentation</strong>
            <Link to="/docs">Introduction</Link>
            <Link to="/docs/installation">Installation</Link>
            <Link to="/docs/theming">Theming</Link>
            <Link to="/docs/accessibility">Accessibility</Link>
            <Link to="/docs/ai">Using with AI</Link>
            <Link to="/docs/agent-skill">Agent Skill</Link>
          </div>
          <div className="footer-col">
            <strong>Resources</strong>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
            <a href="/r/registry.json">Registry JSON</a>
            <a href="/llms.txt">llms.txt</a>
            <a href="/skills/yoho-design/SKILL.md">Agent Skill</a>
            <a href="/LICENSE.txt">MIT License</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError(true); }
  }
  return <button onClick={copy} className={`copy-button ${className}`} title={error ? "Clipboard unavailable" : copied ? "Copied" : label} aria-label={error ? "Clipboard unavailable" : copied ? "Copied" : label}><Icon name={copied ? Tick01Icon : Copy01Icon} size={16} />{error ? "Unavailable" : copied ? "Copied" : label}</button>;
}

function ComponentCard({ item, variant }: { item: CatalogItem; variant?: Variant }) {
  const selected = variant && item.variants.includes(variant) ? variant : item.variants[0];
  const detailUrl = `/component/${item.slug}${selected !== item.variants[0] ? `?style=${selected}` : ""}`;
  return <article className="component-card"><div className="card-preview"><GalleryPreview key={selected} item={item} variant={selected} /><Link className="card-expand" to={detailUrl} aria-label={`Open ${item.title}`} title={`Open ${item.title}`}><Icon name={ArrowUpRight01Icon} size={17} /></Link></div><div className="card-info"><div className="card-title-row"><Link to={detailUrl}>{item.title}</Link><span>{item.variants.length > 1 ? "2 styles" : item.category}</span></div><p>{item.description}</p></div></article>;
}

function Sidebar({ active }: { active?: string }) { return <aside className="library-sidebar"><div className="sidebar-sticky"><span className="sidebar-label">Library</span><NavLink className={!active ? "sidebar-link selected" : "sidebar-link"} to="/library" end><Icon name={GridViewIcon} size={17} /> <span>All components</span><small>{catalog.length}</small></NavLink><span className="sidebar-label sidebar-gap">Categories</span>{categories.map(category => <NavLink className={active === category.id ? "sidebar-link selected" : "sidebar-link"} to={`/library/${category.id}`} key={category.id}><Icon name={categoryIcons[category.id]} size={17} /><span>{category.label}</span><small>{catalog.filter(item => item.group === category.id).length}</small></NavLink>)}<div className="sidebar-divider" /><NavLink className="sidebar-link" to="/docs"><Icon name={CodeIcon} size={17} /><span>Documentation</span></NavLink><NavLink className="sidebar-link" to="/docs/ai"><Icon name={SparklesIcon} size={17} /><span>Using with AI</span></NavLink></div></aside>; }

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
  const command = `npx shadcn@latest add ${siteOrigin}/r/${name}.json`;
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

function NotFound() { return <main id="main" className="not-found"><h1>Page not found</h1><p>Browse the component library to find what you need.</p><Link to="/library" className="primary-button">Open library <Icon name={ArrowRight01Icon} /></Link></main>; }

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("yoho-theme") === "dark");
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("yoho-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    const docTitles: Record<string, string> = {
      "/docs": "Introduction",
      "/docs/introduction": "Introduction",
      "/docs/installation": "Installation",
      "/docs/theming": "Theming",
      "/docs/accessibility": "Accessibility",
      "/docs/ai": "Using with AI",
      "/docs/agent-skill": "Agent Skill",
      "/ai": "Using with AI",
    };
    const item = location.pathname.startsWith("/component/") ? getItem(location.pathname.split("/")[2]) : undefined;
    const title = item?.title ?? docTitles[location.pathname] ?? (location.pathname === "/" ? "UI for AI agents" : "Component library");
    document.title = `${title} — YOHO Design`;
  }, [location.pathname]);

  return (
    <>
      <Header dark={dark} setTheme={setDark} />
      <Routes>
        <Route path="/" element={<Home dark={dark} toggleTheme={() => setDark((v) => !v)} />} />
        <Route path="/library" element={<Library />} />
        <Route path="/library/:group" element={<Library />} />
        <Route path="/component/:slug" element={<Detail />} />
        <Route path="/docs" element={<DocsLayout forcedPage="introduction" />} />
        <Route path="/docs/:section" element={<DocsLayout />} />
        <Route path="/ai" element={<DocsLayout forcedPage="ai" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Footer />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<BrowserRouter><App /></BrowserRouter>);
