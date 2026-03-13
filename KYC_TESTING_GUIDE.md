# 🚀 KYC & Vendor Approval - Quick Testing Guide

## ⚡ Quick Start Testing (5 Minutes)

### Test Scenario 1: Complete Vendor Signup with KYC ✅

**Time:** ~3 minutes

1. **Open Signup Page:**
   ```
   http://localhost:3000/signup?type=vendor
   ```

2. **Fill Vendor Details:**
   - First Name: Test
   - Last Name: Vendor
   - Email: testvendor@example.com
   - Phone: +919876543210
   - Password: Test@1234567890
   - Confirm Password: Test@1234567890

3. **Upload KYC Documents:**
   - 🆔 Government ID: Upload any JPG/PNG/PDF
   - 🏢 Business Proof: Upload any JPG/PNG/PDF
   - 🏦 Bank Proof: Upload any JPG/PNG/PDF

4. **Submit & Verify:**
   - ✅ Upload progress shows 100%
   - ✅ Success message appears
   - ✅ Redirected to login

---

### Test Scenario 2: Admin Review & Approval ✅

**Time:** ~2 minutes

1. **Login as Admin:**
   ```
   http://localhost:3000/signin
   ```
   - Use admin credentials

2. **Check Notification Badge:**
   - ✅ Red badge on "Vendor Approval" menu
   - ✅ Shows count of pending vendors

3. **Go to Vendor Approval:**
   - Click "Vendor Approval" in sidebar
   - See list of pending vendors

4. **Review Vendor:**
   - Click "View" button
   - ✅ See business details
   - ✅ See KYC Documents section with 3 documents
   - ✅ See image thumbnails
   - ✅ Click "View" to open documents

5. **Approve Vendor:**
   - ✅ "Approve" button is enabled (3/3 documents)
   - Click "Approve"
   - ✅ Confirmation dialog appears
   - Click "Approve" again
   - ✅ Success toast
   - ✅ Vendor removed from list

6. **Verify Notification:**
   - Vendor should receive in-app notification
   - Email sent (check logs)

---

### Test Scenario 3: Missing KYC Documents ❌

**Time:** ~1 minute

1. **Create vendor without KYC** (direct DB insert or modify code temporarily)

2. **View in Admin:**
   - Status shows: "Not Submitted (0/3)"

3. **Try to Approve:**
   - Click "Approve"
   - ✅ API returns error
   - ✅ Toast shows: "This vendor has not submitted any KYC documents..."

---

## 🔍 What to Check

### ✅ Vendor Signup Checklist:
- [ ] All 3 upload inputs visible for vendors
- [ ] File size validation (max 10MB)
- [ ] Progress bars show during upload
- [ ] Cloudinary URLs saved in database
- [ ] VendorVerification record created
- [ ] Admin notification created

### ✅ Admin Dashboard Checklist:
- [ ] Badge shows pending count
- [ ] Pending vendors list loads
- [ ] KYC status badges correct
- [ ] Vendor details dialog opens
- [ ] All 3 documents visible
- [ ] Image thumbnails load
- [ ] View button opens documents
- [ ] Download button works
- [ ] Approve disabled when missing docs
- [ ] Approve succeeds with all docs

### ✅ Notification Checklist:
- [ ] Admin receives "New Vendor Signup"
- [ ] Badge count updates
- [ ] Vendor receives approval notification
- [ ] Emails sent (check logs)

---

## 🐛 Common Issues & Solutions

### Issue: "Failed to fetch" during upload
**Solution:** CSP blocking Cloudinary  
**Fix:** Already fixed in `next.config.ts` line 116  
**Restart dev server after changes**

### Issue: Upload preset not found
**Solution:** Preset doesn't exist in Cloudinary  
**Fix:** Already created via API:
```powershell
# Already run - preset "cityscroll_kyc" created ✅
```

