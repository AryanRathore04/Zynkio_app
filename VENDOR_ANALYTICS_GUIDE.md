# Vendor Analytics System

A comprehensive, production-ready analytics system for vendor dashboards with full dark mode support and optimized performance.

## 🎯 Features

### Overview Metrics

- **Total Bookings**: All bookings within the selected date range
- **Completed Bookings**: Successfully completed bookings
- **Total Revenue**: Revenue from completed/confirmed bookings
- **Pending Revenue**: Revenue from pending/confirmed bookings
- **Average Rating**: Average rating from customer reviews
- **Total Reviews**: Number of reviews received

### Analytics Charts

1. **Booking Trends**: Daily booking counts with visual bar charts
2. **Revenue Trends**: Daily revenue tracking with line charts
3. **Service Performance**: Top performing services by bookings and revenue
4. **Customer Insights**: New vs returning customer analysis
5. **Peak Hours**: Most popular booking times

### Date Range Filtering

- Today
- Last 7 days
- Last 30 days (default)
- Custom date range

## 🏗️ Architecture

### Backend Components

#### API Endpoint

- **Path**: `/api/vendor/analytics`
- **Method**: GET
- **Auth**: Required (vendor role)
- **Query Parameters**:
  - `range`: "today" | "7days" | "30days" | "custom"
  - `startDate`: ISO date string (for custom range)
  - `endDate`: ISO date string (for custom range)

#### Analytics Service

- **File**: `lib/vendor-analytics-service.ts`
- **Functions**:
  - `getVendorAnalytics()`: Main aggregation function
  - `getAnalyticsOverview()`: Overview metrics
  - `getBookingTrends()`: Time-series booking data
  - `getRevenueTrends()`: Time-series revenue data
  - `getServicePerformance()`: Service-level metrics
  - `getCustomerInsights()`: Customer behavior analysis

### Frontend Components

#### Main Component

- **File**: `app/vendor-dashboard/components/VendorAnalyticsSection.tsx`
- **Features**:
  - Date range selector
  - Loading skeletons
  - Error handling
  - Dark mode support
  - Responsive layout

#### Sub-components

- `MetricCard`: Displays key metrics with icons
- `SimpleBarChart`: Bar chart visualization
- `SimpleLineChart`: Line chart visualization
- `ServicePerformanceTable`: Service metrics table
- `AnalyticsLoader`: Loading state skeleton
- `EmptyState`: No data placeholder

## 🎨 Dark Mode Implementation

All components automatically adapt to light/dark theme:

```tsx
// Text colors
className = "text-gray-900 dark:text-gray-100";

// Background colors
className = "bg-white dark:bg-gray-800";

// Border colors
className = "border-gray-200 dark:border-gray-700";

// Chart colors
className = "bg-blue-600 dark:bg-blue-500";
```

## 🚀 Performance Optimizations

### Database Indexes

Run this command to create optimized indexes:

```bash
node scripts/add-analytics-indexes.js
```

Indexes created:

- `bookings.vendorId_createdAt`
- `bookings.vendorId_status_createdAt`
- `bookings.vendorId_serviceId`
- `bookings.vendorId_customerId`
- `bookings.vendorId_datetime`
- `reviews.vendorId_status_createdAt`
- `reviews.vendorId_rating`

### Query Optimization

- All analytics queries run in parallel using `Promise.all()`
- Server-side aggregation using MongoDB pipelines
- Efficient grouping and projection
- No N+1 queries

### Frontend Optimization

- Lazy loading with dynamic imports
- Loading skeletons for better UX
- Debounced date range changes
- Memoized chart calculations

## 📊 Data Flow

```
User selects date range
        ↓
Frontend makes API request
        ↓
API validates auth & permissions
        ↓
Analytics service aggregates data
        ↓
MongoDB performs aggregation queries
        ↓
Service formats response
        ↓
Frontend displays charts & metrics
```

## 🔒 Security

### Vendor Scoping

- All queries automatically scoped to authenticated vendor
- No way to access other vendors' data
- VendorId taken from auth context, not query params

### Auth Middleware

- `requireAuth()` middleware enforces authentication
- Vendor role verification
- Secure session handling

## 🎯 Usage Examples

### Accessing Analytics

1. Navigate to vendor dashboard
2. Click "Analytics" in sidebar
3. Select date range
4. View metrics and charts

### Date Range Selection

```typescript
// Today
<Select value="today">

// Last 7 days
<Select value="7days">

// Custom range
<Select value="custom">
<input type="date" value={startDate} />
<input type="date" value={endDate} />
```

### API Call Example

```typescript
const response = await fetch("/api/vendor/analytics?range=7days", {
  credentials: "include",
});
const { data } = await response.json();
```

## 📦 Response Structure

```typescript
{
  success: true,
  data: {
    overview: {
      totalBookings: 42,
      completedBookings: 32,
      cancelledBookings: 3,
      totalRevenue: 84000,
      pendingRevenue: 12000,
      averageRating: 4.7,
      totalReviews: 28
    },
    bookingTrends: [
      { date: "2026-01-01", count: 5, revenue: 10000 }
    ],
    revenueTrends: [
      { date: "2026-01-01", revenue: 10000, bookings: 5 }
    ],
    servicePerformance: [
      {
        serviceId: "...",
        serviceName: "Haircut",
        bookings: 15,
        revenue: 3000
      }
    ],
    customerInsights: {
      newCustomers: 12,
      returningCustomers: 18,
      peakHours: [
        { hour: 14, bookings: 8 }
      ]
    }
  },
  dateRange: {
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2026-01-07T23:59:59.999Z"
  }
}
```

## 🧪 Testing

### Manual Testing Checklist

- [ ] Analytics loads without errors
- [ ] Date range filters work correctly
- [ ] Charts display properly
- [ ] Dark mode renders correctly
- [ ] Loading states show properly
- [ ] Empty states display when no data
- [ ] Mobile responsive layout works
- [ ] No data leaks between vendors

### Performance Testing

```bash
# Test analytics API performance
curl -w "@curl-format.txt" \
  -H "Cookie: session=..." \
  http://localhost:3000/api/vendor/analytics?range=30days
```

## 🐛 Troubleshooting

### No Data Showing

1. Check date range includes actual bookings
2. Verify vendor has completed bookings
3. Check browser console for errors
4. Verify API returns 200 status

### Slow Performance

1. Run index creation script
2. Check MongoDB query performance
3. Reduce date range
4. Check server logs for errors

### Dark Mode Issues

1. Verify Tailwind dark mode is enabled
2. Check DashboardThemeProvider is wrapping component
3. Inspect element classes in browser

## 🔄 Future Enhancements

Potential additions:

- Export analytics to PDF/CSV
- Email analytics reports
- Comparison with previous periods
- Predictive analytics
- Customer retention metrics
- Revenue forecasting
- Advanced filtering (by service, staff, etc.)
- Real-time analytics updates

## 📝 Code Style

All code follows:

- TypeScript strict mode
- ESLint rules
- Prettier formatting
- Tailwind CSS conventions
- React best practices
- Next.js App Router patterns

## 🤝 Contributing

When modifying analytics:

1. Update TypeScript types
2. Test in both light and dark mode
3. Verify mobile responsiveness
4. Check performance impact
5. Update this documentation

## 📄 License

Part of the CityScroll platform.
