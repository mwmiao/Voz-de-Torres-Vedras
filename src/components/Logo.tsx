/* Marca: quadrado com uma muralha ameada genérica. Cores literais: manter em sincronia com --color-ink, --color-paper e --color-telha. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="4" fill="#100f0f" />
      <path fill="#fffcf0" d="M9 10h8v6h3v-6h8v6h3v-6h8v28H9z" />
      <path fill="#100f0f" d="M20 38V30a4 4 0 0 1 8 0v8z" />
      <rect x="9" y="40" width="30" height="4" fill="#a8461a" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex flex-col leading-none">
      <span className="text-xs font-medium tracking-wide text-muted">Voz de</span>
      <span className="text-xl font-bold tracking-tight text-ink">Torres Vedras</span>
    </span>
  );
}
