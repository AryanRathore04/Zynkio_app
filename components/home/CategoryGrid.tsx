import Link from "next/link";

interface CategoryData {
  category: string;
  count: number;
}

interface CategoryGridProps {
  categories: CategoryData[];
}

// SVG illustrations for each category — lightweight inline SVGs
const categoryIcons: Record<string, React.ReactNode> = {
  "beauty & wellness": (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l.354-.354a2.25 2.25 0 013.182 0l.354.354m0 0l.354.354a2.25 2.25 0 003.182 0L18 10.5" />
      <circle cx="14" cy="7" r="1.5" fill="currentColor" opacity="0.3" />
    </svg>
  ),
  spa: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c-1.2 2-3 4-3 6.5a3 3 0 006 0C15 7 13.2 5 12 3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 10c1.5 1 3 3 3 5a3.5 3.5 0 01-7 0c0-2.5 2-4.5 4-5z" opacity="0.6" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.5 10c-1.5 1-3 3-3 5a3.5 3.5 0 007 0c0-2.5-2-4.5-4-5z" opacity="0.6" />
    </svg>
  ),
  massage: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6.75a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 20.118a7.5 7.5 0 0115 0" opacity="0.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 14c-1 1-2 3-2 5M16 14c1 1 2 3 2 5" />
    </svg>
  ),
  beauty: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 2.25L12 9l3.75 6.75" opacity="0.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 2.25L12 9 8.25 15.75" opacity="0.5" />
    </svg>
  ),
  nails: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" opacity="0.5" />
    </svg>
  ),
  wellness: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0 2.485-2.099 4.5-4.688 4.5-1.935 0-3.597-1.126-4.312-2.733-.715 1.607-2.377 2.733-4.313 2.733C5.1 12.75 3 10.735 3 8.25 3 5.765 5.1 3.75 7.688 3.75c1.935 0 3.597 1.126 4.312 2.733.715-1.607 2.377-2.733 4.313-2.733C18.9 3.75 21 5.765 21 8.25z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 12.75v7.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25h6" opacity="0.5" />
    </svg>
  ),
  facial: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <circle cx="12" cy="10" r="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="9" r="0.75" fill="currentColor" />
      <circle cx="14.5" cy="9" r="0.75" fill="currentColor" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12.5c.833.667 3.333.667 5 0" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 17v3M9.5 20h5" opacity="0.5" />
    </svg>
  ),
  makeup: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828L21 8.657l-2.829-2.828-6.17 6.17a4.5 4.5 0 000 2.83z" />
    </svg>
  ),
  waxing: (
    <svg className="w-10 h-10 text-primary" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
    </svg>
  ),
};

const categoryMap: Record<
  string,
  { emoji: string; label: string; serviceId: string }
> = {
  "beauty & wellness": {
    emoji: "✂️",
    label: "Hair Care",
    serviceId: "hair",
  },
  spa: {
    emoji: "🧘‍♀️",
    label: "Spa & Wellness",
    serviceId: "spa",
  },
  massage: {
    emoji: "💆‍♀️",
    label: "Massage",
    serviceId: "massage",
  },
  beauty: {
    emoji: "💄",
    label: "Beauty",
    serviceId: "beauty",
  },
  nails: { emoji: "💅", label: "Nails", serviceId: "nails" },
  wellness: {
    emoji: "✨",
    label: "Wellness",
    serviceId: "wellness",
  },
  facial: {
    emoji: "💆",
    label: "Facial",
    serviceId: "facial",
  },
  makeup: {
    emoji: "💄",
    label: "Makeup",
    serviceId: "makeup",
  },
  waxing: {
    emoji: "✨",
    label: "Waxing",
    serviceId: "waxing",
  },
};

