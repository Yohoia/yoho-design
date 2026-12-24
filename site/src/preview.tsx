import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { type CatalogItem, type Variant, sourcePath } from "./catalog";
import { demos, detailedDemos, galleryDemos, type DemoModule } from "./demos";

const modules = import.meta.glob<DemoModule>(["../../components/*.tsx", "../../screens/*.tsx", "../../blocks/*.tsx", "../../illustrations/*.tsx", "../../motion/*.tsx"]);
const cache = new Map<string, Promise<DemoModule>>();

function load(path: string) {
  if (!cache.has(path)) {
    const loader = modules[`../../${path}`];
    if (!loader) return Promise.reject(new Error(`Component source not found: ${path}`));
    cache.set(path, loader().catch((error) => { cache.delete(path); throw error; }));
  }
  return cache.get(path)!;
}

class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <div className="preview-status">This example could not render.</div> : this.props.children; }
}

export function Preview({ item, variant = item.variants[0], lazy = false, stage = false, eager = false }: { item: CatalogItem; variant?: Variant; lazy?: boolean; stage?: boolean; eager?: boolean }) {
  const [visible, setVisible] = useState(!lazy || eager);
  const [module, setModule] = useState<DemoModule>();
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = sourcePath(item, variant);
  useEffect(() => {
    if (visible || !ref.current) return;
    if (!window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "250px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setModule(undefined);
    setFailed(false);
    load(path).then((value) => { if (!cancelled) setModule(value); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [path, visible]);
  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.parentElement;
    if (!lazy || !module || !element || !parent) return;
    const fit = () => {
      const style = window.getComputedStyle(parent);
      const height = parent.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const width = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const scale = Math.max(0, Math.min(1, height / Math.max(element.offsetHeight, element.scrollHeight, 1), width / Math.max(element.offsetWidth, element.scrollWidth, 1)));
      element.style.transform = `scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    observer.observe(parent);
    return () => { observer.disconnect(); element.style.transform = ""; };
  }, [lazy, module]);
  return <div ref={ref} className={`component-demo ${stage ? "component-demo-stage" : ""} ${lazy ? "component-demo-gallery" : ""} component-demo-${item.folder}`} data-demo={item.slug}>
    {failed ? <div className="preview-status" role="status">Preview unavailable</div> : module ? <PreviewBoundary key={path}><Demo item={item} module={module} mode={lazy ? "gallery" : stage ? "stage" : "detail"} /></PreviewBoundary> : <div className="preview-status" aria-label="Loading preview"><span className="preview-loader" /></div>}
  </div>;
}
function Demo({ item, module, mode }: { item: CatalogItem; module: DemoModule; mode: "gallery" | "stage" | "detail" }) {
  const render = (mode === "gallery" ? galleryDemos[item.slug] : undefined) ?? (mode !== "stage" ? detailedDemos[item.slug] : undefined) ?? demos[item.slug];
  return render ? render(module) : <span className="preview-status">Example coming soon</span>;
}

/** Mount gallery examples near the viewport and unmount them when they move away.
 * A larger keep-alive margin avoids repeatedly mounting at the edge of the viewport. */
export function GalleryPreview({ item, variant }: { item: CatalogItem; variant: Variant }) {
  const media = "(max-width: 640px), (pointer: coarse) and (max-width: 1024px)";
  const [compact, setCompact] = useState(() => window.matchMedia(media).matches);
  const [mounted, setMounted] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = window.matchMedia(media);
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [media]);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    if (!window.IntersectionObserver) { setMounted(true); return; }
    const margin = compact ? (mounted ? 300 : 150) : (mounted ? 600 : 400);
    const observer = new IntersectionObserver(([entry]) => {
      if (!mounted && entry.isIntersecting) setMounted(true);
      if (mounted && !entry.isIntersecting) setMounted(false);
    }, { rootMargin: `${margin}px 0px` });
    observer.observe(element);
    return () => observer.disconnect();
  }, [compact, mounted]);
  return <div className="gallery-visual" ref={container}>
    {mounted ? <Preview item={item} variant={variant} lazy eager /> : <div className="gallery-placeholder" />}
  </div>;
}
