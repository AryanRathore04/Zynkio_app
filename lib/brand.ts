/**
 * Central brand constants — single source of truth for platform identity.
 *
 * For **server-side** code (API routes, email templates, PDF generation):
 *   Import from here directly as static constants.
 *
 * For **client-side** code (React components):
 *   Prefer `useSiteSettings()` hook or `SiteSettingsService.getSettings()`
 *   which fetches the admin-configurable value from the database.
 *   These constants serve as the compile-time fallback.
 */

export const BRAND = {
  /** Display name shown to users */
  name: "Zynkio",

  /** Support email */
  supportEmail: "support@zynkio.com",

  /** No-reply email sender */
  noreplyEmail: "noreply@zynkio.com",

  /** Privacy email */
  privacyEmail: "privacy@zynkio.com",

  /** Production domain (no protocol) */
  domain: "zynkio.com",

  /** Full production URL */
  url: "https://zynkio.com",

  /** Copyright line */
  copyright: `© ${new Date().getFullYear()} Zynkio`,

  /** Tagline */
  tagline: "Your wellness journey starts here",
} as const;
