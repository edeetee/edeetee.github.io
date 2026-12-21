import React from "react";
import styles from "./cvHeading.module.css";

/**
 * CV section heading with a minimal map-style ornament in the whitespace to its right.
 *
 * Starboard gets a nautical chart motif (a sailboat and a tugboat with fading dot wakes,
 * plus x marks); Smart Access gets a wayfinding motif (map pins, markers, tactile paving
 * and warning signs in an alternating line).
 *
 * Everything is drawn in one 400x44 viewBox using `currentColor` plus a single accent blue,
 * with strokes/fills only (no backgrounds), so the same markup renders on the dark web page
 * and on paper.
 */

type Motif = "starboard" | "access";

const ACCENT = "#0080ff";

/* ------------------------------------------------------------------ glyphs */

// sailboat: origin at the waterline centre, ~16 wide x 15 tall
const Boat = ({ x, y, rot = 0, s = 1 }: { x: number; y: number; rot?: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
        <path d="M-8 4 Q 0 10.5 8 4 Z" fill="currentColor" fillOpacity="0.85" />
        <path d="M0.6 -6 L0.6 3 L7 3 Z" fill="currentColor" fillOpacity="0.85" />
        <path d="M-0.6 -3.6 L-0.6 3 L-5.4 3 Z" fill="currentColor" fillOpacity="0.45" />
        <path d="M0.6 -6 L3.6 -5.1 L0.6 -4.2 Z" fill={ACCENT} />
    </g>
);

// tugboat: origin at the waterline centre, ~19 wide x 18 tall including the smoke puffs
const Tugboat = ({ x, y, rot = 0, s = 1 }: { x: number; y: number; rot?: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
        <path d="M-9.6 3.6 Q-1 9.6 9.6 3.6 Z" fill="currentColor" fillOpacity="0.85" />
        <path
            d="M-5.4 3.4 V-1.4 Q-5.4 -2.4 -4.4 -2.4 H0.4 Q1.4 -2.4 1.4 -1.4 V3.4 Z"
            fill="currentColor"
            fillOpacity="0.85"
        />
        <path d="M-2.6 -2.4 V-5.6 H-0.4 V-2.4 Z" fill="currentColor" fillOpacity="0.85" />
        <path d="M-2.6 -4.7 H-0.4 V-3.9 H-2.6 Z" fill={ACCENT} />
        <circle cx="-1.5" cy="-7.2" r="0.85" fill="currentColor" fillOpacity="0.35" />
        <circle cx="-3.2" cy="-8.5" r="1" fill="currentColor" fillOpacity="0.18" />
    </g>
);

// wake: nine dots that fade out along a gentle quadratic curve from the boat's stern
// (`from`) back to the tail (`to`). `bow` bends the trail to the left of the chord.
const WAKE_DOTS = 9;
const Wake = ({ from, to, bow }: { from: [number, number]; to: [number, number]; bow: number }) => {
    const [x0, y0] = from;
    const [x1, y1] = to;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const cx = (x0 + x1) / 2 + (-dy / len) * bow;
    const cy = (y0 + y1) / 2 + (dx / len) * bow;
    return (
        <g fill="currentColor">
            {Array.from({ length: WAKE_DOTS }, (_, i) => {
                const t = i / (WAKE_DOTS - 1);
                const u = 1 - t;
                const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
                const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
                return <circle key={i} cx={x} cy={y} r={1.35 - t * 0.7} fillOpacity={0.55 - t * 0.41} />;
            })}
        </g>
    );
};

// chart x mark: origin at centre, 9x9
const XMark = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path
            d="M-4.5 -4.5 L4.5 4.5 M4.5 -4.5 L-4.5 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeOpacity="0.8"
            strokeLinecap="round"
        />
    </g>
);

// map pin: origin at the tip, 8.4 wide x 13.4 tall (centre of the glyph is 6.7 above the tip)
const PIN_HALF = 6.7;
const Pin = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path
            d="M0 0 C-1.2 -3.8 -4.2 -5.8 -4.2 -9.2 A4.2 4.2 0 1 1 4.2 -9.2 C4.2 -5.8 1.2 -3.8 0 0 Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeOpacity="0.8"
            strokeLinejoin="round"
        />
        <circle cx="0" cy="-9.2" r="1.5" fill="currentColor" fillOpacity="0.85" />
    </g>
);

// tactile paving, warning dots: 2 rows x 5, 4.1 pitch, origin at centre
const TactileDots = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="currentColor" fillOpacity="0.75">
        {[0, 1].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
                <circle key={`${r}-${c}`} cx={(c - 2) * 4.1} cy={(r - 0.5) * 4.1} r="1.25" />
            ))
        )}
    </g>
);

