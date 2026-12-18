/**
 * Silhueta decorativa e genérica: colinas, vinha e uma muralha ameada ao longe. Não representa nenhum símbolo oficial.
 * As colinas esticam-se até à largura disponível; o castelo mantém as proporções.
 */
export function Skyline({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" width="100%" className={className}>
      <svg width="100%" height="100%" viewBox="0 0 1200 160" preserveAspectRatio="none">
        <g fill="#1f3f8a" fillOpacity="0.35">
          <path d="M0 160V96C120 70 220 76 340 94S560 116 700 92 960 56 1080 78 1160 92 1200 88V160Z" />
        </g>
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax meet" data-castle="">
        <defs>
          <pattern id="skyline-merlons" width="20" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#1f3f8a" />
          </pattern>
        </defs>
        <g fill="#1f3f8a">
          <rect x="560" y="98" width="260" height="62" />
          <rect x="560" y="88" width="260" height="10" fill="url(#skyline-merlons)" />
          <rect x="540" y="66" width="44" height="94" />
          <rect x="540" y="56" width="44" height="10" fill="url(#skyline-merlons)" />
          <rect x="796" y="66" width="44" height="94" />
          <rect x="796" y="56" width="44" height="10" fill="url(#skyline-merlons)" />
        </g>
      </svg>
      <svg width="100%" height="100%" viewBox="0 0 1200 160" preserveAspectRatio="none">
        <g fill="#1f3f8a" fillOpacity="0.35">
          <path d="M0 160V128C200 108 380 126 560 132S900 116 1200 126V160Z" />
        </g>
        <g stroke="#1f3f8a" strokeWidth="2" fill="none">
          <path d="M0 140C200 126 380 138 560 144S900 132 1200 140" vectorEffect="non-scaling-stroke" />
          <path d="M0 152C200 140 380 150 560 156S900 146 1200 152" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
    </svg>
  );
}