### Issue: Approve button always disabled
**Cause:** Documents not fetching correctly  
**Check:** Browser DevTools → Network tab → `/api/admin/vendor-approval`  
**Verify:** Response includes `kycDocuments` with 3 documents

### Issue: No notification badge
**Cause:** API not returning pending vendors  
**Check:** Browser Console for errors  
**Verify:** `/api/admin/vendor-approval` returns array of vendors

---

## 📊 Test Data Examples

### Valid Test Files:
```
Government ID: Any JPG/PNG < 10MB
Business Proof: Any PDF < 10MB
Bank Proof: Any image or PDF < 10MB
```

### Invalid Files (Should Reject):
```
❌ File > 10MB
❌ .exe, .zip, .rar files
❌ No file selected
```

---

## 🔧 Debugging Commands

### Check Cloudinary Upload Preset:
```powershell
Invoke-RestMethod -Uri "https://api.cloudinary.com/v1_1/da0efyquk/upload_presets" -Headers @{'Authorization'='Basic ' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("298726687712598:cRnPIPaAYzaKvTgF2f4mGAQrx_M"))}
```

### Check MongoDB VendorVerification:
```javascript
// In MongoDB Compass or shell
db.vendorverifications.find({ vendorId: ObjectId("...") })
```

### Check Pending Vendors API:
```bash
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/admin/vendor-approval
```

---

## 🎯 Success Indicators

### When Everything Works:
1. ✅ Vendor signup completes without errors
2. ✅ Admin sees notification badge with count
3. ✅ Documents visible in vendor details
4. ✅ Image thumbnails load correctly
5. ✅ Approve button enabled with 3 docs
6. ✅ Approval succeeds and sends notifications
7. ✅ No console errors

### Console Logs to Expect:
```
🔵 [REGISTER] Creating VendorVerification record with KYC documents...
🟢 [REGISTER] VendorVerification record created with 3 documents
🔵 [REGISTER] Creating admin notification for new vendor signup...
🟢 [REGISTER] Admin notification created for vendor signup
```

---

## 📱 Browser DevTools Checks

### Network Tab:
- `/api/auth/register` → Status 200
- `/api/cloudinary.com/...` → Status 200 (3 uploads)
- `/api/admin/vendor-approval` → Status 200

### Console Tab:
- No errors (red text)
- Success logs (green text)
- Upload progress logs

### Application Tab:
- localStorage → `accessToken` exists
- Cookies → `refreshToken` exists

---

## 🚨 Known Limitations

1. **Upload Timeout:** Large files may timeout on slow connections
2. **Concurrent Uploads:** All 3 documents upload sequentially
3. **Image Preview:** Only works for image formats (not PDF)
4. **Document Re-upload:** Not yet implemented for vendors

---

## ✅ Final Verification Steps

Before marking as complete:

1. **Fresh Signup:**
   - [ ] Create new vendor account
   - [ ] Upload all documents
   - [ ] Verify in database

2. **Admin Flow:**
   - [ ] Login as admin
   - [ ] See notification
   - [ ] Review vendor
   - [ ] Approve successfully

3. **Edge Cases:**
   - [ ] Try without documents
   - [ ] Try with 1-2 documents
   - [ ] Try with 3 documents

4. **Cleanup:**
   - [ ] No console errors
   - [ ] No TypeScript errors
   - [ ] No runtime exceptions

---

## 📞 Quick Help

**Cloudinary Not Working?**
→ Check `CLOUDINARY_SETUP_GUIDE.md`

**API Errors?**
→ Check server logs in terminal

**UI Not Updating?**
→ Hard refresh browser (Ctrl+Shift+R)

**Still Stuck?**
→ Check implementation details in:
- `KYC_VENDOR_APPROVAL_IMPLEMENTATION.md`
- `KYC_AT_SIGNUP_IMPLEMENTATION.md`

---

**Ready to Test?** Start with Scenario 1 above! 🚀

**Last Updated:** January 24, 2026
