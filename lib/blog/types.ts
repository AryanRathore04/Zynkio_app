/**
 * Blog TypeScript types
 *
 * All content is statically typed so the blog works without a CMS.
 * When you're ready to migrate to a headless CMS (Sanity, Contentlayer,
 * etc.), these interfaces remain the contract — only the data source changes.
 */

export interface BlogAuthor {
  name: string;
  /** Relative path to author avatar */
  avatar?: string;
  bio?: string;
}

export interface BlogPost {
  /** URL-safe slug used as the page route: /blog/[slug] */
  slug: string;
  title: string;
  /** Short summary used for meta description and card excerpt */
  excerpt: string;
  /**
   * Full article body as an array of content blocks.
   * Keeping it structured (rather than raw HTML) allows rendering with full
   * control over semantics and styling.
   */
  body: ContentBlock[];
  /** Absolute or relative URL for the featured image */
  coverImage: string;
  coverImageAlt: string;
  publishedAt: Date;
  updatedAt?: Date;
  author: BlogAuthor;
  /** Primary city the article is written for — drives city-keyword SEO */
  city: string;
  /** Broad service category the article targets */
  category: BlogCategory;
  tags: string[];
  /** Pre-built FAQ items for FAQ schema */
  faqs: FAQEntry[];
  /** Related post slugs for internal linking */
  relatedSlugs?: string[];
  /** Target keywords for this post (informational, not rendered) */
  targetKeywords?: string[];
}

export type BlogCategory =
  | "bridal-makeup"
  | "salons"
  | "spa"
  | "home-services"
  | "tips"
  | "guides";

export interface FAQEntry {
  question: string;
  answer: string;
}

// ─── Content block types ─────────────────────────────────────────────────────

export type ContentBlock =
  | ParagraphBlock
  | HeadingBlock
  | ListBlock
  | ImageBlock
  | CalloutBlock;

export interface ParagraphBlock {
  type: "paragraph";
  text: string;
}

export interface HeadingBlock {
  type: "heading";
  level: 2 | 3;
  text: string;
}

export interface ListBlock {
  type: "list";
  ordered: boolean;
  items: string[];
}

export interface ImageBlock {
  type: "image";
  src: string;
  alt: string;
  caption?: string;
}

export interface CalloutBlock {
  type: "callout";
  variant: "tip" | "info" | "warning";
  text: string;
}
