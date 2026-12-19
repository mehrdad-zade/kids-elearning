import { useEffect, useMemo, useRef, useState } from "react";
import { makePieces } from "../lib/jigsaw";
import { seededRng } from "../lib/mathGen";
import { sfx } from "../lib/sounds";
import type { Settings } from "../lib/settings";

const W = 800;
const H = 600;
const PAD = 40;

interface Props {
  pieceCount: number;
  earned: number;
  imageUrl: string;
  seed: number;
  settings: Settings["puzzle"];
  onComplete: () => void;
  emptyHint?: string;
  onPlaced?: (n: number) => void;
}

interface Pos {
  x: number;
  y: number;
}

export default function PuzzleBoard({ pieceCount, earned, imageUrl, seed, settings, onComplete, emptyHint = "Finish a word to win a piece!", onPlaced }: Props) {
  const pieces = useMemo(() => makePieces(pieceCount, W, H, { seed, shape: settings.shape }), [pieceCount, seed, settings.shape]);
  const order = useMemo(() => {
    const rng = seededRng(seed * 7 + 3);
    const ids = pieces.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids;
  }, [pieces, seed]);

  const maxPieceH = pieces.reduce((m, p) => Math.max(m, p.y1 - p.y0), 0);
  const trayH = Math.max(240, Math.min(H, maxPieceH + 60));
  const svgRef = useRef<SVGSVGElement>(null);
  const [offsets, setOffsets] = useState<Record<number, Pos>>({});
  const [placed, setPlaced] = useState<Set<number>>(new Set());
  const [z, setZ] = useState<number[]>([]);
  const [fresh, setFresh] = useState<number | null>(null);
  const [sparkle, setSparkle] = useState<{ x: number; y: number; k: number } | null>(null);
  const drag = useRef<{ id: number; start: Pos; orig: Pos; cur: Pos; pointer: number } | null>(null);
  const completedRef = useRef(false);
  const uid = useMemo(() => Math.random().toString(36).slice(2, 8), []);

  // Newly earned pieces fly into the tray. (Parent remounts this component via `key` for a new puzzle.)
  const offsetsRef = useRef(offsets);
  offsetsRef.current = offsets;
  useEffect(() => {
    const rng = seededRng(seed + earned * 31);
    const add: Record<number, Pos> = {};
    let newest: number | null = null;
    for (const id of order.slice(0, Math.min(earned, order.length))) {
      if (offsetsRef.current[id] || add[id]) continue;
      const p = pieces[id];
      const tx = rng() * Math.max(0, W - (p.x1 - p.x0));
      const ty = H + 30 + rng() * Math.max(0, trayH - (p.y1 - p.y0) - 30);
      add[id] = { x: tx - p.x0, y: ty - p.y0 };
      newest = id;
    }
    if (newest === null) return;
    const id = newest;
    setOffsets((prev) => ({ ...add, ...prev }));
    setZ((zz) => [...zz.filter((x) => !(x in add)), ...Object.keys(add).map(Number)]);
    setFresh(id);
    sfx.whoosh();
    const t = setTimeout(() => setFresh(null), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earned, pieces]);

  const toSvg = (e: { clientX: number; clientY: number }): Pos => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM()!.inverse();
    const r = pt.matrixTransform(m);
    return { x: r.x, y: r.y };
  };

  const onDown = (id: number) => (e: React.PointerEvent) => {
    if (placed.has(id)) return;
    e.preventDefault();
    svgRef.current?.setPointerCapture(e.pointerId);
    drag.current = { id, start: toSvg(e), orig: offsets[id], cur: offsets[id], pointer: e.pointerId };
    setZ((zz) => [...zz.filter((x) => x !== id), id]);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const p = toSvg(e);
    const piece = pieces[d.id];
    const x = clamp(d.orig.x + p.x - d.start.x, -piece.x0 - PAD, W - piece.x1 + PAD);
    const y = clamp(d.orig.y + p.y - d.start.y, -piece.y0 - PAD, H + trayH - piece.y1 + PAD);
    d.cur = { x, y };
    setOffsets((o) => ({ ...o, [d.id]: { x, y } }));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    const off = d.cur;
    const p = pieces[d.id];
    const tol = settings.snapTolerance * Math.min(p.x1 - p.x0, p.y1 - p.y0);
    if (Math.hypot(off.x, off.y) <= tol) {
      setOffsets((o) => ({ ...o, [d.id]: { x: 0, y: 0 } }));
      const next = new Set(placed).add(d.id);
      setPlaced(next);
      onPlaced?.(next.size);
      setSparkle({ x: p.cx, y: p.cy, k: Date.now() });
      sfx.snap();
      if (next.size === pieces.length && !completedRef.current) {
        completedRef.current = true;
        setTimeout(onComplete, 400);
      }
    }
  };

  const viewH = H + trayH + PAD * 2;
  const loose = z.filter((id) => !placed.has(id) && offsets[id]);
  const placedList = [...placed];
  const waiting = loose.length;
  const done = pieces.length > 0 && placed.size === pieces.length;

  const renderPiece = (id: number, draggable: boolean) => {
    const p = pieces[id];
    const off = offsets[id] ?? { x: 0, y: 0 };
    return (
      <g
        key={id}
        transform={`translate(${off.x},${off.y})`}
        onPointerDown={draggable ? onDown(id) : undefined}
        className={`piece ${draggable ? "loose" : "placed"}`}
      >
        {/* inner group carries the CSS animation so it doesn't override the translate above */}
        <g className={fresh === id ? "fresh" : ""} style={{ transformOrigin: `${p.cx}px ${p.cy}px`, transformBox: "view-box" }}>
          <image href={imageUrl} x={0} y={0} width={W} height={H} preserveAspectRatio="xMidYMid slice" clipPath={`url(#clip-${uid}-${id})`} />
          <path d={p.path} fill="none" stroke={draggable ? "rgba(255,255,255,.9)" : "rgba(0,0,0,.12)"} strokeWidth={draggable ? 3 : 1} />
          {draggable && <path d={p.path} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={1.2} />}
        </g>
      </g>
    );
  };

  return (
    <div className="puzzle-wrap">
      <div className="puzzle-head">
        <span>🧩 {placed.size} / {pieces.length} placed</span>
        {waiting > 0 && <span className="badge pulse">{waiting} piece{waiting > 1 ? "s" : ""} to place!</span>}
        {!done && pieces.length > 0 && earned === 0 && <span className="muted">{emptyHint}</span>}
      </div>
      <svg
        ref={svgRef}
        className="puzzle-svg"
        viewBox={`${-PAD} ${-PAD} ${W + PAD * 2} ${viewH}`}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          {pieces.map((p) => (
            <clipPath id={`clip-${uid}-${p.id}`} key={p.id}>
              <path d={p.path} />
            </clipPath>
          ))}
          <filter id={`shadow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="5" floodOpacity=".35" />
          </filter>
        </defs>
        <rect x={0} y={0} width={W} height={H} rx={8} fill="#fffdf6" stroke="#e8dcc0" strokeWidth={4} />
        {settings.ghostOpacity > 0 && (
          <image href={imageUrl} width={W} height={H} preserveAspectRatio="xMidYMid slice" opacity={settings.ghostOpacity} style={{ filter: "grayscale(.4)" }} />
        )}
        {pieces.map((p) => (
          <path key={p.id} d={p.path} fill="none" stroke="#c9b896" strokeWidth={1.5} strokeDasharray="6 5" opacity={0.7} />
        ))}
        <rect x={0} y={H + 20} width={W} height={trayH} rx={16} fill="rgba(120,90,200,.08)" stroke="rgba(120,90,200,.25)" strokeDasharray="10 8" strokeWidth={2} />
        {waiting === 0 && !done && (
          <text x={W / 2} y={H + 20 + trayH / 2} textAnchor="middle" fill="rgba(90,70,160,.45)" fontSize={28} fontFamily="Fredoka, sans-serif">
            Your pieces will appear here
          </text>
        )}
        {placedList.map((id) => renderPiece(id, false))}
        <g filter={`url(#shadow-${uid})`}>{loose.map((id) => renderPiece(id, true))}</g>
        {sparkle && (
          <g key={sparkle.k} className="sparkle" transform={`translate(${sparkle.x},${sparkle.y})`}>
            {Array.from({ length: 8 }, (_, i) => (
              <circle key={i} r={6} fill={["#ffd54f", "#ff80ab", "#80d8ff", "#b9f6ca"][i % 4]} style={{ ["--a" as any]: `${i * 45}deg` }} />
            ))}
          </g>
        )}
        {done && (
          <image href={imageUrl} width={W} height={H} preserveAspectRatio="xMidYMid slice" className="reveal" />
        )}
      </svg>
      {pieces.length === 0 && <div className="muted center">No puzzle for this one.</div>}
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
