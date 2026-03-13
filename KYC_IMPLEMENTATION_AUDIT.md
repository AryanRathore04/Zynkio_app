# KYC Verification System - Implementation Audit & Plan

## AUDIT FINDINGS (Step 0)

### ✅ EXISTING INFRASTRUCTURE

#### 1. **VendorVerification Model** (ALREADY EXISTS)
**Location**: `models/VendorVerification.ts`

**Features**:
- ✅ Comprehensive document management system
- ✅ Multiple document types supported (8 types)
- ✅ Document verification status tracking
- ✅ Review history and admin feedback
- ✅ Verification score calculation
- ✅ Expiry date management
- ✅ Business compliance tracking
- ✅ Performance metrics integration

**Document Types Supported**:
- `business_license`
- `tax_certificate`
- `insurance_policy`
- `identity_proof`
- `address_proof`
- `professional_certification`
- `health_permit`
- `other`

**Status Flow**:
- `pending` → `under_review` → `approved` / `rejected`
- Additional states: `expired`, `suspended`

**Key Features**:
- Document re-upload support (replaces existing doc of same type)
- Automatic verification score calculation
- Business type-specific requirements
- Review history audit trail
- Virtual fields for completion percentage

#### 2. **Vendor Onboarding Flow** (EXISTING)
**Location**: `components/vendor/OnboardingWizard.tsx`

**Current Steps**:
1. Welcome screen
2. Business Profile (name, type, address, description)
3. Add Services (service catalog)
4. Upload Images (business gallery, max 6 images)
5. Completion screen

**Status**: Working, but **NO KYC STEP**

#### 3. **Vendor Approval System** (EXISTING)
**Location**: `app/admin/components/VendorApproval.tsx`

**Current Flow**:
- Admin sees pending vendors
- Can view vendor details
- Can approve/reject directly
- **NO DOCUMENT REVIEW INTERFACE**

**API**: `/api/admin/vendor-approval`

#### 4. **Document Upload Infrastructure** (EXISTS)
**APIs**:
- `/api/vendor/verification/documents` (POST/GET) - ✅ Working
- `/api/vendor/images` - For business images
- Cloudinary integration available

**Status**: Backend ready, needs frontend integration

#### 5. **Vendor Status Management** (EXISTS)
**Location**: `models/Vendor.ts`

**Current States**:
- `pending_approval` → Waiting for admin approval
- `approved` → Active vendor
- `rejected` → Application rejected
- `suspended` → Temporarily banned

**Issue**: Status doesn't check KYC completion

---

## GAPS IDENTIFIED

### ❌ **Missing Components**

1. **KYC Step in Onboarding Wizard**
   - No document upload step
   - No link to VendorVerification system
   - Onboarding can complete without KYC

2. **Admin KYC Review UI**
   - No document preview
   - No approve/reject per document
   - No rejection reason input
   - No re-upload tracking

3. **Vendor Status & KYC Integration**
   - Vendor `status` not tied to KYC status
   - Can be approved without KYC verification
   - No automatic status updates

4. **Vendor Feedback System**
   - No notification when documents rejected
   - No UI to see rejection reasons
   - No way to track KYC progress

5. **Access Control Enforcement**
   - Vendors with incomplete KYC can access dashboard
   - No booking restrictions based on KYC status
   - No middleware checking KYC completion

---

## IMPLEMENTATION PLAN

### PHASE 1: EXTEND VENDOR MODEL & STATUS SYSTEM

#### 1.1 Add KYC Reference to Vendor Model
```typescript
// Add to models/Vendor.ts
interface IVendor {
  // ... existing fields
  kycVerificationId?: mongoose.Types.ObjectId; // Link to VendorVerification
  kycStatus?: 'not_started' | 'pending' | 'under_review' | 'approved' | 'rejected';
  kycCompletedAt?: Date;
}
```

#### 1.2 Update Vendor Status Logic
- Vendor cannot be `approved` unless `kycStatus === 'approved'`
- Add new intermediate state: `kyc_pending`
- Status flow: `pending_approval` → `kyc_pending` → `approved`

---

### PHASE 2: ADD KYC STEP TO ONBOARDING

