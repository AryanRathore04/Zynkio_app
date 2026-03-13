export default function SalonsLoading() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header Skeleton */}
      <div className="h-16 bg-accent border-b animate-pulse" />

      {/* Search/Filter Skeleton */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-4 mb-6">
          <div className="h-12 flex-1 bg-accent rounded-lg animate-pulse" />
          <div className="h-12 w-32 bg-accent rounded-lg animate-pulse" />
        </div>

        {/* Salon Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-3">
              <div className="h-48 bg-accent rounded-lg animate-pulse" />
              <div className="h-4 bg-accent rounded animate-pulse w-3/4" />
              <div className="h-4 bg-accent rounded animate-pulse w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
