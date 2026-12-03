export function FolderIcon({
  className,
}: {
  name?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <path
        d="M10 24a10 10 0 0 1 10-10h38l12 12h70a10 10 0 0 1 10 10v66a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z"
        fill="var(--color-elevated)"
        stroke="var(--color-line-strong)"
      />
      <rect
        x="10"
        y="34"
        width="140"
        height="76"
        rx="10"
        fill="var(--color-surface)"
        stroke="var(--color-line-strong)"
      />
    </svg>
  );
}