#### 2.1 New Onboarding Step: "Document Verification"
**Position**: Between "Upload Images" and "All Set"

**UI Components**:
- Document upload cards for each required doc type
- Upload progress indicators
- Document status badges (uploaded, pending review, approved, rejected)
- Re-upload button for rejected docs

**Required Documents** (based on business type):
```typescript
Default: 
- Government ID (Aadhaar/PAN/Passport) → identity_proof
- Business Proof (GST/License) → business_license
- Bank Proof (Cancelled cheque) → address_proof

For Spa/Salon:
- + Health Permit → health_permit
- + Professional Certification → professional_certification
```

#### 2.2 Create KYC Component
**Location**: `components/vendor/KYCVerificationStep.tsx`

**Features**:
- File upload (JPG, PNG, PDF)
- File size validation (max 5MB per file)
- Preview uploaded documents
- Show upload status
- Block onboarding completion if docs not uploaded

---

### PHASE 3: ADMIN KYC REVIEW DASHBOARD

#### 3.1 Create KYC Review Component
**Location**: `app/admin/components/VendorKYCReview.tsx`

**Features**:
- List vendors with pending KYC
- Show all uploaded documents
- Document preview (inline or modal)
- Approve/Reject buttons per document
- Rejection reason input (mandatory)
- Bulk approve all documents
- Send notification on decision

#### 3.2 Update Vendor Approval Flow
**Integration**: Merge into existing `VendorApproval.tsx`

**New Tab**: "KYC Verification"
- Shows vendors with `kycStatus: 'pending'` or `'under_review'`
- Document review interface
- Approval button enabled ONLY when all required docs approved

---

### PHASE 4: VENDOR FEEDBACK & RE-UPLOAD

#### 4.1 Vendor KYC Dashboard Section
**Location**: `app/vendor-dashboard/components/KYCStatusCard.tsx`

**Features**:
- KYC completion progress bar
- List of required documents
- Status per document (pending, approved, rejected)
- Rejection reason display
- Re-upload button
- Overall KYC status badge

#### 4.2 Notifications
**Events**:
- Document approved → Success notification
- Document rejected → Email + in-app notification with reason
- All documents approved → Email: "Your account is being reviewed"
- Vendor approved → Email: "You're live!"

---

### PHASE 5: ACCESS CONTROL & ENFORCEMENT

#### 5.1 Middleware Enhancement
**Location**: `lib/middleware.ts`

**Add**: `requireKYCApproval` middleware
```typescript
export const requireKYCApproval = async (req, res, next) => {
  if (user.userType === 'vendor' && user.kycStatus !== 'approved') {
    return res.status(403).json({ error: 'KYC verification required' });
  }
  next();
};
```

#### 5.2 API Protection
**Protected Routes**:
- `/api/vendor/services` (POST) - Cannot add services without KYC
- `/api/bookings` (vendor view) - Cannot receive bookings
- `/api/vendor/availability` - Cannot set availability

#### 5.3 Frontend Guards
**Vendor Dashboard**:
- Show KYC pending banner
- Disable "Go Live" toggle
- Disable service creation
- Show "Complete KYC to activate" message

---

### PHASE 6: AUDIT LOGGING

#### 6.1 Admin Action Log
**Create**: `models/AdminAuditLog.ts`

**Fields**:
```typescript
{
  adminId: ObjectId,
  action: 'approve_document' | 'reject_document' | 'approve_vendor',
  targetType: 'vendor' | 'document',
  targetId: ObjectId,
  reason?: string,
  metadata: object,
  timestamp: Date
}
```

#### 6.2 Log Events
- Document approval/rejection
- Vendor KYC completion
- Status changes
- Document re-uploads

---

## DETAILED IMPLEMENTATION STEPS

### STEP 1: Extend Vendor Model (30 mins)
- [ ] Add `kycVerificationId`, `kycStatus`, `kycCompletedAt` fields
- [ ] Add validation logic
- [ ] Update indexes
- [ ] Test with sample data

### STEP 2: Create KYC Onboarding Step (2 hours)
- [ ] Create `KYCVerificationStep.tsx` component
- [ ] Add file upload UI
- [ ] Integrate with `/api/vendor/verification` endpoint
- [ ] Add to OnboardingWizard between step 3 and 4
- [ ] Update step counter (now 6 steps total)
- [ ] Block completion if docs not uploaded

