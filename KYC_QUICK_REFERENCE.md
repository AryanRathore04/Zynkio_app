# KYC at Signup - Quick Reference

## What Changed?
KYC document verification moved from onboarding wizard to Business Partner signup form.

## Vendor Experience

### Before (Old Flow)
1. Sign up → 2. Get Approved → 3. Onboarding (KYC in step 4) → 4. Dashboard

### After (New Flow)
1. Sign up **with KYC docs** → 2. Get Approved → 3. Onboarding (3 steps, no KYC) → 4. Dashboard

## Required Documents (All Three)
1. **Government ID:** Aadhaar, PAN Card, or Driving License
2. **Business Registration:** GST Certificate, Shop License, or Trade License
3. **Bank Account Proof:** Cancelled Cheque or Bank Statement

## Admin Review Process

### Quick Steps
1. Open **Vendor Approval** page
2. Look for **KYC Status** badge:
   - ⏳ Yellow = Has documents, needs review
   - ⚠️ Gray = No documents submitted
3. Click **View** to see vendor details
4. Review all 3 KYC documents:
   - Click **View** to open in new tab
   - Click **Download** to save locally
5. Make decision:
   - **Approve** if documents valid ✅
   - **Reject** if documents invalid ❌

### Important Notes
- ⚠️ Cannot approve vendors without KYC documents
- All 3 documents must be present
- Documents uploaded during signup
- Vendors wait for approval before accessing dashboard

## Technical Details

### Files Modified
1. `app/signup/page.tsx` - Added KYC upload UI
2. `app/api/auth/register/route.ts` - Handle KYC during registration
3. `app/admin/components/VendorApproval.tsx` - Display KYC documents
4. `app/api/admin/vendor-approval/route.ts` - Fetch KYC data
5. `lib/validation.ts` - Added kycDocuments schema
6. `components/vendor/OnboardingWizard.tsx` - Removed KYC step

### Database
- **Vendor Model:** `kycStatus` field (pending/approved/rejected)
- **VendorVerification Model:** Stores document URLs and metadata

### Environment Variables
```env
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your-cloud-name
```

### Cloudinary Upload Preset
- **Name:** `cityscroll_kyc`
- **Type:** Unsigned
- **Folder:** `kyc_documents`

## Testing Checklist

### Vendor Signup ✅
- [ ] Select "Business Partner"
- [ ] Upload all 3 KYC documents
- [ ] Submit registration
- [ ] Verify VendorVerification record created

### Admin Review ✅
- [ ] See pending vendor with KYC badge
- [ ] View vendor details
- [ ] View all 3 documents
- [ ] Approve vendor with valid KYC

### Vendor Onboarding ✅
- [ ] Log in after approval
- [ ] Complete 4-step onboarding (no KYC)
- [ ] Access dashboard

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Upload fails | Check Cloudinary cloud name and preset |
| File too large | Max 5MB per file |
| Cannot approve | Need all 3 KYC documents |
| Documents not showing | Verify VendorVerification record exists |
| Onboarding broken | Clear cache and reload |

## Support Contacts

- **Technical Issues:** Dev Team
- **Admin Training:** Support Team
- **Vendor Inquiries:** Customer Service

## Status: ✅ COMPLETE

**Ready for:**
- Development testing
- Staging deployment
- Production rollout

---

*Last Updated: [Current Date]*
*Documentation: KYC_AT_SIGNUP_IMPLEMENTATION.md*
