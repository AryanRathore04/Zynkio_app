import Link from "next/link";

interface CategoryData {
  category: string;
  count: number;
}

interface CategoryGridProps {
  categories: CategoryData[];
}

const categoryIcons: Record<string, React.ReactNode> = {
  "beauty & wellness": (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" opacity="0.5" />
    </svg>
  ),
  spa: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c-1.2 2-3 4-3 6.5a3 3 0 006 0C15 7 13.2 5 12 3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 10c1.5 1 3 3 3 5a3.5 3.5 0 01-7 0c0-2.5 2-4.5 4-5z" opacity="0.6" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.5 10c-1.5 1-3 3-3 5a3.5 3.5 0 007 0c0-2.5-2-4.5-4-5z" opacity="0.6" />
    </svg>
  ),
  massage: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6.75a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 20.118a7.5 7.5 0 0115 0" opacity="0.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 14c-1 1-2 3-2 5M16 14c1 1 2 3 2 5" />
    </svg>
  ),
  beauty: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828L21 8.657l-2.829-2.828-6.17 6.17a4.5 4.5 0 000 2.83z" />
    </svg>
  ),
  nails: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" opacity="0.5" />
    </svg>
  ),
  wellness: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0 2.485-2.099 4.5-4.688 4.5-1.935 0-3.597-1.126-4.312-2.733-.715 1.607-2.377 2.733-4.313 2.733C5.1 12.75 3 10.735 3 8.25 3 5.765 5.1 3.75 7.688 3.75c1.935 0 3.597 1.126 4.312 2.733.715-1.607 2.377-2.733 4.313-2.733C18.9 3.75 21 5.765 21 8.25z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 12.75v7.5M9 17.25h6" opacity="0.5" />
    </svg>
  ),
  facial: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <circle cx="12" cy="10" r="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="9" r="0.75" fill="currentColor" />
      <circle cx="14.5" cy="9" r="0.75" fill="currentColor" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12.5c.833.667 3.333.667 5 0" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 17v3M9.5 20h5" opacity="0.5" />
    </svg>
  ),
  makeup: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828L21 8.657l-2.829-2.828-6.17 6.17a4.5 4.5 0 000 2.83z" />
    </svg>
  ),
  waxing: (
    <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
    </svg>
  ),
};

const categoryMap: Record<string, { label: string; serviceId: string }> = {
  "beauty & wellness": { label: "Hair Care", serviceId: "hair" },
  spa: { label: "Spa & Wellness", serviceId: "spa" },
  massage: { label: "Massage", serviceId: "massage" },
  beauty: { label: "Beauty", serviceId: "beauty" },
  nails: { label: "Nails", serviceId: "nails" },
  wellness: { label: "Wellness", serviceId: "wellness" },
  facial: { label: "Facial", serviceId: "facial" },
  makeup: { label: "Makeup", serviceId: "makeup" },
  waxing: { label: "Waxing", serviceId: "waxing" },
};

const fallbackCategories = [
  { id: "hair", label: "Hair Care", count: "12,000+ places" },
  { id: "spa", label: "Spa & Wellness", count: "8,500+ places" },
  { id: "massage", label: "Massage", count: "15,000+ places" },
  { id: "beauty", label: "Beauty", count: "9,200+ places" },
  { id: "nails", label: "Nails", count: "6,800+ places" },
  { id: "wellness", label: "Wellness", count: "4,300+ places" },
];

const renderCard = (
  key: string,
  href: string,
  icon: React.ReactNode,
  label: string,
  countText: string
) => (
  <Link
    key={key}
    href={href as any}
    className="group flex flex-col items-center gap-3 p-4 sm:p-5 rounded-2xl hover:bg-accent hover:shadow-md transition-all text-center border border-border hover:border-primary/40 bg-background"
  >
    <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors shrink-0">
      {icon}
    </div>
    <div>
      <h3 className="font-semibold text-foreground group-hover:text-primary text-sm leading-tight">
        {label}
      </h3>
      <p className="text-xs text-muted-foreground mt-1">{countText}</p>
    </div>
  </Link>
);

export function CategoryGrid({ categories }: CategoryGridProps) {
  const items =
    categories.length > 0
      ? categories.slice(0, 6).map((category) => {
          const categoryKey = category.category.toLowerCase();
          const mapped = categoryMap[categoryKey] || {
            label:
              category.category.charAt(0).toUpperCase() +
              category.category.slice(1),
            serviceId: categoryKey,
          };
          const icon =
            categoryIcons[categoryKey] || categoryIcons["wellness"];
          return {
            key: category.category,
            href: `/salons?services=${mapped.serviceId}`,
            icon,
            label: mapped.label,
            countText: `${category.count.toLocaleString()}+ places`,
          };
        })
      : fallbackCategories.map((c) => ({
          key: c.id,
          href: `/salons?services=${c.id}`,
          icon: categoryIcons[c.id] || categoryIcons["wellness"],
          label: c.label,
          countText: c.count,
        }));

  return (
    <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
      {items.map((item) =>
        renderCard(item.key, item.href, item.icon, item.label, item.countText)
      )}
    </div>
  );
}
