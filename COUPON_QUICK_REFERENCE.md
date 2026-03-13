# Coupon System - Quick Reference

## API Endpoints

### Vendor APIs (Requires Vendor Auth)

```
GET    /api/vendor/coupons              # List vendor's coupons
POST   /api/vendor/coupons              # Create new coupon
GET    /api/vendor/coupons/:id          # Get single coupon
PUT    /api/vendor/coupons/:id          # Update coupon
DELETE /api/vendor/coupons/:id          # Delete coupon
```

### Public APIs (No Auth)

```
GET    /api/coupons/vendor/:vendorId   # Get active coupons for salon page
```

### Admin APIs (Requires Admin Auth)

```
GET    /api/admin/coupons               # List all coupons
POST   /api/admin/coupons               # Create admin coupon
GET    /api/admin/coupons/:id           # Get single coupon
PUT    /api/admin/coupons/:id           # Update coupon
DELETE /api/admin/coupons/:id           # Delete coupon
```

---

## Coupon Fields

| Field                | Type    | Required | Vendor Can Set   | Admin Can Set | Default     |
| -------------------- | ------- | -------- | ---------------- | ------------- | ----------- |
| `code`               | String  | ✅       | ✅               | ✅            | -           |
| `title`              | String  | ✅       | ✅               | ✅            | -           |
| `description`        | String  | ❌       | ✅               | ✅            | -           |
| `category`           | Enum    | ❌       | ✅               | ✅            | `"General"` |
| `type`               | Enum    | ✅       | ✅ (limited)     | ✅            | -           |
| `value`              | Number  | ✅       | ✅               | ✅            | -           |
| `minimumAmount`      | Number  | ❌       | ✅               | ✅            | -           |
| `maximumDiscount`    | Number  | ❌       | ✅               | ✅            | -           |
| `vendorId`           | String  | Auto-set | Auto (vendor ID) | ✅            | -           |
| `maxUses`            | Number  | ❌       | ✅               | ✅            | -           |
| `maxUsesPerCustomer` | Number  | ❌       | ✅               | ✅            | `1`         |
| `startDate`          | Date    | ✅       | ✅               | ✅            | -           |
| `endDate`            | Date    | ✅       | ✅               | ✅            | -           |
| `isActive`           | Boolean | ❌       | ✅               | ✅            | `true`      |

---

## Category Options

```typescript
"Hair" | "Makeup" | "Facial" | "Spa" | "Nails" | "General";
```

---

## Discount Types

| Type           | Description | Vendor | Admin |
| -------------- | ----------- | ------ | ----- |
| `percentage`   | X% off      | ✅     | ✅    |
| `fixed_amount` | ₹X off      | ✅     | ✅    |
| `free_service` | 100% off    | ❌     | ✅    |

---

## Validation Rules

### Code

- 3-20 characters
- Uppercase letters and numbers only
- Must be unique across ALL coupons
- Regex: `^[A-Z0-9]+$`

### Percentage Value

- 0-100 for percentage type
- No limit for fixed_amount type

### Dates

- `endDate` must be after `startDate`
- Format: ISO 8601 datetime

### Ownership

- Vendors can only manage coupons with `vendorId = their ID`
- Admins can manage all coupons
- Cannot change `vendorId` or `createdBy` after creation

---

## Usage Restrictions

| Action                | Condition            | Reason                      |
| --------------------- | -------------------- | --------------------------- |
| Edit coupon           | ❌ Expired           | Historical data integrity   |
| Delete coupon         | ❌ `currentUses > 0` | Customer records protection |
| Create global coupon  | ❌ Vendor            | Admin privilege only        |
| Create `free_service` | ❌ Vendor            | Admin privilege only        |

---

## Frontend Components

### Vendor Dashboard

```tsx
import { CouponsSection } from "@/app/vendor-dashboard/components/CouponsSection";

<CouponsSection />;
```

### Salon Page

```tsx
import { CouponDisplay } from "@/components/coupons/CouponDisplay";

<CouponDisplay vendorId={vendorId} vendorName={vendorName} />;
```

---

## Database Indexes

Ensure these indexes exist for optimal performance:

```javascript
db.coupons.createIndex({ code: 1 }, { unique: true });
db.coupons.createIndex({ vendorId: 1, isActive: 1 });
db.coupons.createIndex({ startDate: 1, endDate: 1 });
db.coupons.createIndex({ type: 1, isActive: 1 });
db.coupons.createIndex({ createdBy: 1 });
db.coupons.createIndex({ "usedBy.customerId": 1 });
```

---

## Common Queries

### Get all active vendor coupons

```javascript
db.coupons.find({
  vendorId: "vendor_id_here",
  isActive: true,
  startDate: { $lte: new Date() },
  endDate: { $gte: new Date() },
});
```

### Get global coupons

```javascript
db.coupons.find({
  $or: [{ vendorId: null }, { vendorId: { $exists: false } }],
  isActive: true,
});
```

### Get coupons by category

```javascript
db.coupons.find({
  category: "Hair",
  isActive: true,
  endDate: { $gte: new Date() },
});
```

