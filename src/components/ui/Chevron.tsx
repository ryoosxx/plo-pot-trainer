export function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 8 14"
      className={`h-3 w-2 shrink-0 fill-none stroke-current ${className}`}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M1 1l6 6-6 6" />
    </svg>
  );
}
