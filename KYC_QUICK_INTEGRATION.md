# Quick Integration Guide - Add KYC Review to Admin Dashboard

## 🚀 5-MINUTE INTEGRATION

Follow these exact steps to add KYC Review to your admin dashboard:

---

## STEP 1: Add the Import

**File**: `app/admin/page.tsx`

**Location**: Top of file with other imports (around line 30-40)

```typescript
// Add this import with the other dynamic imports
const VendorKYCReview = dynamic(
  () => import("./components/VendorKYCReview").then((mod) => mod.VendorKYCReview),
  { loading: () => <SectionLoader />, ssr: false },
);
```

---

## STEP 2: Add the Tab Content

**File**: `app/admin/page.tsx`

**Location**: In the main content area where other tabs render (search for `{activeTab === "vendor-approval"`)

```typescript
{activeTab === "kyc-review" && <VendorKYCReview />}
```

Add this line right after the vendor-approval tab content.

---

## STEP 3: Add the Sidebar Button

**File**: `app/admin/page.tsx` or `app/admin/components/AdminSidebar.tsx`

**Location**: In the sidebar navigation items

```typescript
<Button
  variant={activeTab === "kyc-review" ? "secondary" : "ghost"}
  className="w-full justify-start"
  onClick={() => setActiveTab("kyc-review")}
>
  <FileText className="mr-2 h-4 w-4" />
  KYC Review
  {/* Optional: Add badge for pending count */}
</Button>
```

**Don't forget to import FileText**:
```typescript
import { FileText } from "lucide-react";
```

---

## STEP 4: Update Vendor Approval Logic

**File**: `app/api/admin/vendor-approval/route.ts`

**Location**: In the `vendorApprovalHandler` function, before approving vendor

Find this code (around line 80-100):
```typescript
if (action === "approve") {
  updateData.approvedAt = new Date();
}
```

Add this check BEFORE that:
```typescript
if (action === "approve") {
  // Check KYC status before approval
  if (vendor.kycStatus !== "approved") {
    return NextResponse.json(
      {
        error: "KYC verification required",
        message:
          "This vendor must complete KYC verification before approval. " +
          "Please review their documents in the KYC Review section first.",
      },
      { status: 400 },
    );
  }
  
  updateData.approvedAt = new Date();
}
```

---

## STEP 5: Show KYC Status in Vendor List (Optional but Recommended)

**File**: `app/admin/components/VendorApproval.tsx`

**Location**: In the vendor table, add a new column

Add this table header:
```typescript
<TableHead>KYC Status</TableHead>
```

Add this table cell in the map function:
```typescript
<TableCell>
  {vendor.kycStatus === "approved" ? (
    <Badge className="bg-green-500/10 text-green-700 dark:text-green-400">
      <CheckCircle className="h-3 w-3 mr-1" />
      Complete
    </Badge>
  ) : vendor.kycStatus === "pending" ? (
    <Badge className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
      <Clock className="h-3 w-3 mr-1" />
      Pending
    </Badge>
  ) : vendor.kycStatus === "rejected" ? (
    <Badge className="bg-red-500/10 text-red-700 dark:text-red-400">
      <XCircle className="h-3 w-3 mr-1" />
      Rejected
    </Badge>
  ) : (
    <Badge variant="outline">
      <AlertCircle className="h-3 w-3 mr-1" />
      Not Started
    </Badge>
  )}
</TableCell>
```

Don't forget imports:
```typescript
import { CheckCircle, Clock, XCircle, AlertCircle } from "lucide-react";
```

---

## THAT'S IT! ✅

Your KYC Review system is now integrated. Test it by:

1. **Navigate** to admin dashboard
2. **Click** "KYC Review" in sidebar
3. **See** pending verifications (if any)
4. **Click** "Review" on a vendor
5. **Approve/Reject** documents
6. **Try** to approve vendor without KYC (should fail)
7. **Complete** KYC and approve vendor (should work)

---

## 🐛 Troubleshooting

### "KYC Review tab doesn't show"
- Check that import is correct
- Check that tab content is added
- Clear browser cache and refresh

### "No pending verifications appear"
- Create a test vendor and complete onboarding with KYC
- Check browser console for API errors
- Verify admin permissions

### "Document preview doesn't work"
- Check that file URLs are valid
- Verify Cloudinary is configured
- Check CORS settings

### "Vendor approval still works without KYC"
- Check that the KYC check was added to vendor-approval route
- Restart your development server
- Check logs for errors

---

## 📋 Quick Test Checklist

- [ ] KYC Review tab appears in admin sidebar
- [ ] Tab shows pending verifications list
- [ ] Can click Review on a verification
- [ ] Can see uploaded documents
- [ ] Can approve a document
- [ ] Can reject a document (with reason required)
- [ ] Status updates after approval/rejection
- [ ] Vendor approval blocks without KYC
- [ ] Vendor approval works with KYC complete

---

## 🎉 You're Done!

The core KYC system is now live. Vendors will be prompted to upload documents during onboarding, and you can review them from the admin dashboard.

**Optional Next Steps**:
- Add vendor KYC status dashboard
- Set up email notifications
- Add access control middleware
- Implement audit logging

See `KYC_DEPLOYMENT_GUIDE.md` for full details on optional enhancements.

---

**Need Help?** Check the implementation files:
- `components/vendor/KYCVerificationStep.tsx` - Vendor upload UI
- `app/admin/components/VendorKYCReview.tsx` - Admin review UI
- `app/api/admin/kyc/review/route.ts` - Review API
- `models/Vendor.ts` - Updated vendor model