const fallbackCategories = [
  { id: "hair", emoji: "✂️", label: "Hair Care", count: "12,000+ places" },
  { id: "spa", emoji: "🧘‍♀️", label: "Spa & Wellness", count: "8,500+ places" },
  { id: "massage", emoji: "💆‍♀️", label: "Massage", count: "15,000+ places" },
  { id: "beauty", emoji: "💄", label: "Beauty", count: "9,200+ places" },
  { id: "nails", emoji: "💅", label: "Nails", count: "6,800+ places" },
  { id: "wellness", emoji: "✨", label: "Wellness", count: "4,300+ places" },
];

/**
 * CategoryGrid - Server-rendered with Link navigation
 * Scrollable on mobile, grid on desktop, with SVG category illustrations
 */
export function CategoryGrid({ categories }: CategoryGridProps) {
  const renderCard = (
    key: string,
    href: string,
    icon: React.ReactNode,
    emoji: string,
    label: string,
    countText: string
  ) => (
    <Link
      key={key}
      href={href as any}
      className="group min-w-[160px] sm:min-w-0 p-5 sm:p-8 rounded-2xl hover:bg-accent hover:shadow-lg transition-all text-left border border-border hover:border-primary bg-background relative overflow-hidden"
    >
      {/* Subtle background decoration */}
      <div className="absolute top-0 right-0 w-24 h-24 opacity-[0.04] pointer-events-none">
        <svg viewBox="0 0 100 100" className="w-full h-full text-primary" fill="currentColor">
          <circle cx="80" cy="20" r="60" />
        </svg>
      </div>
      <div className="relative">
        <div className="mb-3 flex items-center gap-2">
          {icon}
          <span className="text-3xl sm:text-4xl">{emoji}</span>
        </div>
        <h3 className="font-bold text-foreground group-hover:text-primary mb-1 text-base sm:text-xl">
          {label}
        </h3>
        <p className="text-sm sm:text-base text-muted-foreground">
          {countText}
        </p>
      </div>
    </Link>
  );

  if (categories.length > 0) {
    return (
      <>
        {/* Mobile: horizontal scroll */}
        <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-hide snap-x snap-mandatory sm:hidden">
          {categories.slice(0, 8).map((category) => {
            const categoryKey = category.category.toLowerCase();
            const mapped = categoryMap[categoryKey] || {
              emoji: "✨",
              label: category.category.charAt(0).toUpperCase() + category.category.slice(1),
              serviceId: categoryKey,
            };
            const icon = categoryIcons[categoryKey] || categoryIcons["wellness"];
            return (
              <div key={category.category} className="snap-start">
                {renderCard(
                  category.category,
                  `/salons?services=${mapped.serviceId}`,
                  icon,
                  mapped.emoji,
                  mapped.label,
                  `${category.count.toLocaleString()}+ places`
                )}
              </div>
            );
          })}
        </div>
        {/* Desktop: grid */}
        <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.slice(0, 6).map((category) => {
            const categoryKey = category.category.toLowerCase();
            const mapped = categoryMap[categoryKey] || {
              emoji: "✨",
              label: category.category.charAt(0).toUpperCase() + category.category.slice(1),
              serviceId: categoryKey,
            };
            const icon = categoryIcons[categoryKey] || categoryIcons["wellness"];
            return renderCard(
              category.category,
              `/salons?services=${mapped.serviceId}`,
              icon,
              mapped.emoji,
              mapped.label,
              `${category.count.toLocaleString()}+ places`
            );
          })}
        </div>
      </>
    );
  }

  // Fallback to static categories
  return (
    <>
      <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-hide snap-x snap-mandatory sm:hidden">
        {fallbackCategories.map((category) => {
          const icon = categoryIcons[category.id] || categoryIcons["wellness"];
          return (
            <div key={category.id} className="snap-start">
              {renderCard(
                category.id,
                `/salons?services=${category.id}`,
                icon,
                category.emoji,
                category.label,
                category.count
              )}
            </div>
          );
        })}
      </div>
      <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {fallbackCategories.map((category) => {
          const icon = categoryIcons[category.id] || categoryIcons["wellness"];
          return renderCard(
            category.id,
            `/salons?services=${category.id}`,
            icon,
            category.emoji,
            category.label,
            category.count
          );
        })}
      </div>
    </>
  );
}
