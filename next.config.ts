import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";
import { withSentryConfig } from "@sentry/nextjs";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // pg doit rester en require() natif — le bundler webpack le transforme incorrectement
  serverExternalPackages: ["pg", "pg-pool"],
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Isole la fenêtre des autres origines. 'same-origin-allow-popups' = Stripe Checkout
          // popup reste fonctionnel mais window.opener cross-origin est neutralisé.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          // Empêche les sites tiers d'embarquer nos ressources via <img>, <script>, etc.
          // 'same-site' permet à dev2.winelio.app et winelio.app de partager si besoin.
          { key: "Cross-Origin-Resource-Policy", value: "same-site" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(self), payment=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://*.js.stripe.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev https://supabase.aide-multimedia.fr https://*.supabase.co https://*.stripe.com",
              "media-src 'self' blob: https://pub-e56c979d6a904d1ea7337ebd66a974a5.r2.dev https://c5eb5367f9d0d7332657ff39de420776.r2.cloudflarestorage.com https://*.c5eb5367f9d0d7332657ff39de420776.r2.cloudflarestorage.com https://supabase.aide-multimedia.fr https://*.supabase.co",
              "font-src 'self'",
              "connect-src 'self' https://c5eb5367f9d0d7332657ff39de420776.r2.cloudflarestorage.com https://*.c5eb5367f9d0d7332657ff39de420776.r2.cloudflarestorage.com https://supabase.aide-multimedia.fr wss://supabase.aide-multimedia.fr https://geo.api.gouv.fr https://recherche-entreprises.api.gouv.fr https://api.stripe.com https://*.stripe.com https://m.stripe.network",
              "frame-src 'self' https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://*.stripe.com https://checkout.stripe.com https://m.stripe.network",
              "worker-src 'self' blob: https://js.stripe.com https://m.stripe.network",
              "form-action 'self' https://hooks.stripe.com https://*.stripe.com",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

const isSentryEnabled = !!(
  process.env.SENTRY_ORG ||
  process.env.SENTRY_DSN ||
  process.env.NEXT_PUBLIC_SENTRY_DSN
);

export default isSentryEnabled
  ? withSentryConfig(nextConfig, {
      // Token Sentry pour upload des source maps (à mettre dans Coolify : SENTRY_AUTH_TOKEN)
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      // Pas de logs de build verbeux
      silent: !process.env.CI,
      // Désactivé localement (no DSN) ; activé en prod si DSN posé
      disableLogger: true,
      // Tunnel pour contourner les ad-blockers qui bloquent ingest.sentry.io
      tunnelRoute: "/monitoring/sentry",
      // N'upload pas les source maps si pas de token (build local non bloqué)
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
    })
  : nextConfig;
