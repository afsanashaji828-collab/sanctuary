'use client';
import Icon, { type IconName } from './Icons';

export interface ToolDef {
  id: string;
  label: string;
  short: string;
  hint: string;
  icon: IconName;
  tint: 'sage' | 'clay' | 'mist' | 'rose';
  run: () => void;
  mobileOnly?: boolean;
}

const TINT = {
  sage: 'bg-sage-soft text-sage',
  clay: 'bg-clay-soft text-clay',
  mist: 'bg-mist-soft text-mist',
  rose: 'bg-rose-soft text-rose',
} as const;

const LEAF = 'M0 0 C 4 -7 13 -8 17 -3 C 12 3 5 4 0 0 Z';

interface Node { x: number; y: number; fx: number; fy: number; cx: number; cy: number }
interface Geo { W: number; H: number; r: number; nodes: Node[]; twig: string; extra: string; bird: { x: number; y: number; flip: boolean } }

// Fixed geometry (in SVG units) so the twig, stems, fruit and bird always line up.
function rowGeo(n: number): Geo {
  const W = 360, off = 26, H = 96 + off, r = 20;
  const drops = [16, 24, 14, 26, 18, 24, 14];
  const nodes = Array.from({ length: n }, (_, i) => {
    const x = ((i + 0.5) * W) / n;
    const y = off + 12 + (i % 2 ? -4 : 3);
    const fy = y + drops[i % drops.length];
    return { x, y, fx: x, fy, cx: x, cy: fy + r };
  });
  const twig = `M -6 ${nodes[0].y + 2} ${nodes.map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${W + 6} ${nodes[n - 1].y + 2}`;
  const k = Math.min(1, n - 2);
  const bx = (nodes[k].x + nodes[k + 1].x) / 2;
  return { W, H, r, nodes, twig, extra: '', bird: { x: bx, y: (nodes[k].y + nodes[k + 1].y) / 2, flip: false } };
}

function colGeo(n: number): Geo {
  const W = 100, r = 22, step = 70, top = 44, H = n * step + 24 + top;
  const drops = [18, 28, 16, 30, 20, 26];
  const nodes = Array.from({ length: n }, (_, i) => {
    const x = 88 + (i % 2 ? 3 : -2);
    const y = 34 + top + i * step;
    const fx = x - drops[i % drops.length];
    return { x, y, fx, fy: y, cx: fx - r, cy: y };
  });
  const twig = `M ${nodes[0].x + 2} -6 ${nodes.map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${nodes[n - 1].x + 2} ${H + 6}`;
  return { W, H, r, nodes, twig, extra: 'M 89 36 L 34 38', bird: { x: 60, y: 37, flip: true } };
}

/** A small bluebird. It tilts its head now and then, and hops while the companion is writing. */
function Bird({ busy }: { busy: boolean }) {
  return (
    <g className={busy ? 'bird-hop' : 'bird-tilt'}>
      <path d="M8 21 L-2 15 L0 26 Z" fill="rgb(var(--mist))" />
      <ellipse cx="20" cy="22" rx="13" ry="9" fill="rgb(var(--mist))" />
      <ellipse cx="22" cy="25" rx="9" ry="5.5" fill="rgb(var(--mist-soft))" />
      <path d="M12 20 C 16 14, 26 16, 27 23 C 22 26, 15 25, 12 20Z" fill="rgb(var(--ink))" opacity="0.16" />
      <circle cx="30" cy="14" r="7.5" fill="rgb(var(--mist))" />
      <path d="M36.5 12.5 L43 15 L36.5 17Z" fill="rgb(var(--clay))" />
      <circle cx="33.5" cy="16" r="1.8" fill="rgb(var(--clay))" opacity="0.35" />
      <circle cx="32" cy="12.5" r="1.5" fill="rgb(var(--ink))" className="bird-eye" />
      <path d="M17 30 V34 M23 30 V34" stroke="rgb(var(--clay))" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

/** The tools, as fruit hanging from a branch. Row hangs from the top; column hangs along the right edge. */
export default function Branch({ tools, orientation, busy = false }: { tools: ToolDef[]; orientation: 'row' | 'column'; busy?: boolean }) {
  const row = orientation === 'row';
  const list = row ? tools : tools.filter((t) => !t.mobileOnly);
  const g = row ? rowGeo(list.length) : colGeo(list.length);
  const stroke = 'rgb(var(--sage) / 0.5)';

  return (
    <nav
      aria-label="Tools"
      className="relative"
      style={row ? { width: '100%', maxWidth: 420, aspectRatio: `${g.W} / ${g.H}` } : { width: g.W, height: g.H }}
    >
      <svg aria-hidden viewBox={`0 0 ${g.W} ${g.H}`} className="absolute inset-0 h-full w-full overflow-visible">
        <path d={g.twig} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        {g.extra && <path d={g.extra} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />}
        {g.nodes.map((p, i) => (
          <g key={list[i].id}>
            <path d={`M ${p.x} ${p.y} L ${p.fx} ${p.fy}`} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
            <path
              d={LEAF}
              className="leaf-rustle"
              style={{ animationDelay: `${i * 0.9}s` }}
              transform={`translate(${p.x} ${p.y}) rotate(${row ? (i % 2 ? -150 : -30) : (i % 2 ? 30 : -60)})`}
              fill="rgb(var(--sage) / 0.45)"
            />
          </g>
        ))}
        <g transform={`translate(${g.bird.x + (g.bird.flip ? 22 : -22)} ${g.bird.y - 34}) ${g.bird.flip ? 'scale(-1 1)' : ''}`}>
          <Bird busy={busy} />
        </g>
      </svg>
      {g.nodes.map((p, i) => {
        const t = list[i];
        return (
          <button
            key={t.id}
            onClick={t.run}
            aria-label={t.label}
            className={`group fruit-sway pointer-events-auto absolute flex items-center justify-center rounded-full border border-line shadow-sm transition-[filter] hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${TINT[t.tint]}`}
            style={{
              left: `${(p.cx / g.W) * 100}%`,
              top: `${(p.cy / g.H) * 100}%`,
              width: g.r * 2,
              height: g.r * 2,
              marginLeft: -g.r,
              marginTop: -g.r,
              transformOrigin: row ? '50% -6px' : 'calc(100% + 8px) 50%',
              animationDelay: `${i * 0.7}s`,
            }}
          >
            <Icon name={t.icon} size={row ? 18 : 20} />
            <span
              className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-xs font-medium text-paper opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${row ? 'left-1/2 top-full mt-1 -translate-x-1/2' : 'right-full top-1/2 mr-2 -translate-y-1/2'}`}
            >
              {row ? t.short : t.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
