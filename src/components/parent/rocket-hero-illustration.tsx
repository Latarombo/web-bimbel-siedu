/*
 * RocketHeroIllustration — ilustrasi vektor 2D beranimasi untuk sidebar portal orang tua.
 * Satu SVG inline, animasi CSS keyframes (tanpa dependency). Grup penempatan dipisah dari
 * grup animasi supaya transform tidak saling menimpa.
 *
 * Aturan loop (semua sambungan terjadi saat objek sudah di luar frame):
 * - Awan & burung: mulai dan berakhir di luar frame, jadi tidak ada objek yang hilang
 *   di tengah kotak.
 * - Roket: 3 lintasan berurutan, hidung selalu mengikuti arah terbang (tidak pernah mundur).
 *     1) diagonal naik ke kanan (bawah-kiri -> atas-kanan)
 *     2) horizontal dari kanan ke kiri (band atas)
 *     3) diagonal dari kanan atas ke kiri bawah
 *   Tiap sambungan (1->2 dan 2->3) dan wrap (3->1) berada di luar 1600x900.
 *
 * Awan memakai gradient alpha (bukan <mask>) untuk fade bawah-ke-atas: mask dengan
 * userSpaceOnUse ikut tergeser oleh transform animasi sehingga awan terpotong/hilang
 * di tengah frame. Gradient fill tidak punya masalah itu.
 */
import { useId } from 'react';

const ANIMATIONS = `
.rh-cruise {
  animation: rh-cruise 45s linear infinite;
}
.rh-float {
  animation: rh-float 7.5s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}
.rh-sun-glow {
  transform-box: fill-box;
  transform-origin: center;
  animation: rh-sun-pulse 6.5s ease-in-out infinite;
}
.rh-flame-outer {
  transform-box: fill-box;
  transform-origin: 100% 50%;
  animation: rh-flicker 1.05s ease-in-out infinite;
}
.rh-flame-inner {
  transform-box: fill-box;
  transform-origin: 100% 50%;
  animation: rh-flicker 0.78s ease-in-out infinite -0.24s;
}
.rh-flame-glow {
  animation: rh-glow 1.4s ease-in-out infinite;
}
.rh-birds {
  animation: rh-bird-flight 64s linear infinite -20s;
}
.rh-bird {
  animation: rh-bird-bob 3.4s ease-in-out infinite;
}
.rh-wing {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: rh-flap 0.9s ease-in-out infinite;
}
.rh-cloud-far-a { animation: rh-drift 96s linear infinite -44s; }
.rh-cloud-far-b { animation: rh-drift 84s linear infinite -51s; }
.rh-cloud-mid  { animation: rh-drift 72s linear infinite -28s; }
.rh-cloud-near { animation: rh-drift 60s linear infinite -34s; }
.rh-cloud-big  { animation: rh-drift 52s linear infinite -14s; }

@keyframes rh-drift {
  from { transform: translateX(0px); }
  to   { transform: translateX(-2600px); }
}
@keyframes rh-cruise {
  0%     { transform: translate(-430px, 900px) rotate(-18deg); }
  40%    { transform: translate(1805px, 174px) rotate(-18deg); }
  40.01% { transform: translate(1960px, 470px) rotate(180deg); }
  74%    { transform: translate(-520px, 470px) rotate(180deg); }
  74.01% { transform: translate(1960px, 120px) rotate(162.8deg); }
  100%   { transform: translate(-430px, 860px) rotate(162.8deg); }
}
@keyframes rh-float {
  /* Goyangan kecil tegak lurus arah terbang; tidak mengubah arah lintasan. */
  0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
  50%      { transform: translate(0px, -6px) rotate(-0.8deg); }
}
@keyframes rh-sun-pulse {
  0%, 100% { transform: scale(1); opacity: 0.85; }
  50%      { transform: scale(1.06); opacity: 1; }
}
@keyframes rh-flicker {
  0%, 100% { transform: scaleX(1) scaleY(1); }
  40%      { transform: scaleX(1.12) scaleY(0.93); }
  72%      { transform: scaleX(0.93) scaleY(1.06); }
}
@keyframes rh-glow {
  0%, 100% { opacity: 0.55; }
  50%      { opacity: 0.85; }
}
@keyframes rh-bird-flight {
  from { transform: translate(0px, 0px); }
  to   { transform: translate(-2200px, -70px); }
}
@keyframes rh-bird-bob {
  0%, 100% { transform: translateY(0px); }
  50%      { transform: translateY(-7px); }
}
@keyframes rh-flap {
  /* Sayap mengepak: bidang sayap diratakan ke garis badan lalu dibuka lagi. */
  0%, 100% { transform: scaleY(1); }
  50%      { transform: scaleY(0.32); }
}
@media (prefers-reduced-motion: reduce) {
  .rh-cruise, .rh-float, .rh-sun-glow, .rh-flame-outer, .rh-flame-inner,
  .rh-flame-glow, .rh-birds, .rh-bird, .rh-wing, .rh-cloud-far-a,
  .rh-cloud-far-b, .rh-cloud-mid, .rh-cloud-near, .rh-cloud-big {
    animation: none;
  }
}
`;

