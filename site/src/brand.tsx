/** The same transparent logo asset is used by each branded website surface. */
export function YohoMark({ className = "" }: { className?: string }) {
  return <span className={`yoho-logo ${className}`.trim()} aria-hidden="true" />;
}
