type NotFoundIllustrationProps = {
  className?: string;
};

const ILLUSTRATION_STYLES = `
  .nf-lens {
    animation: nf-float 5.5s ease-in-out infinite;
  }
  .nf-shadow {
    transform-origin: 360px 252px;
    animation: nf-shadow-pulse 5.5s ease-in-out infinite;
  }
  .nf-ring {
    transform-origin: 360px 132px;
    animation: nf-spin 32s linear infinite;
  }
  @keyframes nf-float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-5px); }
  }
  @keyframes nf-shadow-pulse {
    0%, 100% { transform: scaleX(1); opacity: 0.08; }
    50% { transform: scaleX(0.92); opacity: 0.05; }
  }
  @keyframes nf-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    .nf-lens,
    .nf-shadow,
    .nf-ring {
      animation: none;
    }
  }
`;

/**
 * Ilustrasi 404 flat clean vector: angka 404 proporsional dengan angka nol
 * berbentuk kaca pembesar. Memakai `currentColor` dan token `--brand` agar
 * konsisten di tema terang maupun gelap.
 */
export default function NotFoundIllustration({ className }: NotFoundIllustrationProps) {
  return (
    <svg
      viewBox="0 0 720 280"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
    >
      <style>{ILLUSTRATION_STYLES}</style>

      {/* Garis kecepatan kiri, sejajar simetris dengan sisi kanan */}
      <g fill="currentColor">
        <rect x={24} y={96} width={38} height={10} rx={5} opacity={0.2} />
        <rect x={10} y={127} width={52} height={10} rx={5} opacity={0.32} />
        <rect x={32} y={158} width={30} height={10} rx={5} opacity={0.16} />
      </g>

      {/* Garis kecepatan kanan, sejajar simetris dengan sisi kiri */}
      <g fill="currentColor">
        <rect x={658} y={96} width={38} height={10} rx={5} opacity={0.2} />
        <rect x={658} y={127} width={52} height={10} rx={5} opacity={0.32} />
        <rect x={658} y={158} width={30} height={10} rx={5} opacity={0.16} />
      </g>

      {/* Bayangan lembut di bawah kaca pembesar */}
      <ellipse
        className="nf-shadow"
        cx={360}
        cy={252}
        rx={66}
        ry={5.5}
        fill="currentColor"
        opacity={0.08}
      />

      {/* Angka 4 kiri & kanan dengan bobot tebal seperti display font */}
      <g
        stroke="currentColor"
        strokeWidth={34}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M199 61 L199 203" />
        <path d="M199 61 L97 162 L229 162" />

        <path d="M593 61 L593 203" />
        <path d="M593 61 L491 162 L623 162" />
      </g>

      {/* Kaca pembesar sebagai angka nol (bingkai ramping agar tetap proporsional) */}
      <g className="nf-lens">
        {/* Tinta lensa halus */}
        <circle cx={360} cy={132} r={66} fill="var(--brand, #2563eb)" fillOpacity={0.08} />

        {/* Cincin panduan putus-putus */}
        <circle
          className="nf-ring"
          cx={360}
          cy={132}
          r={52}
          stroke="var(--brand, #2563eb)"
          strokeWidth={1.75}
          strokeDasharray="4 7"
          strokeOpacity={0.28}
        />

        {/* Kilau kaca diagonal */}
        <path
          d="M298.8 159.2 L387.2 70.8 A 67 67 0 0 1 402.1 79.9 L307.9 174.1 A 67 67 0 0 1 298.8 159.2 Z"
          fill="currentColor"
          fillOpacity={0.055}
        />
        <path
          d="M313.6 180.4 L408.4 85.6 A 67 67 0 0 1 411.7 89.3 L317.3 183.7 A 67 67 0 0 1 313.6 180.4 Z"
          fill="currentColor"
          fillOpacity={0.04}
        />

        {/* Retakan kaca halus dari tepi bingkai */}
        <g
          stroke="currentColor"
          strokeWidth={2.25}
          strokeOpacity={0.28}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M413 91 L396 104 L380 109 L368 123 L352 127" />
          <path d="M396 104 L389 124 L398 139 L385 156" />
          <path d="M389 124 L411 130 L426 125" />
          <path d="M307 173 L325 159 L338 165 L352 153" />
          <path d="M325 159 L328 141" />
        </g>

        {/* Bingkai kaca pembesar */}
        <circle cx={360} cy={132} r={77} stroke="currentColor" strokeWidth={22} />

        {/* Leher & gagang kaca pembesar */}
        <path
          d="M418 190 L432 204"
          stroke="currentColor"
          strokeWidth={13}
          strokeLinecap="round"
        />
        <path
          d="M436 208 L464 236"
          stroke="var(--brand, #2563eb)"
          strokeWidth={22}
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
