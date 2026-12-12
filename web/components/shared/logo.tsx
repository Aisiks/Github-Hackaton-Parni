/** Знак «Полка»: две полки, на нижней — зелёный «новый» товар. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="8" fill="#16181d" />
      <rect x="6" y="9" width="5" height="4" rx="1" fill="#f7f5f0" />
      <rect x="12" y="8" width="4" height="5" rx="1" fill="#f7f5f0" />
      <rect x="5" y="13" width="18" height="1.5" rx="0.75" fill="#f7f5f0" />
      <rect x="6" y="17" width="4" height="4" rx="1" fill="#f7f5f0" />
      <rect x="11" y="16" width="6" height="5" rx="1" fill="#0f7b53" stroke="#f7f5f0" strokeWidth="0.8" />
      <rect x="5" y="21" width="18" height="1.5" rx="0.75" fill="#f7f5f0" />
    </svg>
  );
}
