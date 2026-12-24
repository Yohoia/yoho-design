import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon, ArrowUpRight01Icon, Search01Icon, Moon02Icon, Sun03Icon,
  Menu01Icon, Cancel01Icon, Copy01Icon, Tick01Icon, Download01Icon,
  GridViewIcon, SparklesIcon, Message01Icon, Layers01Icon, TextAlignLeftIcon, Compass01Icon,
  Notification01Icon, BrowserIcon, PackageIcon, Image01Icon, WorkflowSquare01Icon, CodeIcon,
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
import { SearchDialog, SearchTrigger } from "./search-dialog";
import { PreviewToolbar } from "./preview-toolbar";
import { ComponentDocs } from "./component-docs";
import "./styles.css";

const Icon = ({ name, size = 18 }: { name: typeof Search01Icon; size?: number }) => <HugeiconsIcon icon={name} size={size} strokeWidth={1.7} />;
const categoryIcons: Record<string, typeof Search01Icon> = { agents: SparklesIcon, chat: Message01Icon, foundations: Layers01Icon, inputs: TextAlignLeftIcon, navigation: Compass01Icon, feedback: Notification01Icon, screens: BrowserIcon, blocks: PackageIcon, illustrations: Image01Icon, motion: WorkflowSquare01Icon };

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="YOHO Design home">
      <YohoMark className="brand-mark" />
      <span>YOHO<span className="brand-design"> Design</span></span>
    </Link>
  );
}