// tactile paving, directional bars: 4 bars, 4.1 pitch, origin at centre
const TactileBars = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="currentColor" fillOpacity="0.75">
        {[0, 1, 2, 3].map((c) => (
            <rect key={c} x={(c - 1.5) * 4.1 - 0.7} y="-3.8" width="1.4" height="7.6" rx="0.7" />
        ))}
    </g>
);

// warning sign: rounded triangle with an exclamation mark. The visual centre of the
// triangle sits 0.5 below the origin.
const WarningSign = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path
            d="M0 -5.4 L5.7 4.4 H-5.7 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.8"
            strokeLinejoin="round"
        />
        <path d="M0 -1.8 V1.1" fill="none" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.8" strokeLinecap="round" />
        <circle cx="0" cy="2.7" r="0.75" fill="currentColor" fillOpacity="0.8" />
    </g>
);

/* ---------------------------------------------------------- motifs */

const StarboardFlair = () => (
    <>
        <Wake from={[50.5, 29.3]} to={[6, 33.5]} bow={6.5} />
        <Boat x={58} y={25.5} rot={-2} s={0.95} />
        <XMark x={152} y={32} s={0.9} />
        <XMark x={238} y={10} s={0.9} />
        <Wake from={[309, 25.2]} to={[263, 29.5]} bow={-6.5} />
        <Tugboat x={318} y={22} rot={1.5} s={0.95} />
    </>
);

// four waypoints at alternating offsets above and below the centre, joined by a dotted
// path. The dots sit on the smooth easing curve between waypoints, meandered by a
// single octave of Perlin noise so the route flows like a hand-drawn path instead of a
// ruled dotted stroke. Spread
// across a wider 640x44 band so it fills the whitespace beside the short "Smart Access"
// title.
const PS = 0.95;

// [x0, y0, x1, y1, x2, y2, x3, y3] cubic segments easing through the four waypoints
const ROUTE: [number, number, number, number, number, number, number, number][] = [
    [64, 14.5, 121, 14.5, 178, 29.5, 235, 29.5],
    [235, 29.5, 292, 29.5, 349, 14.5, 406, 14.5],
    [406, 14.5, 463, 14.5, 519, 29.5, 576, 29.5],
];

// one octave of 1D Perlin-style noise: random gradients at integer lattice points,
// interpolated with a quintic fade so the offset flows smoothly along the path
const perlin = (x: number, seed = 1) => {
    const i = Math.floor(x);
    const f = x - i;
    const fade = f * f * f * (f * (f * 6 - 15) + 10);
    const grad = (n: number) => {
        const h = Math.sin((n + seed) * 127.1) * 43758.5453;
        return (h - Math.floor(h)) * 2 - 1;
    };
    return grad(i) + (grad(i + 1) - grad(i)) * fade;
};

const RouteDots = () => {
    const dots: React.ReactNode[] = [];
    let k = 0;
    for (const [x0, y0, x1, y1, x2, y2, x3, y3] of ROUTE) {
        for (let s = 0; s < 24; s++, k++) {
            const t = s / 24;
            const u = 1 - t;
            const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
            const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
            // taper the meander to zero at the waypoints so the path meets the icons
            const yMeander = y + perlin(x * 0.0055 + 2.3) * 3.0;
            dots.push(<circle key={k} cx={x} cy={yMeander} r={0.95} fillOpacity="0.5" />);
        }
    }
    return <g fill="currentColor">{dots}</g>;
};

const AccessFlair = () => (
    <>
        <RouteDots />
        <Pin x={64} y={14.5 + PIN_HALF * PS} s={PS} />
        <TactileDots x={235} y={29.5} s={PS} />
        <WarningSign x={406} y={14.5 + 0.5} s={PS} />
        <TactileBars x={576} y={29.5} s={PS} />
    </>
);

/* ---------------------------------------------------------------- heading */

export const CvHeading: React.FC<{ title: string; sub: string; motif: Motif }> = ({ title, sub, motif }) => (
    <div className={styles.header}>
        <h2 className={styles.title}>
            {title}
            <span className={styles.sub}>{sub}</span>
        </h2>
        <div className={`${styles.flair} ${motif === "access" ? styles.wide : ""}`} aria-hidden="true">
            <svg
                viewBox={motif === "access" ? "0 0 640 44" : "0 0 400 44"}
                preserveAspectRatio="xMaxYMid meet"
                aria-hidden="true"
                focusable="false"
            >
                {motif === "starboard" ? <StarboardFlair /> : <AccessFlair />}
            </svg>
        </div>
    </div>
);
