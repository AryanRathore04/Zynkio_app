import { BRAND } from "@/lib/brand";

export function DynamicFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <div className="text-muted-foreground text-sm">
      © {currentYear} {BRAND.name}, Inc. All rights reserved.
    </div>
  );
}