/** Single unified header across every route — no layout shift, width jump, or changing controls. */
function Header({ dark, setTheme, onOpenSearch }: { dark: boolean; setTheme: (isDark: boolean) => void; onOpenSearch: () => void }) {
  const location = useLocation();
  const [menu, setMenu] = useState(false);

  useEffect(() => { setMenu(false); }, [location.pathname]);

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
          <SearchTrigger onOpen={onOpenSearch} />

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

function SidebarPanelIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true">
      <path
        d="M2 12C2 8.31087 2 6.4663 2.81382 5.15877C3.1149 4.67502 3.48891 4.25427 3.91891 3.91554C5.08116 3 6.72077 3 10 3H14C17.2792 3 18.9188 3 20.0811 3.91554C20.5111 4.25427 20.8851 4.67502 21.1862 5.15877C22 6.4663 22 8.31087 22 12C22 15.6891 22 17.5337 21.1862 18.8412C20.8851 19.325 20.5111 19.7457 20.0811 20.0845C18.9188 21 17.2792 21 14 21H10C6.72077 21 5.08116 21 3.91891 20.0845C3.48891 19.7457 3.1149 19.325 2.81382 18.8412C2 17.5337 2 15.6891 2 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M9.5 3L9.5 21" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
      <path d="M5 7H6M5 10H6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function SidebarChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="12" height="12" aria-hidden="true">
      <path
        d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

type LibraryShellContext = {
  collapsed: boolean;
  onExpandSidebar: () => void;
};

function SidebarExpandButton({ collapsed, onExpand }: { collapsed: boolean; onExpand: () => void }) {
  if (!collapsed) return null;
  return (
    <button
      type="button"
      className="sidebar-toggle-btn sidebar-expand-btn"
      onClick={onExpand}
      aria-label="Show sidebar"
      title="Show sidebar"
    >
      <SidebarPanelIcon />
    </button>
  );
}

function LibraryShell() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("yoho-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });

  const activeSlug = location.pathname.startsWith("/component/")
    ? location.pathname.slice("/component/".length).split("/")[0]
    : undefined;
  const activeItem = activeSlug ? getItem(activeSlug) : undefined;
  const activeGroup = activeItem?.group ?? (
    location.pathname.startsWith("/library/")
      ? location.pathname.slice("/library/".length).split("/")[0]
      : undefined
  );

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    [activeGroup ?? categories[0]?.id ?? "agents"]: true,
  }));
  const [animate, setAnimate] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollEdge, setScrollEdge] = useState({ top: false, bottom: true });

  const groupedItems = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    for (const cat of categories) {
      map.set(cat.id, catalog.filter((item) => item.group === cat.id));
    }
    return map;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("yoho-sidebar-collapsed", String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAnimate(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!activeGroup) return;
    setOpenGroups((prev) => (prev[activeGroup] ? prev : { ...prev, [activeGroup]: true }));
  }, [activeGroup]);

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 2;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    setScrollEdge((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollEdges();
    const ro = new ResizeObserver(updateScrollEdges);
    ro.observe(el);
    const timer = window.setTimeout(updateScrollEdges, 300);
    return () => {
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, [openGroups, collapsed, updateScrollEdges]);

  useEffect(() => {
    if (!activeSlug) return;
    const timer = window.setTimeout(() => {
      const container = scrollRef.current;
      if (!container) return;
      const activeEl = container.querySelector<HTMLElement>(".sb-child-link.active");
      if (activeEl) {
        const cRect = container.getBoundingClientRect();
        const aRect = activeEl.getBoundingClientRect();
        if (aRect.top < cRect.top + 36 || aRect.bottom > cRect.bottom - 44) {
          activeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      }
      updateScrollEdges();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [activeSlug, updateScrollEdges]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <main id="main" className="library-layout" data-collapsed={collapsed ? "true" : undefined}>
      <aside
        className="library-sidebar"
        data-animate={animate ? "true" : undefined}
        aria-label="Component library navigation"
        inert={collapsed || undefined}
      >
        <div className="sidebar-sticky">
          <div className="sidebar-head">
            <NavLink
              className={!activeGroup && !activeSlug ? "sb-all-link selected" : "sb-all-link"}
              to="/library"
              end
            >
              <Icon name={GridViewIcon} size={15} />
              <span>All components</span>
              <small>{catalog.length}</small>
            </NavLink>
            <button
              type="button"
              className="sidebar-toggle-btn"
              onClick={() => setCollapsed(true)}
              aria-label="Hide sidebar"
              title="Hide sidebar"
            >
              <SidebarPanelIcon />
            </button>
          </div>

          <div
            className="sidebar-scroll-wrap"
            data-scrolled-top={scrollEdge.top ? "true" : undefined}
            data-scrolled-bottom={scrollEdge.bottom ? "true" : undefined}
          >
            <div className="sidebar-blur sidebar-blur-top" aria-hidden="true" />
            <nav
              ref={scrollRef}
              className="sidebar-scroll"
              aria-label="Component categories"
              onScroll={updateScrollEdges}
            >
              <div className="sb-sections">
                {categories.map((category) => {
                  const items = groupedItems.get(category.id) ?? [];
                  const isOpen = !!openGroups[category.id];
                  const isCategoryRoute = activeGroup === category.id && !activeSlug;
                  const subId = `sb-group-${category.id}`;

                  return (
                    <div className="sb-section" key={category.id}>
                      <div className={isCategoryRoute ? "sb-section__head active" : "sb-section__head"}>
                        <NavLink
                          className="sb-section__link"
                          to={`/library/${category.id}`}
                          onClick={() => {
                            if (isCategoryRoute) {
                              toggleGroup(category.id);
                            } else if (!isOpen) {
                              setOpenGroups((prev) => ({ ...prev, [category.id]: true }));
                            }
                          }}
                        >
                          <span className="sb-section__icon" aria-hidden="true">
                            <Icon name={categoryIcons[category.id]} size={15} />
                          </span>
                          <span className="sb-section__label">{category.label}</span>
                          <span className="sb-section__count">{items.length}</span>
                        </NavLink>
                        <button
                          type="button"
                          className="sb-section__toggle"
                          aria-expanded={isOpen}
                          aria-controls={subId}
                          aria-label={isOpen ? `Collapse ${category.label}` : `Expand ${category.label}`}
                          onClick={() => toggleGroup(category.id)}
                        >
                          <SidebarChevronIcon />
                        </button>
                      </div>

                      <div
                        id={subId}
                        className="sb-subnav"
                        data-open={isOpen ? "true" : "false"}
                        inert={!isOpen || undefined}
                      >
                        <div className="sb-subnav__inner">
                          <div className="sb-tree">
                            {items.map((item) => (
                              <NavLink
                                key={item.slug}
                                to={`/component/${item.slug}`}
                                className={({ isActive }) =>
                                  isActive ? "sb-child-link active" : "sb-child-link"
                                }
                              >
                                <span className="sb-child-label">{item.title}</span>
                              </NavLink>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </nav>
            <div className="sidebar-blur sidebar-blur-bottom" aria-hidden="true" />
          </div>
        </div>
      </aside>

      <Outlet context={{ collapsed, onExpandSidebar: () => setCollapsed(false) } satisfies LibraryShellContext} />
    </main>
  );
}

function VariantControl({ variant, onChange, variants = ["clean", "classic"] }: { variant: Variant; onChange: (variant: Variant) => void; variants?: Variant[] }) { return variants.length > 1 ? <div className="variant-control" role="group" aria-label="Visual style">{variants.map(value => <button key={value} className={value === variant ? "selected" : ""} aria-pressed={value === variant} onClick={() => onChange(value)}>{value === "clean" ? "Clean" : "Classic"}</button>)}</div> : null; }

function Library() {
  const { collapsed, onExpandSidebar } = useOutletContext<LibraryShellContext>();
  const { group } = useParams();
  const [search, setSearch] = useSearchParams();
  const query = search.get("q") ?? "";
  const [variant, setVariant] = useState<Variant>("clean");
  const navigate = useNavigate();
  const category = categories.find(item => item.id === group);
  const items = catalog.filter(item => (!group || item.group === group) && `${item.title} ${item.description} ${item.category}`.toLowerCase().includes(query.toLowerCase().trim()));
  return (
    <div className="library-main">
      <div className="library-intro">
        <div className="breadcrumb-line">
          <SidebarExpandButton collapsed={collapsed} onExpand={onExpandSidebar} />
          <Link to="/">Home</Link>
          <span>/</span>
          <span>Library</span>
          {category && <><span>/</span><span>{category.label}</span></>}
        </div>
        <h1>{category?.label ?? "Component library"}</h1>
        <p>{group ? `Explore ${category?.label.toLowerCase() ?? "this category"} with interactive previews and editable React source.` : "Explore the complete collection of React components for agent-powered applications."}</p>
      </div>
      <div className="library-toolbar">
        <div className="library-search">
          <Icon name={Search01Icon} />
          <input placeholder="Filter components…" value={query} onChange={event => { const value = event.target.value; setSearch(value ? { q: value } : {}, { replace: true }); }} aria-label="Filter components" />
          {query && <button className="icon-control" aria-label="Clear search" onClick={() => setSearch({})}><Icon name={Cancel01Icon} size={15} /></button>}
        </div>
        <select className="mobile-category" value={group ?? ""} onChange={event => navigate(event.target.value ? `/library/${event.target.value}` : "/library")} aria-label="Category">
          <option value="">All components</option>
          {categories.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <VariantControl variant={variant} onChange={setVariant} />
        <span className="results-count">{items.length} {items.length === 1 ? "component" : "components"}</span>
      </div>
      {items.length ? (
        <div className="component-grid library-grid">{items.map(item => <ComponentCard key={`${item.slug}-${variant}`} item={item} variant={variant} />)}</div>
      ) : (
        <div className="no-results"><Icon name={Search01Icon} size={36} /><h2>No components found</h2><p>Try a different search or browse all components.</p><Link to="/library" className="secondary-button">Browse all</Link></div>
      )}
    </div>
  );
}

function Detail() {
  const { slug } = useParams();
  const item = getItem(slug ?? "");
  if (!item) return <NotFound />;
  return <ComponentDetail key={item.slug} item={item} />;
}

function ComponentDetail({ item }: { item: CatalogItem }) {
  const { collapsed, onExpandSidebar } = useOutletContext<LibraryShellContext>();
  const [search, setSearch] = useSearchParams();
  const requested = search.get("style") as Variant | null;
  const variant = requested && item.variants.includes(requested) ? requested : item.variants[0];
  const screenData = search.get("data") === "loading" ? "loading" : "sample";
  const screenLayout = search.get("layout") === "flat" ? "flat" : "inset";
  const [fullscreen, setFullscreen] = useState(false);
  const [tab, setTab] = useState<"preview" | "source">("preview");
  const [source, setSource] = useState("");
  const [sourceError, setSourceError] = useState(false);
  const name = fileName(item, variant);
  const command = `npx shadcn@latest add ${siteOrigin}/r/${name}.json`;
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);
  useEffect(() => {
    const controller = new AbortController();
    setSource(""); setSourceError(false);
    fetch(`/r/${name}.json`, { signal: controller.signal }).then(response => { if (!response.ok) throw Error("Source not available"); return response.json(); }).then(data => setSource(data.files[0].content)).catch(error => { if (error.name !== "AbortError") setSourceError(true); });
    return () => controller.abort();
  }, [name]);
  function updateParam(key: string, value: string, defaultVal: string) {
    const next = new URLSearchParams(search);
    if (value === defaultVal) next.delete(key);
    else next.set(key, value);
    setSearch(next, { replace: true });
  }
  function download() { const url = URL.createObjectURL(new Blob([source], { type: "text/plain" })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${name}.tsx`; anchor.click(); URL.revokeObjectURL(url); }
  const related = catalog.filter(other => other.group === item.group && other.slug !== item.slug).slice(0, 3);
  return (
    <div className="library-main detail-main">
      <div className="breadcrumb-line">
        <SidebarExpandButton collapsed={collapsed} onExpand={onExpandSidebar} />
        <Link to="/library">Library</Link>
        <span>/</span>
        <Link to={`/library/${item.group}`}>{item.category}</Link>
        <span>/</span>
        <span>{item.title}</span>
      </div>
      <div className="detail-heading"><div><h1>{item.title}</h1><p>{item.description}</p></div><span className="license-chip"><span className="live-dot" /> Open source</span></div>
      <PreviewToolbar
        item={item}
        variant={variant}
        onVariantChange={value => updateParam("style", value, item.variants[0])}
        tab={tab}
        onTabChange={setTab}
        source={source}
        screenData={screenData}
        onScreenDataChange={value => updateParam("data", value, "sample")}
        screenLayout={screenLayout}
        onScreenLayoutChange={value => updateParam("layout", value, "inset")}
        onOpenFullscreen={item.folder === "screens" ? () => setFullscreen(true) : undefined}
      />
      <div className="detail-preview">
        {tab === "preview" ? (
          <div className={item.folder === "screens" ? "detail-stage detail-stage--screen" : "detail-stage"} role="tabpanel"><Preview key={name} item={item} variant={variant} /></div>
        ) : (
          <div className="source-pane" role="tabpanel">{sourceError ? <p>Source could not be loaded.</p> : source ? <pre><code>{source}</code></pre> : <p>Loading source…</p>}</div>
        )}
        <div className="detail-preview-footer"><span><Icon name={CodeIcon} size={15} /> {name}.tsx</span>{source && <button onClick={download} className="text-link"><Icon name={Download01Icon} size={16} /> Download TSX</button>}</div>
      </div>
      {fullscreen && item.folder === "screens" && (
        <div className="screen-fullscreen" role="dialog" aria-modal="true" aria-label={`${item.title} full screen preview`}>
          <button
            type="button"
            className="screen-fullscreen__close"
            aria-label="Exit full screen"
            onClick={() => setFullscreen(false)}
          >
            <Icon name={Cancel01Icon} size={16} />
            <span>Exit full screen</span>
          </button>
          <div className="screen-fullscreen__body">
            <Preview key={`${name}-fs`} item={item} variant={variant} stage />
          </div>
        </div>
      )}
      <section className="detail-section"><h2>Installation</h2><p>Run this command in your React project with shadcn initialized.</p><div className="command-box"><code>{command}</code><CopyButton text={command} label="Copy" /></div><p className="detail-note">This component is self-contained and includes its styles. You can also download the source file and import it directly.</p></section>
      <section className="detail-section"><h2>Usage</h2><p>Import the component from the path created by your shadcn configuration.</p><div className="command-box"><code>{`import { ${item.slug === "assistant-home" ? "AssistantHome" : item.slug === "otp-input" ? "OtpInput" : item.slug === "resizable" ? "ResizablePanelGroup" : item.slug === "region-dach" ? "RegionDach" : item.slug === "shimmer-loader" ? "ShimmerText" : item.title.replaceAll(" ", "")} } from "@/components/ui/${name}";`}</code></div><p className="detail-note">Review the exported props below to connect the component to your application data.</p></section>
      <ComponentDocs slug={item.slug} />
      {related.length > 0 && <section className="detail-section"><div className="section-head"><h2>Related components</h2><Link className="text-link" to={`/library/${item.group}`}>View category <Icon name={ArrowRight01Icon} size={16} /></Link></div><div className="related-links">{related.map(other => <Link to={`/component/${other.slug}`} key={other.slug}><strong>{other.title}</strong><span>{other.description}</span><Icon name={ArrowRight01Icon} size={17} /></Link>)}</div></section>}
    </div>
  );
}

function NotFound() { return <main id="main" className="not-found"><h1>Page not found</h1><p>Browse the component library to find what you need.</p><Link to="/library" className="primary-button">Open library <Icon name={ArrowRight01Icon} /></Link></main>; }

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("yoho-theme") === "dark");
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("yoho-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => { setSearchOpen(false); }, [location.pathname]);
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
      <Header dark={dark} setTheme={setDark} onOpenSearch={() => setSearchOpen(true)} />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <Routes>
        <Route path="/" element={<Home dark={dark} toggleTheme={() => setDark((v) => !v)} />} />
        <Route element={<LibraryShell />}>
          <Route path="/library" element={<Library />} />
          <Route path="/library/:group" element={<Library />} />
          <Route path="/component/:slug" element={<Detail />} />
        </Route>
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