/* Satu awan = gabungan lingkaran; tanpa alas persegi supaya siluetnya tetap berbulu. */
const CLOUD_PUFFS = [
  { cx: -130, cy: -6, r: 82 },
  { cx: -46, cy: -46, r: 66 },
  { cx: 44, cy: -36, r: 74 },
  { cx: 128, cy: -2, r: 56 },
  { cx: 8, cy: 24, r: 66 },
  { cx: 74, cy: 30, r: 58 },
];

const BIRDS = [
  { x: 0, y: 0, scale: 1.15, opacity: 0.7, wingDelay: '-0.06s', bobDelay: '-0.4s' },
  { x: 78, y: 40, scale: 0.85, opacity: 0.6, wingDelay: '-0.23s', bobDelay: '-1.5s' },
  { x: 138, y: 12, scale: 0.68, opacity: 0.5, wingDelay: '-0.37s', bobDelay: '-2.6s' },
];

type CloudProps = {
  x: number;
  y: number;
  scale: number;
  className: string;
  opacity?: number;
  whiteFill: string;
  shadeFill: string;
};

function Cloud({ x, y, scale, className, opacity = 1, whiteFill, shadeFill }: CloudProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      <g className={className}>
        <g fill={shadeFill} transform="translate(0 18)">
          {CLOUD_PUFFS.map((puff) => (
            <circle key={`s${puff.cx}-${puff.cy}`} cx={puff.cx} cy={puff.cy} r={puff.r} />
          ))}
        </g>
        <g fill={whiteFill}>
          {CLOUD_PUFFS.map((puff) => (
            <circle key={`w${puff.cx}-${puff.cy}`} cx={puff.cx} cy={puff.cy} r={puff.r} />
          ))}
        </g>
      </g>
    </g>
  );
}

