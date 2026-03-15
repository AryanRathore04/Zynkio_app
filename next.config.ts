import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,

  // Expose NODE_ENV to client-side code through NEXT_PUBLIC_ prefix
  env: {
    NEXT_PUBLIC_NODE_ENV: process.env.NODE_ENV || 'development',
  },

  // Performance: Enable compiler optimizations
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? {
            exclude: ["error", "warn"],
          }
        : false,
  },

  // Performance: Enable experimental features
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-icons",
      "@radix-ui/react-dialog",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-tooltip",
      "@radix-ui/react-accordion",
      "date-fns",
      "recharts",
      "@tanstack/react-query",
      "@tanstack/react-table",
      "react-day-picker",
      "cmdk",
      "@dnd-kit/core",
      "@dnd-kit/sortable",
      "@dnd-kit/modifiers",
      "@dnd-kit/utilities",
      "embla-carousel-react",
    ],
    // Enable streaming and React 19 features
    ppr: false, // Partial Prerendering - disabled for now, enable when stable
  },

  // Performance: Enable output optimization
  output: "standalone",

  // Reduce bundle size by excluding server-only packages from client
  serverExternalPackages: [
    "mongoose",
    "nodemailer",
    "pdfkit",
    "winston",
    "twilio",
    "bcrypt",
    "bcryptjs",
  ],

  // Empty turbopack config to silence webpack warning
  turbopack: {},

  images: {
    remotePatterns: [
      // Third-party CDNs
      { protocol: "https", hostname: "images.unsplash.com" },
    { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "cdn.builder.io" },
      { protocol: "https", hostname: "www.openstreetmap.org" },
      { protocol: "https", hostname: "*.tile.openstreetmap.org" },
      { protocol: "https", hostname: "unpkg.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      
      // PRIMARY: CloudFront CDN (Production)
      // Configured: d1k456vd5gtsn4.cloudfront.net
      ...(process.env.NEXT_PUBLIC_CDN_DOMAIN
        ? [
            {
              protocol: "https" as const,
              hostname: process.env.NEXT_PUBLIC_CDN_DOMAIN,
            },
          ]
        : []),
      
      // Direct S3 Access (Always allowed for existing images)
      // SECURITY: Use environment-driven bucket names when possible
      ...(process.env.AWS_S3_BUCKET_NAME
        ? [
            {
              protocol: "https" as const,
              hostname: `${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`,
            },
          ]
        : [
            {
              protocol: "https" as const,
              hostname: "cityscroll-public-uploads.s3.us-east-1.amazonaws.com",
            },
          ]),
      {
        protocol: "https" as const,
        hostname: `s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com`,
        pathname: `/${process.env.AWS_S3_BUCKET_NAME || 'cityscroll-public-uploads'}/**`,
      },
    ],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000,
    dangerouslyAllowSVG: false, // SECURITY: Disable SVG processing to prevent XSS via uploaded SVGs
    unoptimized: false,
  },

  async headers() {
    return [
      {
        // Cache static assets aggressively
        source: "/:all*(svg|jpg|jpeg|png|gif|ico|webp|avif|woff|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Cache JS/CSS with revalidation
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Apply security headers to all routes
        source: "/(.*)",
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
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://checkout.razorpay.com https://vercel.live",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: https: blob:",
              "connect-src 'self' https://vercel.live https://*.vercel-insights.com https://api.razorpay.com https://lumberjack.razorpay.com https://api.cloudinary.com https://*.s3.*.amazonaws.com https://s3.amazonaws.com https://*.tile.openstreetmap.org https://nominatim.openstreetmap.org https://*.cloudfront.net",
              "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://api.razorpay.com",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
      {
        // Additional headers for API routes
        source: "/api/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, max-age=0",
          },
        ],
      },
    ];
  },

  /**
   * URL Rewrites — SEO-friendly city+service URLs
   *
   * Public SEO URL (in sitemap, shown to users/Google):
   *   /salons-in-indore
   *   /spa-services-indore
   *   /bridal-makeup-indore
   *   /home-beauty-services-indore
   *
   * Maps to internal Next.js route:
   *   /city-services/[city]/[service]
   *
   * The `source` pattern uses Next.js named params (:city) which capture
   * any URL-safe string, including hyphenated city names like "new-delhi".
   */
  async rewrites() {
    return {
      beforeFiles: [
        // /privacy-policy → /privacy (store-required canonical URL)
        {
          source: "/privacy-policy",
          destination: "/privacy",
        },
        // /salons-in-{city} → /city-services/{city}/salons
        {
          source: "/salons-in-:city",
          destination: "/city-services/:city/salons",
        },
        // /spa-services-{city} → /city-services/{city}/spa
        {
          source: "/spa-services-:city",
          destination: "/city-services/:city/spa",
        },
        // /bridal-makeup-{city} → /city-services/{city}/bridal
        {
          source: "/bridal-makeup-:city",
          destination: "/city-services/:city/bridal",
        },
        // /home-beauty-services-{city} → /city-services/{city}/home
        {
          source: "/home-beauty-services-:city",
          destination: "/city-services/:city/home",
        },
        // /beauty-services-{city} → /city-services/{city} (city landing page)
        {
          source: "/beauty-services-:city",
          destination: "/city-services/:city",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
