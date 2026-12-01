import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Alias `next-intl/config` -> src/i18n/request.ts (dibaca next-intl saat render).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isDev = process.env.NODE_ENV === "development";

// CSP: izinkan skrip/style inline milik Next, Snap Midtrans, dan frame peta.
// `img-src https:` sengaja longgar untuk tile peta; tidak ada skrip eksternal
// lain yang diizinkan.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://app.midtrans.com https://app.sandbox.midtrans.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://api.midtrans.com https://api.sandbox.midtrans.com",
  "frame-src 'self' https://app.midtrans.com https://app.sandbox.midtrans.com https://www.google.com https://maps.google.com https://www.openstreetmap.org https://*.basemaps.cartocdn.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Dev-only: izinkan akses HMR dari IP jaringan Windows (agent-browser dari WSL
  // membuka host ini; tanpa ini resource /_next/* diblokir dan hydration mati).
  allowedDevOrigins: ["10.230.65.145", "192.168.96.1", "localhost"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Content-Security-Policy",
            value: csp,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