export function RocketHeroIllustration({ className }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const whiteFill = `url(#${uid}-cloud-white)`;
  const shadeFill = `url(#${uid}-cloud-shade)`;

  return (
    <svg
      viewBox="0 0 1600 900"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <style>{ANIMATIONS}</style>

      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f8fe3" />
          <stop offset="48%" stopColor="#6cb8f2" />
          <stop offset="100%" stopColor="#c9e8ff" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#fde68a" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#fef3c7" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-sun`} cx="0.4" cy="0.36" r="0.72">
          <stop offset="0%" stopColor="#fffbea" />
          <stop offset="52%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f9bb25" />
        </radialGradient>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="#f7fbff" />
          <stop offset="100%" stopColor="#d9e4f1" />
        </linearGradient>
        <linearGradient id={`${uid}-nose`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <radialGradient id={`${uid}-glass`} cx="0.34" cy="0.3" r="0.85">
          <stop offset="0%" stopColor="#eaf4ff" />
          <stop offset="62%" stopColor="#a8cdf7" />
          <stop offset="100%" stopColor="#7aaee8" />
        </radialGradient>
        <linearGradient id={`${uid}-flame`} x1="1" y1="0.5" x2="0" y2="0.5">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="45%" stopColor="#fb923c" />
          <stop offset="80%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#fef3c7" />
        </linearGradient>
        <radialGradient id={`${uid}-engine`}>
          <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fcd34d" stopOpacity="0" />
        </radialGradient>

        {/* Alpha fade awan (bawah transparan, atas penuh) — koordinat lokal awan. */}
        <linearGradient id={`${uid}-cloud-white`} gradientUnits="userSpaceOnUse" x1="0" y1="126" x2="0" y2="-146">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="18%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${uid}-cloud-shade`} gradientUnits="userSpaceOnUse" x1="0" y1="126" x2="0" y2="-146">
          <stop offset="0%" stopColor="#cfe4f8" stopOpacity="0" />
          <stop offset="18%" stopColor="#cfe4f8" stopOpacity="0.6" />
          <stop offset="45%" stopColor="#cfe4f8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#cfe4f8" stopOpacity="1" />
        </linearGradient>
      </defs>

      {/* Langit */}
      <rect width="1600" height="900" fill={`url(#${uid}-sky)`} />

      {/* Matahari (digeser sedikit ke kanan dan ke bawah) */}
      <circle className="rh-sun-glow" cx="360" cy="250" r="310" fill={`url(#${uid}-glow)`} />
      <circle cx="360" cy="250" r="118" fill={`url(#${uid}-sun)`} />

      {/* Awan atas (sebaris matahari) */}
      <Cloud x={2100} y={100} scale={0.55} className="rh-cloud-far-a" opacity={0.9} whiteFill={whiteFill} shadeFill={shadeFill} />
      <Cloud x={2100} y={250} scale={0.5} className="rh-cloud-far-b" opacity={0.8} whiteFill={whiteFill} shadeFill={shadeFill} />

      {/* Burung — melayang sekaligus mengepak sayap */}
      <g transform="translate(2100 280)">
        <g className="rh-birds">
          {BIRDS.map((bird) => (
            <g key={bird.x} transform={`translate(${bird.x} ${bird.y}) scale(${bird.scale})`}>
              <g className="rh-bird" style={{ animationDelay: bird.bobDelay }}>
                <g className="rh-wing" style={{ animationDelay: bird.wingDelay }}>
                  <path
                    d="M 0 0 C 9 -10 19 -10 28 0 C 37 -10 47 -10 56 0"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    opacity={bird.opacity}
                  />
                </g>
              </g>
            </g>
          ))}
        </g>
      </g>

      {/* Roket: diagonal naik -> horizontal kanan ke kiri -> diagonal kanan atas ke kiri bawah */}
      <g className="rh-cruise">
        <g className="rh-float">
          <g transform="scale(1.06)">
            {/* Api mesin */}
            <ellipse
              className="rh-flame-glow"
              cx="-30"
              cy="2"
              rx="150"
              ry="52"
              fill={`url(#${uid}-engine)`}
            />
            <path
              className="rh-flame-outer"
              d="M 22 -34 C -40 -46 -112 -30 -186 2 C -112 34 -40 48 22 34 C 6 10 6 -10 22 -34 Z"
              fill={`url(#${uid}-flame)`}
            />
            <path
              className="rh-flame-inner"
              d="M 22 -24 C -22 -30 -78 -16 -132 2 C -78 20 -22 32 22 24 C 8 8 8 -8 22 -24 Z"
              fill="#fde68a"
            />
            <ellipse cx="2" cy="2" rx="26" ry="16" fill="#fff7d6" opacity="0.9" />

            {/* Sirip */}
            <path
              d="M 104 -46 C 68 -56 40 -78 26 -112 C 22 -122 32 -128 42 -122 C 78 -102 104 -78 116 -54 Z"
              fill="#f59e0b"
            />
            <path
              d="M 104 46 C 68 56 40 78 26 112 C 22 122 32 128 42 122 C 78 102 104 78 116 54 Z"
              fill="#e8890a"
            />

            {/* Nosel */}
            <path d="M 46 -26 L 14 -38 L 14 38 L 46 26 Z" fill="#475569" />

            {/* Badan */}
            <path
              d="M 300 0 C 300 -36 262 -50 224 -50 L 88 -50 C 54 -50 38 -28 38 0 C 38 28 54 50 88 50 L 224 50 C 262 50 300 36 300 0 Z"
              fill={`url(#${uid}-body)`}
            />
            <rect x="116" y="-50" width="20" height="100" fill="#fbbf24" />

            {/* Hidung */}
            <path
              d="M 300 0 C 300 -36 262 -50 224 -50 L 224 50 C 262 50 300 36 300 0 Z"
              fill={`url(#${uid}-nose)`}
            />
            <path
              d="M 288 -14 C 276 -34 254 -44 234 -46 C 258 -34 266 -20 268 -10 Z"
              fill="#60a5fa"
              opacity="0.75"
            />

            {/* Jendela */}
            <circle cx="170" cy="-2" r="34" fill="#ffffff" />
            <circle cx="170" cy="-2" r="29" fill="none" stroke="#2563eb" strokeWidth="10" />
            <circle cx="170" cy="-2" r="24" fill={`url(#${uid}-glass)`} />
            <ellipse cx="162" cy="-11" rx="7" ry="5" fill="#ffffff" opacity="0.75" />
          </g>
        </g>
      </g>

      {/* Awan bawah: di luar band horizontal roket supaya tidak tertutup roket */}
      <Cloud x={2100} y={710} scale={0.9} className="rh-cloud-mid" opacity={0.95} whiteFill={whiteFill} shadeFill={shadeFill} />
      <Cloud x={2100} y={820} scale={1.15} className="rh-cloud-near" whiteFill={whiteFill} shadeFill={shadeFill} />
      <Cloud x={2100} y={930} scale={1.45} className="rh-cloud-big" whiteFill={whiteFill} shadeFill={shadeFill} />
    </svg>
  );
}

export default RocketHeroIllustration;
