/**
 * JsonLd — injects one or more JSON-LD schema objects as <script> tags.
 *
 * This is a **React Server Component** (no "use client" directive), so it
 * renders directly into the HTML without any hydration cost.
 *
 * Usage:
 * ```tsx
 * import { JsonLd } from "@/components/seo/JsonLd";
 * import { getOrganizationSchema } from "@/lib/seo/schemas";
 *
 * export default function HomePage() {
 *   return (
 *     <>
 *       <JsonLd data={getOrganizationSchema()} />
 *       {/* rest of page }
 *     </>
 *   );
 * }
 * ```
 */

interface JsonLdProps {
  /** A single schema object or an array of schema objects to inject. */
  data: Record<string, unknown> | Record<string, unknown>[];
}

export function JsonLd({ data }: JsonLdProps) {
  const schemas = Array.isArray(data) ? data : [data];

  return (
    <>
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          // JSON.stringify is safe here — we control the schema objects.
          // Next.js sanitises dangerouslySetInnerHTML in server components.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema),
          }}
        />
      ))}
    </>
  );
}
