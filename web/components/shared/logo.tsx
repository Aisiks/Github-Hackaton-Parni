/** Знак «Полка»: жёлтый ценник на серой кромке. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <rect x="0" y="2" width="28" height="5" fill="#b9c0c7" />
      <rect x="0" y="2" width="28" height="1.5" fill="#8a939c" />
      <rect x="5" y="7" width="18" height="19" rx="2" fill="#ffd400" />
      <rect x="8" y="17" width="12" height="4" fill="#3d3300" />
      <rect x="8" y="11" width="7" height="1.5" fill="#3d3300" />
    </svg>
  );
}
