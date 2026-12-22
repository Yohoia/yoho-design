import { useEffect, useRef, useState } from "react";
import { fileName, siteOrigin, type CatalogItem, type Variant } from "./catalog";

export type PreviewToolbarProps = {
  item: CatalogItem;
  variant: Variant;
  onVariantChange: (v: Variant) => void;
  tab: "preview" | "source";
  onTabChange: (t: "preview" | "source") => void;
  source: string;
};

export function PreviewToolbar({
  item,
  variant,
  onVariantChange,
  tab,
  onTabChange,
  source,
}: PreviewToolbarProps) {
  const [styleOpen, setStyleOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const styleRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const name = fileName(item, variant);
  const installCmd = `npx shadcn@latest add ${siteOrigin}/r/${name}.json`;

  useEffect(() => {
    if (!styleOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (styleRef.current && !styleRef.current.contains(e.target as Node)) {
        setStyleOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setStyleOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [styleOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(source || installCmd);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  const hasMultipleStyles = item.variants.length > 1;

  return (
    <div className="preview-bar">
      {/* Left segmented pill: Preview / Code */}
      <div className="preview-segmented" role="tablist" aria-label="Component view">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "preview"}
          className={tab === "preview" ? "active" : ""}
          onClick={() => onTabChange("preview")}
        >
          <EyeIcon />
          <span>Preview</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "source"}
          className={tab === "source" ? "active" : ""}
          onClick={() => onTabChange("source")}
        >
          <CodeBracketsIcon />
          <span>Code</span>
        </button>
      </div>

      {/* Right: Style dropdown + Copy */}
      <div className="preview-bar-end">
        {tab === "preview" && hasMultipleStyles && (
          <div className="style-picker" ref={styleRef}>
            <button
              type="button"
              className="style-picker-trigger"
              aria-haspopup="menu"
              aria-expanded={styleOpen}
              data-open={styleOpen || undefined}
              onClick={() => setStyleOpen((o) => !o)}
            >
              <PaletteIcon />
              <span className="style-picker-name">Style</span>
              <span className="style-picker-value">{variant === "clean" ? "Clean" : "Classic"}</span>
              <ChevronDownIcon open={styleOpen} />
            </button>

            {styleOpen && (
              <div className="style-picker-pop" role="menu" aria-label="Style">
                <div className="style-picker-head">Style</div>
                {item.variants.includes("classic") && (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={variant === "classic"}
                    className="style-picker-opt"
                    onClick={() => {
                      onVariantChange("classic");
                      setStyleOpen(false);
                    }}
                  >
                    <ClassicIcon />
                    <span>Classic</span>
                    {variant === "classic" && <CheckIcon />}
                  </button>
                )}
                {item.variants.includes("clean") && (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={variant === "clean"}
                    className="style-picker-opt"
                    onClick={() => {
                      onVariantChange("clean");
                      setStyleOpen(false);
                    }}
                  >
                    <CleanIcon />
                    <span>Clean</span>
                    {variant === "clean" && <CheckIcon />}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          className="prompt-bar-copy"
          title="Copy the source code"
          aria-label={copied ? "Copied" : "Copy source code"}
          onClick={handleCopyCode}
        >
          {copied ? <CheckIcon /> : <CopySolidIcon />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
}

/* ---------- Icons ---------- */

function EyeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 5C6.4 5 2.2 8.7 1.1 11.4a1.5 1.5 0 0 0 0 1.2C2.2 15.3 6.4 19 12 19s9.8-3.7 10.9-6.4a1.5 1.5 0 0 0 0-1.2C21.8 8.7 17.6 5 12 5Zm0 10.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4Z" />
    </svg>
  );
}

function CodeBracketsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18h1.2a2.3 2.3 0 0 0 1.6-3.95 1.75 1.75 0 0 1 1.25-2.95h1.95A3 3 0 0 0 21 11.1 8.6 8.6 0 0 0 12 3Z" />
      <circle cx="8.2" cy="10.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.8" cy="14.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ChevronDownIcon({ open }: { open?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 160ms ease" }}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function ClassicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <rect x="7.5" y="7.5" width="9" height="9" rx="2.2" />
    </svg>
  );
}

function CleanIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function CopySolidIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="8.5" y="7.5" width="11.5" height="13" rx="3" />
      <path d="M6.5 16.5H6a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 6 3.5h8a2.5 2.5 0 0 1 2.5 2.5v.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
