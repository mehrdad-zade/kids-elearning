import { useEffect, useRef, useState } from "react";
import { NAME, colorOf, kindOf, mk, sqIndex, sqName, type Kind, type Move, type Piece, type State } from "../../lib/chess/engine";

// ---------- pieces, drawn in a 100 x 100 box ----------
const BASE = "M27 80 q0 -7 8 -7 h30 q8 0 8 7 v5 q0 3 -3 3 h-40 q-3 0 -3 -3z";
const SHAPE: Record<Kind, React.ReactNode> = {
  p: (<><path d="M36 75 C37 62 45 60 45 48 H55 C55 60 63 62 64 75Z" /><circle cx="50" cy="36" r="14" /></>),
  r: (<path d="M29 20 h11 v8 h6 v-8 h8 v8 h6 v-8 h11 v19 l-8 7 v20 l5 9 H32 l5 -9 V46 l-8 -7z" />),
  b: (<><path d="M43 58 h14 l7 17 H36z" /><path d="M50 19 C68 34 67 50 59 58 H41 C33 50 32 34 50 19Z" /><circle cx="50" cy="16" r="5" /><path d="M55 31 L47 43" fill="none" /></>),
  n: (<><path d="M33 75 C33 60 49 57 49 45 C43 50 37 54 31 53 C25 52 23 46 26 42 L38 28 L37 15 L48 22 C67 25 75 44 69 75Z" /><circle className="eye" cx="43" cy="34" r="2.6" /><path d="M56 27 C64 34 66 46 63 58" fill="none" /></>),
  q: (<><path d="M36 58 h28 l4 17 H32z" /><path d="M24 34 L35 59 H65 L76 34 L61 45 L50 24 L39 45Z" /><circle cx="24" cy="31" r="5" /><circle cx="50" cy="20" r="5" /><circle cx="76" cy="31" r="5" /></>),
  k: (<><path d="M37 58 h26 l5 17 H32z" /><path d="M50 32 C74 22 84 44 65 60 H35 C16 44 26 22 50 32Z" /><path d="M47 8 h6 v6 h6 v6 h-6 v11 h-6 v-11 h-6 v-6 h6z" /></>),
};
export function PieceArt({ piece }: { piece: Piece }) {
  return (
    <g className={`pc ${colorOf(piece) === "w" ? "pc-w" : "pc-b"}`}>
      {SHAPE[kindOf(piece)]}
      <path d={BASE} />
    </g>
  );
}
export const PieceIcon = ({ piece, size = 40 }: { piece: Piece; size?: number }) => (
  <svg viewBox="10 0 80 95" width={size} height={size} aria-label={NAME[kindOf(piece)]}><PieceArt piece={piece} /></svg>
);

export type Mark = "focus" | "good" | "bad";
interface Props {
  state: State;
  flip?: boolean;
  theme: string;
  coordinates: boolean;
  showMoves: boolean;
  /** Moves the child may try from a square. Return [] for pieces that cannot be picked up. */
  movesFrom?: (sq: number) => Move[];
  onMove?: (m: Move) => void;
  /** A picked-up piece was dropped where it cannot go. */
  onIllegal?: (from: number, to: number) => void;
  /** Tap mode: squares are answers, pieces do not move. */
  onTap?: (sq: number) => void;
  lastMove?: { from: number; to: number } | null;
  arrows?: string[];
  danger?: string[];
  marks?: Record<number, Mark>;
  dots?: number[];
  stars?: number[];
  checkSquare?: number;
}

function Arrow({ move, at, kind }: { move: string; at: (sq: number) => [number, number]; kind: "tip" | "danger" }) {
  const [x1, y1] = at(sqIndex(move.slice(0, 2)));
  const [x2, y2] = at(sqIndex(move.slice(2, 4)));
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const L = len - 14;
  return (
    <g transform={`translate(${x1 + 50} ${y1 + 50}) rotate(${angle})`} className={`arrow ${kind}`}>
      <path d={`M16 -9 H${L - 34} V-27 L${L} 0 L${L - 34} 27 V9 H16 Q8 0 16 -9Z`} />
    </g>
  );
}

