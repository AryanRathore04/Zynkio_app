import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  getBlogPostBySlug,
  getAllBlogSlugs,
  getRelatedPosts,
} from "@/lib/blog/data";
import type { BlogPost, ContentBlock } from "@/lib/blog/types";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  getArticleSchema,
  getBreadcrumbSchema,
  getFAQSchema,
} from "@/lib/seo/schemas";
import { buildBlogPostMetadata } from "@/lib/seo/metadata";
import { BRAND } from "@/lib/brand";

// typedRoutes workaround: cast new route hrefs until `next dev` regenerates types
type AH = `/${string}`;

// ─── Static generation ────────────────────────────────────────────────────────

export function generateStaticParams() {
  return getAllBlogSlugs().map((slug) => ({ slug }));
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) return { title: "Post Not Found" };

  return buildBlogPostMetadata({
    title: post.title,
    description: post.excerpt,
    slug: post.slug,
    publishedAt: post.publishedAt,
    modifiedAt: post.updatedAt,
    image: post.coverImage,
    keywords: post.targetKeywords,
  });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) notFound();

  const relatedPosts = getRelatedPosts(slug);
  const postUrl = `${BRAND.url}/blog/${post.slug}`;

  const schemas = [
    getArticleSchema({
      headline: post.title,
      description: post.excerpt,
      url: postUrl,
      imageUrl: post.coverImage,
      publishedAt: post.publishedAt,
      modifiedAt: post.updatedAt,
      keywords: post.targetKeywords,
    }),
    getBreadcrumbSchema([
      { name: "Home", url: BRAND.url },
      { name: "Blog", url: `${BRAND.url}/blog` },
      { name: post.title, url: postUrl },
    ]),
    ...(post.faqs.length > 0 ? [getFAQSchema(post.faqs)] : []),
  ];

  const formattedDate = post.publishedAt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <JsonLd data={schemas} />

      <main className="min-h-screen bg-background">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="bg-muted/50 border-b border-border">
          <div className="container mx-auto px-4 py-2 text-sm text-muted-foreground flex items-center gap-2">
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            <span>/</span>
            <Link href={{ pathname: "/blog" }} className="hover:text-primary transition-colors">
              Blog
            </Link>
            <span>/</span>
            <span className="text-foreground line-clamp-1">{post.title}</span>
          </div>
        </nav>

        {/* Article */}
        <article
          className="container mx-auto px-4 py-10 md:py-16 max-w-3xl"
          itemScope
          itemType="https://schema.org/BlogPosting"
        >
          {/* Meta */}
          <header className="mb-8">
            <p className="text-primary text-sm font-semibold uppercase tracking-wider mb-2">
              {post.city} · {post.category.replace(/-/g, " ")}
            </p>
            <h1
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight"
              itemProp="headline"
            >
              {post.title}
            </h1>
            <p className="text-muted-foreground text-base mb-4" itemProp="description">
              {post.excerpt}
            </p>
            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
              <span itemProp="author">{post.author.name}</span>
              <span>·</span>
              <time dateTime={post.publishedAt.toISOString()} itemProp="datePublished">
                {formattedDate}
              </time>
              {post.updatedAt && (
                <>
                  <span>·</span>
                  <span>
                    Updated{" "}
                    <time dateTime={post.updatedAt.toISOString()} itemProp="dateModified">
                      {post.updatedAt.toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </time>
                  </span>
                </>
              )}
            </div>
          </header>

          {/* Cover image */}
          <div className="relative w-full h-64 md:h-96 rounded-2xl overflow-hidden mb-10">
            <Image
              src={post.coverImage}
              alt={post.coverImageAlt}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
              itemProp="image"
            />
          </div>

          {/* Body */}
          <div className="prose prose-lg max-w-none" itemProp="articleBody">
            {post.body.map((block, i) => (
              <ContentBlockRenderer key={i} block={block} />
            ))}
          </div>

          {/* Tags */}
          {post.tags.length > 0 && (
            <div className="mt-8 pt-6 border-t border-border">
              <p className="text-sm font-semibold text-muted-foreground mb-3">
                Tags:
              </p>
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="bg-muted text-muted-foreground text-xs font-medium px-3 py-1 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* FAQ section */}
          {post.faqs.length > 0 && (
            <section className="mt-10 pt-8 border-t border-border">
              <h2 className="text-xl font-bold text-foreground mb-6">
                Frequently Asked Questions
              </h2>
              <dl className="space-y-6">
                {post.faqs.map((faq, i) => (
                  <div key={i} className="bg-muted/50 rounded-xl p-5">
                    <dt className="font-semibold text-foreground mb-2">
                      {faq.question}
                    </dt>
                    <dd className="text-muted-foreground text-sm leading-relaxed">
                      {faq.answer}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* CTA */}
          <div className="mt-10 bg-primary/5 rounded-2xl p-6 text-center border border-primary/10">
            <h2 className="font-bold text-foreground text-lg mb-2">
              Ready to Book in {post.city}?
            </h2>
            <p className="text-muted-foreground text-sm mb-4">
              Find verified {post.city} professionals on Zynkio and book
              instantly.
            </p>
            <Link
              href="/salons"
              className="inline-block bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse Services in {post.city}
            </Link>
          </div>
        </article>

        {/* Related posts */}
        {relatedPosts.length > 0 && (
          <section className="bg-muted/30 border-t border-border py-12">
            <div className="container mx-auto px-4 max-w-4xl">
              <h2 className="text-xl font-bold text-foreground mb-6">
                You Might Also Like
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {relatedPosts.map((related) => (
                  <Link
                    key={related.slug}
                    href={{ pathname: `/blog/${related.slug}` }}
                    className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-md transition-shadow"
                  >
                    <div className="relative h-36">
                      <Image
                        src={related.coverImage}
                        alt={related.coverImageAlt}
                        fill
                        className="object-cover"
                        sizes="300px"
                      />
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-muted-foreground mb-1">
                        {related.city}
                      </p>
                      <h3 className="text-sm font-semibold text-foreground line-clamp-2 hover:text-primary transition-colors">
                        {related.title}
                      </h3>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Back to blog */}
        <div className="container mx-auto px-4 py-8 max-w-3xl">
          <Link
            href={{ pathname: "/blog" }}
            className="text-primary font-semibold text-sm hover:underline"
          >
            ← Back to Blog
          </Link>
        </div>
      </main>
    </>
  );
}

// ─── Content block renderer ───────────────────────────────────────────────────

function ContentBlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case "paragraph":
      return <p className="text-foreground/90 leading-relaxed mb-4">{block.text}</p>;

    case "heading":
      if (block.level === 2) {
        return (
          <h2 className="text-xl md:text-2xl font-bold text-foreground mt-8 mb-3">
            {block.text}
          </h2>
        );
      }
      return (
        <h3 className="text-lg font-bold text-foreground mt-6 mb-2">
          {block.text}
        </h3>
      );

    case "list":
      if (block.ordered) {
        return (
          <ol className="list-decimal list-inside space-y-2 mb-4 text-foreground/90">
            {block.items.map((item, i) => (
              <li key={i} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ol>
        );
      }
      return (
        <ul className="list-disc list-inside space-y-2 mb-4 text-foreground/90">
          {block.items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      );

    case "image":
      return (
        <figure className="my-6">
          <div className="relative w-full h-64 md:h-80 rounded-xl overflow-hidden">
            <Image
              src={block.src}
              alt={block.alt}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
          {block.caption && (
            <figcaption className="text-center text-sm text-muted-foreground mt-2">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );

    case "callout":
      const styles = {
        tip: "bg-green-50 border-green-200 text-green-900",
        info: "bg-blue-50 border-blue-200 text-blue-900",
        warning: "bg-amber-50 border-amber-200 text-amber-900",
      };
      const icons = { tip: "💡", info: "ℹ️", warning: "⚠️" };
      return (
        <div
          className={`border rounded-xl p-4 my-5 text-sm leading-relaxed ${styles[block.variant]}`}
        >
          <span className="mr-2">{icons[block.variant]}</span>
          {block.text}
        </div>
      );

    default:
      return null;
  }
}
