export default function SalonDetailLoading() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="h-16 bg-accent border-b animate-pulse" />

      {/* Breadcrumb */}
      <div className="border-b border-border">
        <div className="container mx-auto px-4 py-2 max-w-7xl">
          <div className="flex items-center gap-2">
            <div className="h-4 w-10 bg-accent rounded animate-pulse" />
            <div className="h-4 w-3 bg-accent rounded animate-pulse" />
            <div className="h-4 w-14 bg-accent rounded animate-pulse" />
            <div className="h-4 w-3 bg-accent rounded animate-pulse" />
            <div className="h-4 w-24 bg-accent rounded animate-pulse" />
          </div>
        </div>
      </div>

      {/* Title Section */}
      <div className="border-b border-border">
        <div className="container mx-auto px-4 py-4 md:py-6 max-w-7xl">
          <div className="h-8 md:h-10 bg-accent rounded animate-pulse w-2/3 mb-3" />
          <div className="flex items-center gap-4">
            <div className="h-5 w-20 bg-accent rounded animate-pulse" />
            <div className="h-5 w-32 bg-accent rounded animate-pulse" />
          </div>
        </div>
      </div>

      {/* Gallery Grid */}
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="grid grid-cols-2 grid-rows-4 md:grid-cols-4 md:grid-rows-2 gap-2 h-[450px] md:h-[400px]">
          <div className="col-span-2 row-span-2 bg-accent rounded-tl-2xl rounded-tr-2xl md:rounded-tr-none md:rounded-l-2xl animate-pulse" />
          <div className="bg-accent animate-pulse" />
          <div className="bg-accent md:rounded-tr-2xl animate-pulse" />
          <div className="bg-accent rounded-bl-2xl md:rounded-bl-none animate-pulse" />
          <div className="bg-accent rounded-br-2xl animate-pulse" />
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-4 md:py-6 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Tabs + Services */}
          <div className="lg:col-span-2">
            {/* Tab bar */}
            <div className="flex gap-8 border-b border-border mb-6 pb-4">
              {[80, 60, 90, 70].map((w, i) => (
                <div key={i} className="h-5 bg-accent rounded animate-pulse" style={{ width: w }} />
              ))}
            </div>
            {/* Service cards */}
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-lg p-4 border border-border mb-3 flex justify-between animate-pulse" style={{ backgroundColor: "#F2EAE0" }}>
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-40 bg-accent rounded" />
                  <div className="h-4 w-64 bg-accent rounded" />
                  <div className="h-4 w-20 bg-accent rounded" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="h-6 w-16 bg-accent rounded" />
                  <div className="h-8 w-16 bg-accent rounded" />
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            <div className="h-5 w-32 bg-accent rounded animate-pulse" />
            <div className="h-[200px] bg-accent rounded-lg animate-pulse" />
            <div className="rounded-lg p-4 space-y-3 animate-pulse" style={{ backgroundColor: "#F2EAE0" }}>
              <div className="h-5 w-28 bg-accent rounded" />
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="flex justify-between">
                  <div className="h-4 w-20 bg-accent rounded" />
                  <div className="h-4 w-28 bg-accent rounded" />
                </div>
              ))}
              <div className="h-11 bg-primary/30 rounded mt-4" />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