### Check coupon usage

```javascript
db.coupons.findOne(
  { code: "SAVE20" },
  {
    currentUses: 1,
    maxUses: 1,
    usedBy: 1,
  },
);
```

---

## Error Codes

| Status | Error                                        | Meaning                        |
| ------ | -------------------------------------------- | ------------------------------ |
| 400    | "End date must be after start date"          | Invalid date range             |
| 400    | "Percentage value cannot exceed 100"         | Invalid percentage             |
| 400    | "Cannot delete coupon that has been used"    | Deletion blocked               |
| 403    | "Unauthorized - Vendor access required"      | Not a vendor                   |
| 403    | "Vendors cannot create global coupons"       | vendorId required              |
| 403    | "Vendors cannot create free service coupons" | Admin only type                |
| 404    | "Coupon not found"                           | Invalid coupon ID or no access |
| 409    | "Coupon code already exists"                 | Code must be unique            |

---

## Testing Commands

### Create Test Coupon (Vendor)

```bash
curl -X POST http://localhost:3000/api/vendor/coupons \
  -H "Authorization: Bearer YOUR_VENDOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code": "TEST20",
    "title": "Test Coupon",
    "category": "Hair",
    "type": "percentage",
    "value": 20,
    "startDate": "2026-01-01T00:00:00Z",
    "endDate": "2026-12-31T23:59:59Z",
    "isActive": true
  }'
```

### Get Salon Coupons (Public)

```bash
curl http://localhost:3000/api/coupons/vendor/VENDOR_ID_HERE
```

### List Vendor Coupons

```bash
curl http://localhost:3000/api/vendor/coupons \
  -H "Authorization: Bearer YOUR_VENDOR_TOKEN"
```

---

## Migration Checklist

- [ ] Deploy coupon model changes
- [ ] Run migration script for existing coupons
- [ ] Deploy vendor coupon APIs
- [ ] Deploy CouponsSection component
- [ ] Deploy CouponDisplay component
- [ ] Update salon page
- [ ] Test vendor coupon creation
- [ ] Test salon page coupon display
- [ ] Test coupon application in booking
- [ ] Verify admin coupon management still works
- [ ] Update user documentation

---

## Performance Tips

1. **Cache Salon Coupons**

   ```typescript
   // Cache for 5 minutes
   const coupons = await cache.get(
     `coupons:vendor:${vendorId}`,
     async () => {
       return fetchCouponsFromDB(vendorId);
     },
     300,
   );
   ```

2. **Index Optimization**

   - Ensure compound indexes on frequently queried fields
   - Monitor slow queries

3. **Lazy Loading**

   - CouponsSection is dynamically imported
   - Only loads when vendor navigates to Coupons tab

4. **Selective Fields**
   - Public API only returns necessary fields
   - Reduces payload size

---

## Monitoring

Track these metrics:

- Total coupons created (by vendor/admin)
- Active coupons count
- Coupon redemption rate
- Average discount per booking
- Most used coupons
- Revenue impact of coupons

---

## Security Checklist

- [x] Vendor auth verification on all vendor endpoints
- [x] Owner validation (vendor can only access their coupons)
- [x] Cannot modify vendorId or createdBy
- [x] Cannot create global coupons as vendor
- [x] Cannot create free_service type as vendor
- [x] Input validation with Zod schemas
- [x] SQL injection prevention (using Mongoose)
- [x] Rate limiting (via existing middleware)
- [x] XSS prevention (sanitization in place)

---

## Support Resources

- **Full Documentation**: `COUPON_SYSTEM_EXTENSION.md`
- **User Guide**: `COUPON_USAGE_GUIDE.md`
- **Quick Reference**: This file
- **Migration Script**: `scripts/migrate-coupon-categories.ts`

---

## Key Files

```
models/
  └─ Coupon.ts                        # Coupon schema

app/api/
  ├─ vendor/coupons/
  │  ├─ route.ts                      # Vendor CRUD
  │  └─ [id]/route.ts                 # Single coupon ops
  ├─ coupons/vendor/[vendorId]/
  │  └─ route.ts                      # Public coupon fetch
  └─ admin/coupons/
     ├─ route.ts                      # Admin CRUD
     └─ [id]/route.ts                 # Admin single coupon

app/vendor-dashboard/
  ├─ components/
  │  ├─ CouponsSection.tsx            # Vendor coupon UI
  │  └─ VendorSidebar.tsx             # Updated with Coupons nav
  └─ page.tsx                         # Updated with Coupons route

app/salon/[id]/
  └─ page.tsx                         # Updated with CouponDisplay

components/coupons/
  └─ CouponDisplay.tsx                # Salon page coupon UI

lib/
  └─ coupon-service.ts                # Validation logic

scripts/
  └─ migrate-coupon-categories.ts     # Migration script
```

---

## Version Info

- **Version**: 1.0.0
- **Date**: January 2026
- **Status**: Production Ready
- **Breaking Changes**: None
- **Backward Compatible**: Yes

---

For detailed implementation information, see `COUPON_SYSTEM_EXTENSION.md`