### STEP 3: Admin KYC Review UI (3 hours)
- [ ] Create `VendorKYCReview.tsx` component
- [ ] Add document preview (images + PDF)
- [ ] Create approve/reject document API
- [ ] Add rejection reason modal
- [ ] Integrate with vendor approval flow
- [ ] Add "Approve Vendor" button (enabled only when all docs approved)

### STEP 4: Vendor KYC Status Dashboard (1.5 hours)
- [ ] Create `KYCStatusCard.tsx`
- [ ] Show completion progress
- [ ] List documents with status
- [ ] Add re-upload functionality
- [ ] Show rejection reasons
- [ ] Add to vendor dashboard home

### STEP 5: API Endpoints (2 hours)
- [ ] `POST /api/admin/kyc/review` - Approve/reject document
- [ ] `GET /api/vendor/kyc/status` - Get KYC status
- [ ] `PUT /api/vendor/kyc/reupload` - Re-upload rejected document
- [ ] Update `/api/admin/vendor-approval` - Check KYC before approval

### STEP 6: Access Control (1 hour)
- [ ] Add KYC check middleware
- [ ] Protect vendor service APIs
- [ ] Protect booking APIs
- [ ] Add frontend guards in vendor dashboard

### STEP 7: Notifications (1 hour)
- [ ] Document approved notification
- [ ] Document rejected notification (with reason)
- [ ] KYC completed notification
- [ ] Vendor approved notification

### STEP 8: Audit Logging (1 hour)
- [ ] Create AdminAuditLog model
- [ ] Add logging to admin actions
- [ ] Create audit log viewer (admin dashboard)

---

## SUCCESS CRITERIA

✅ **Functional Requirements**:
1. Vendor MUST upload required documents during onboarding
2. Admin MUST review each document before vendor approval
3. Vendor receives clear feedback on rejected documents
4. Vendor can re-upload rejected documents easily
5. Vendors without KYC approval CANNOT go live or receive bookings
6. All admin actions are logged with timestamp and reason

✅ **Security Requirements**:
1. Documents stored securely (Cloudinary with access control)
2. File URLs not publicly accessible
3. File type validation (only images and PDFs)
4. File size limits enforced (5MB per file)
5. Only admins can approve/reject documents
6. Only vendor can view their own documents

✅ **UX Requirements**:
1. Clear KYC progress indicator
2. Rejection reasons are clear and actionable
3. Re-upload is simple and intuitive
4. Vendor knows exactly what's needed to complete KYC
5. Admin review interface is efficient
6. Document preview works for images and PDFs

---

## TIMELINE ESTIMATE

**Total Implementation Time**: 12-14 hours

**Breakdown**:
- Phase 1: 1 hour (Model updates)
- Phase 2: 2 hours (Onboarding integration)
- Phase 3: 3 hours (Admin review UI)
- Phase 4: 1.5 hours (Vendor dashboard)
- Phase 5: 2 hours (API endpoints)
- Phase 6: 1 hour (Access control)
- Phase 7: 1 hour (Notifications)
- Phase 8: 1 hour (Audit logging)
- Testing & Bug Fixes: 2-3 hours

---

## NEXT ACTIONS

1. ✅ **Audit Complete** - This document
2. 🔄 **Start Implementation** - Phase 1 (Vendor Model Extension)
3. ⏳ **Sequential Implementation** - Phases 2-8
4. ⏳ **Testing** - End-to-end flow verification
5. ⏳ **Documentation** - Update API docs and user guides

---

## NOTES

- ✅ VendorVerification model is already excellent - no changes needed
- ✅ Document upload API already works - just needs frontend
- ✅ Cloudinary is configured - secure storage ready
- ⚠️ Must ensure backward compatibility with existing vendors
- ⚠️ Existing approved vendors should be grandfathered (auto-approve KYC)
- ⚠️ New vendors must go through full KYC flow

---

**Last Updated**: January 23, 2026  
**Status**: Ready for Implementation  
**Priority**: HIGH - Critical for vendor trust and compliance