export default function Board(p: Props) {
  const { state, flip = false } = p;
  const svg = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number; moved: boolean; wasSel: boolean } | null>(null);
  const [promo, setPromo] = useState<Move[] | null>(null);
  const dropped = useRef(""); // a dragged piece is already in place, so it should not slide again

  useEffect(() => {
    setSel(null);
    setDrag(null);
    setPromo(null);
  }, [state]);

  const at = (sq: number): [number, number] => {
    const i = flip ? 63 - sq : sq;
    return [(i & 7) * 100, (i >> 3) * 100];
  };
  const point = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    const f = Math.floor(q.x / 100);
    const r = Math.floor(q.y / 100);
    const i = f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1;
    return { x: q.x, y: q.y, sq: i < 0 ? -1 : flip ? 63 - i : i };
  };
  const moves = sel !== null && p.movesFrom ? p.movesFrom(sel) : [];

  const attempt = (from: number, to: number, byDrag: boolean) => {
    const options = (p.movesFrom?.(from) ?? []).filter((m) => m.to === to);
    dropped.current = byDrag ? `${from}-${to}` : "";
    if (!options.length) {
      setSel(null);
      p.onIllegal?.(from, to);
    } else if (options.length > 1) setPromo(options);
    else {
      setSel(null);
      p.onMove?.(options[0]);
    }
  };

  const down = (e: React.PointerEvent) => {
    if (promo || !e.isPrimary) return;
    const { sq, x, y } = point(e);
    if (sq < 0) return;
    if (p.onTap) return p.onTap(sq);
    if (!p.movesFrom) return;
    const mine = !!state.board[sq] && colorOf(state.board[sq]!) === state.turn && !!p.onMove;
    if (sel !== null && sel !== sq && !mine) return attempt(sel, sq, false);
    if (mine) {
      svg.current!.setPointerCapture(e.pointerId);
      setDrag({ from: sq, x, y, moved: false, wasSel: sel === sq });
      setSel(sq);
    }
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const { x, y } = point(e);
    setDrag({ ...drag, x, y, moved: drag.moved || Math.hypot(x - drag.x, y - drag.y) > 18 });
  };
  const up = (e: React.PointerEvent) => {
    if (!drag) return;
    const { sq } = point(e);
    const d = drag;
    setDrag(null);
    if (d.moved && sq >= 0 && sq !== d.from) attempt(d.from, sq, true);
    else if (!d.moved && d.wasSel) setSel(null);
  };

  const pad = p.coordinates ? 46 : 6;
  const slide = p.lastMove && dropped.current !== `${p.lastMove.from}-${p.lastMove.to}` ? p.lastMove : null;
  const order = [...Array(64).keys()].filter((i) => state.board[i]);
  if (drag?.moved) order.sort((a, b) => Number(a === drag.from) - Number(b === drag.from));

  return (
    <div className={`board theme-${p.theme}`}>
      <svg
        ref={svg}
        viewBox={`${-pad} -6 ${800 + pad + 6} ${800 + pad + 6}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDrag(null)}
        role="group"
        aria-label="Chessboard"
      >
        <rect x="-6" y="-6" width="812" height="812" rx="14" className="frame" />
        {Array.from({ length: 64 }, (_, sq) => {
          const [x, y] = at(sq);
          const mark = p.marks?.[sq];
          return (
            <g key={sq} data-sq={sqName(sq)}>
              <rect x={x} y={y} width="100" height="100" className={((sq & 7) + (sq >> 3)) % 2 ? "sq-dark" : "sq-light"} />
              {p.lastMove && (sq === p.lastMove.from || sq === p.lastMove.to) && <rect x={x} y={y} width="100" height="100" className="sq-last" />}
              {sel === sq && <rect x={x} y={y} width="100" height="100" className="sq-sel" />}
              {p.checkSquare === sq && <rect x={x} y={y} width="100" height="100" className="sq-check" />}
              {mark && <rect x={x + 4} y={y + 4} width="92" height="92" rx="14" className={`mark ${mark}`} />}
            </g>
          );
        })}
        {p.coordinates &&
          [...Array(8).keys()].map((i) => (
            <g key={i} className="coord">
              <text x={i * 100 + 50} y={836}>{"abcdefgh"[flip ? 7 - i : i]}</text>
              <text x={-26} y={i * 100 + 62}>{flip ? i + 1 : 8 - i}</text>
            </g>
          ))}
        {p.stars?.map((sq) => {
          const [x, y] = at(sq);
          return <text key={sq} x={x + 50} y={y + 72} className="star">⭐</text>;
        })}
        {order.map((sq) => {
          const piece = state.board[sq]!;
          const [x, y] = at(sq);
          const dragging = drag?.moved && drag.from === sq;
          const from = slide && slide.to === sq ? at(slide.from) : null;
          return (
            <g key={`${sq}${piece}`} transform={dragging ? `translate(${drag.x - 60} ${drag.y - 75}) scale(1.2)` : `translate(${x} ${y})`} className="piece" aria-label={`${colorOf(piece) === "w" ? "white" : "black"} ${NAME[kindOf(piece)]} on ${sqName(sq)}`}>
              <g className={from ? "slide" : ""} style={from ? ({ "--dx": `${from[0] - x}px`, "--dy": `${from[1] - y}px` } as React.CSSProperties) : undefined}>
                <PieceArt piece={piece} />
              </g>
            </g>
          );
        })}
        {[...new Set([...(p.dots ?? []), ...(p.showMoves ? moves.map((m) => m.to) : [])])].map((sq) => {
          const [x, y] = at(sq);
          return <circle key={sq} cx={x + 50} cy={y + 50} r={state.board[sq] ? 44 : 16} className={state.board[sq] ? "dot take" : "dot"} />;
        })}
        {p.danger?.map((a) => <Arrow key={`d${a}`} move={a} at={at} kind="danger" />)}
        {p.arrows?.map((a) => <Arrow key={a} move={a} at={at} kind="tip" />)}
      </svg>
      {promo && (
        <div className="promo" role="dialog" aria-label="Pick a new piece">
          {promo.map((m) => (
            <button key={m.promo} title={NAME[m.promo!]} onClick={() => { setPromo(null); setSel(null); p.onMove?.(m); }}>
              <PieceIcon piece={mk(m.promo!, state.turn)} size={64} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
