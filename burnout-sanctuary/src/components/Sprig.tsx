// A hand-drawn-style sprig that sways very slowly. Decorative, replaces the old gradient blob.
const LEAF = 'M0 0 C 5 -9 17 -10 22 -4 C 16 4 6 5 0 0 Z';
const SPOTS: [number, number, number][] = [[34, 104, -60], [58, 96, 25], [84, 80, -55], [110, 66, 30], [136, 50, -50], [160, 36, 35], [184, 22, -40]];

export default function Sprig({ width = 190 }: { width?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 210 124" width={width} className="sprig-sway overflow-visible text-sage">
      <path d="M6 116 C 56 106, 112 76, 196 18" fill="none" stroke="currentColor" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
      {SPOTS.map(([x, y, r], i) => (
        <path key={i} d={LEAF} transform={`translate(${x} ${y}) rotate(${r}) scale(1.25)`} fill="currentColor" fillOpacity={i % 2 ? 0.4 : 0.55} />
      ))}
    </svg>
  );
}
