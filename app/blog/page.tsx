import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getSortedBlogPosts } from "@/lib/blog/data";
import type { BlogPost } from "@/lib/blog/types";
import { JsonLd } from "@/components/seo/JsonLd";
import { getBreadcrumbSchema } from "@/lib/seo/schemas";
import { BRAND } from "@/lib/brand";

// ─── Page metadata ────────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: "Zynkio Blog | Beauty, Wellness & Salon Tips",
  description:
    "Expert beauty and wellness tips, salon guides, bridal makeup advice, and hyperlocal industry insights from the Zynkio team. Discover top services in Indore and beyond.",
  alternates: {
    canonical: `${BRAND.url}/blog`,
  },
  openGraph: {
    title: "Zynkio Blog | Beauty, Wellness & Salon Tips",
    description:
      "Expert beauty and wellness insights from Zynkio — India's hyperlocal beauty booking platform.",
    url: `${BRAND.url}/blog`,
    type: "website",
    locale: "en_IN",
    siteName: BRAND.name,
  },
};

// ─── Category label map ───────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<BlogPost["category"], string> = {
  "bridal-makeup": "Bridal Makeup",
  salons: "Salons",
  spa: "Spa & Wellness",
  "home-services": "Home Services",
  tips: "Beauty Tips",
  guides: "Guides",
};

const CATEGORY_COLORS: Record<BlogPost["category"], string> = {
  "bridal-makeup": "bg-pink-100 text-pink-800",
  salons: "bg-purple-100 text-purple-800",
  spa: "bg-teal-100 text-teal-800",
  "home-services": "bg-blue-100 text-blue-800",
  tips: "bg-amber-100 text-amber-800",
  guides: "bg-green-100 text-green-800",
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function BlogIndexPage() {
  const posts = getSortedBlogPosts();

  const breadcrumb = getBreadcrumbSchema([
    { name: "Home", url: BRAND.url },
    { name: "Blog", url: `${BRAND.url}/blog` },
  ]);

  return (
    <>
      <JsonLd data={breadcrumb} />

      <main className="min-h-screen bg-background">
        {/* Hero */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-primary/5 py-16 md:py-24 border-b border-border">
          <div className="container mx-auto px-4 text-center max-w-3xl">
            <p className="text-primary font-semibold text-sm uppercase tracking-wider mb-3">
              Zynkio Blog
            </p>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4 leading-tight">
              Beauty, Wellness &amp; Salon Insights
            </h1>
            <p className="text-muted-foreground text-base md:text-lg">
              Expert guides on salons, spas, bridal makeup, and home beauty
              services — curated for India&apos;s hyperlocal beauty community.
            </p>
          </div>
        </section>

        {/* Post grid */}
        <section className="container mx-auto px-4 py-12 md:py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {posts.map((post) => (
              <BlogCard key={post.slug} post={post} />
            ))}
          </div>

          {posts.length === 0 && (
            <p className="text-center text-muted-foreground py-16 text-lg">
              New articles coming soon. Check back shortly!
            </p>
          )}
        </section>

        {/* CTA banner */}
        <section className="bg-primary/5 border-t border-border py-12">
          <div className="container mx-auto px-4 text-center max-w-2xl">
            <h2 className="text-2xl font-bold text-foreground mb-3">
              Ready to Book a Beauty Service in Indore?
            </h2>
            <p className="text-muted-foreground mb-6">
              Discover verified salons, spas, and home service professionals on
              Zynkio — India&apos;s trusted hyperlocal beauty platform.
            </p>
            <Link
              href="/salons"
              className="inline-block bg-primary text-primary-foreground px-8 py-3 rounded-full font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse Services
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}

// ─── BlogCard ─────────────────────────────────────────────────────────────────

function BlogCard({ post }: { post: BlogPost }) {
  const categoryLabel = CATEGORY_LABELS[post.category] ?? post.category;
  const categoryColor =
    CATEGORY_COLORS[post.category] ?? "bg-gray-100 text-gray-800";

  const formattedDate = post.publishedAt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <article className="bg-card rounded-2xl overflow-hidden border border-border shadow-sm hover:shadow-md transition-shadow flex flex-col">
      {/* Cover image */}
      <Link href={{ pathname: `/blog/${post.slug}` }} className="block relative h-52">
        <Image
          src={post.coverImage}
          alt={post.coverImageAlt}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        <span
          className={`absolute top-3 left-3 text-xs font-semibold px-2 py-1 rounded-full ${categoryColor}`}
        >
          {categoryLabel}
        </span>
      </Link>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        <p className="text-xs text-muted-foreground mb-2">{formattedDate}</p>

        <Link href={{ pathname: `/blog/${post.slug}` }}>
          <h2 className="text-base font-bold text-foreground mb-2 leading-snug hover:text-primary transition-colors line-clamp-2">
            {post.title}
          </h2>
        </Link>

        <p className="text-sm text-muted-foreground line-clamp-3 flex-1">
          {post.excerpt}
        </p>

        <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
          <span className="text-xs text-muted-foreground">{post.city}</span>
          <Link
            href={{ pathname: `/blog/${post.slug}` }}
            className="text-primary text-sm font-semibold hover:underline"
          >
            Read more →
          </Link>
        </div>
      </div>
    </article>
  );
}
