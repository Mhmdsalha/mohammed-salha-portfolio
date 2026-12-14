import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  experimental: {
    // src/app/global-not-found.tsx: unmatched URLs get a server-rendered localised 404 (D-026).
    globalNotFound: true,
    serverActions: {
      // Vercel caps function request bodies at 4.5 MB; match it below that, so local runs behave
      // like production (src/lib/images/rules.ts, D-030).
      bodySizeLimit: "4mb"
    }
  },
  // A first segment with a dot that is no real file ("/x.txt"; the middleware lets dots through)
  // would match [locale]. Send it to a path no route has, so the visitor gets our 404 page from
  // global-not-found.tsx (D-046). "afterFiles" runs after real files and fixed routes such as
  // /cv.pdf and /robots.txt, and before [locale].
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: [
      { source: "/:file([^/]*\\.[^/]*)/:rest*", destination: "/ar/not-found/:file/:rest*" }
    ],
    fallback: []
  }),
  images: {
    qualities: [75, 100],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co"
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      }
    ]
  }
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
