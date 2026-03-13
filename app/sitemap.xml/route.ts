import { connectDB } from "@/lib/mongodb";
import { SUPPORTED_CITIES, SERVICE_TYPES } from "@/lib/seo/cityConfig";
import { getAllBlogSlugs } from "@/lib/blog/data";

// Define the sitemap structure
interface SitemapEntry {
  url: string;
  lastModified?: Date;
  changefreq?:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority?: number;
}

// Get all active vendors for sitemap
async function getAllActiveVendors() {
  try {
    await connectDB();
    const User = (await import("../../models/User")).default;

    const vendors = await User.find({
      userType: "vendor",
      status: "approved",
    })
      .select("_id updatedAt")
      .lean();

    return vendors.map((vendor: any) => ({
      id: vendor._id.toString(),
      lastModified: vendor.updatedAt || new Date(),
    }));
  } catch (error) {
    console.error("Error fetching vendors for sitemap:", error);
    return [];
  }
}

export async function GET() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://zynkio.com";

    // Get all active vendors
    const vendors = await getAllActiveVendors();

    // ── Static core pages ──────────────────────────────────────────────────
    const staticPages: SitemapEntry[] = [
      {
        url: `${baseUrl}/`,
        lastModified: new Date(),
        changefreq: "daily",
        priority: 1.0,
      },
      {
        url: `${baseUrl}/salons`,
        lastModified: new Date(),
        changefreq: "daily",
        priority: 0.9,
      },
      {
        url: `${baseUrl}/about`,
        lastModified: new Date(),
        changefreq: "monthly",
        priority: 0.6,
      },
      {
        url: `${baseUrl}/become-partner`,
        lastModified: new Date(),
        changefreq: "monthly",
        priority: 0.7,
      },
      {
        url: `${baseUrl}/help`,
        lastModified: new Date(),
        changefreq: "monthly",
        priority: 0.5,
      },
      {
        url: `${baseUrl}/privacy`,
        lastModified: new Date(),
        changefreq: "yearly",
        priority: 0.3,
      },
      {
        url: `${baseUrl}/blog`,
        lastModified: new Date(),
        changefreq: "daily",
        priority: 0.8,
      },
    ];

    // ── Vendor / salon pages ───────────────────────────────────────────────
    const salonPages: SitemapEntry[] = vendors.map((vendor) => ({
      url: `${baseUrl}/salon/${vendor.id}`,
      lastModified: vendor.lastModified,
      changefreq: "weekly",
      priority: 0.8,
    }));

    // ── Location SEO pages (city landing + city×service) ──────────────────
    const cityPages: SitemapEntry[] = SUPPORTED_CITIES.map((city) => ({
      url: `${baseUrl}/city-services/${city.slug}`,
      lastModified: new Date(),
      changefreq: "weekly",
      priority: 0.85,
    }));

    const cityServicePages: SitemapEntry[] = SUPPORTED_CITIES.flatMap((city) =>
      SERVICE_TYPES.map((service) => ({
        url: `${baseUrl}/city-services/${city.slug}/${service.slug}`,
        lastModified: new Date(),
        changefreq: "weekly",
        priority: 0.85,
      }))
    );

    // SEO-friendly public URLs (rewritten from city-services internally)
    const seoFriendlyUrls: SitemapEntry[] = SUPPORTED_CITIES.flatMap((city) =>
      SERVICE_TYPES.map((service) => {
        const serviceSlug =
          service.slug === "home"
            ? "home-beauty-services"
            : `${service.slug}-services`;
        return {
          url: `${baseUrl}/${serviceSlug}-${city.slug}`,
          lastModified: new Date(),
          changefreq: "weekly",
          priority: 0.85,
        };
      })
    );

    // ── Blog post pages ────────────────────────────────────────────────────
    const blogSlugs = getAllBlogSlugs();
    const blogPages: SitemapEntry[] = blogSlugs.map((slug) => ({
      url: `${baseUrl}/blog/${slug}`,
      lastModified: new Date(),
      changefreq: "monthly",
      priority: 0.7,
    }));

    // ── Combine all entries ────────────────────────────────────────────────
    const allPages = [
      ...staticPages,
      ...salonPages,
      ...cityPages,
      ...cityServicePages,
      ...seoFriendlyUrls,
      ...blogPages,
    ];

    // ── Generate XML sitemap ───────────────────────────────────────────────
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:mobile="http://www.google.com/schemas/sitemap-mobile/1.0"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${allPages
  .map(
    (page) => `  <url>
    <loc>${page.url}</loc>
    <lastmod>${page.lastModified?.toISOString()}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;

    return new Response(sitemap, {
      status: 200,
      headers: {
        "Content-Type": "application/xml",
        // Cache for 1 hour in CDN, revalidate after; no stale in browser
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Robots-Tag": "noindex", // prevent the sitemap itself from being indexed
      },
    });
  } catch (error) {
    console.error("Error generating sitemap:", error);

    // Return a minimal fallback sitemap
    const fallbackSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${process.env.NEXT_PUBLIC_APP_URL || "https://zynkio.com"}/</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;

    return new Response(fallbackSitemap, {
      status: 200,
      headers: { "Content-Type": "application/xml" },
    });
  }
}
