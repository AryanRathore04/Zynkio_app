# Cloudinary Setup Guide for KYC Documents

## Quick Setup Instructions

### 1. Create Upload Preset in Cloudinary

1. **Log in to Cloudinary Dashboard:**
   - Go to https://cloudinary.com/console
   - Use your credentials (cloud name: `da0efyquk`)

2. **Create Upload Preset:**
   - Navigate to **Settings** → **Upload** → **Upload presets**
   - Click **Add upload preset**

3. **Configure the Preset:**
   - **Preset name:** `cityscroll_kyc`
   - **Signing Mode:** Select **Unsigned** (important for client-side uploads)
   - **Folder:** `kyc_documents` (optional but recommended)
   - **Access Mode:** `public` (so admins can view documents)
   - **Allowed formats:** `jpg, png, jpeg, webp, pdf`
   - **Max file size:** `5242880` (5MB in bytes)

4. **Save the Preset**

### 2. Verify Environment Variables

Your `.env.local` file should have:

```env
# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=da0efyquk
CLOUDINARY_API_KEY=298726687712598
CLOUDINARY_API_SECRET=cRnPIPaAYzaKvTgF2f4mGAQrx_M
# Client-side accessible
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=da0efyquk
```

✅ **Already configured in your .env.local**

### 3. Restart Development Server

After adding the environment variable:

```bash
# Stop the current dev server (Ctrl+C)
npm run dev
```

### 4. Test KYC Upload

1. Go to http://localhost:3000/signup
2. Select "Business Partner"
3. Fill in all required fields
4. Upload all 3 KYC documents:
   - Government ID
   - Business Registration Proof
   - Bank Account Proof
5. Click "Create Account"

### Alternative: Create Preset via API

If you prefer, you can create the preset programmatically:

```bash
curl -X POST \
  https://api.cloudinary.com/v1_1/da0efyquk/upload_presets \
  -u 298726687712598:cRnPIPaAYzaKvTgF2f4mGAQrx_M \
  -H "Content-Type: application/json" \
  -d '{
    "name": "cityscroll_kyc",
    "unsigned": true,
    "folder": "kyc_documents",
    "allowed_formats": ["jpg", "png", "jpeg", "webp", "pdf"],
    "max_file_size": 5242880
  }'
```

## Troubleshooting

### Error: "Cloudinary is not configured"
- **Cause:** `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` not set or is 'your-cloud-name'
- **Solution:** Add `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=da0efyquk` to `.env.local` and restart server

### Error: "Upload preset not found"
- **Cause:** The preset `cityscroll_kyc` doesn't exist in Cloudinary
- **Solution:** Create the upload preset following steps 1-4 above

### Error: "Invalid signature"
- **Cause:** The preset is set to "Signed" mode
- **Solution:** Change the preset to "Unsigned" mode in Cloudinary dashboard

### Error: "File too large"
- **Cause:** File exceeds 5MB limit
- **Solution:** Ask user to compress the file or use a smaller image

### CORS Error
- **Cause:** Cloudinary CORS not configured (rare)
- **Solution:** Contact Cloudinary support or check CORS settings in dashboard

## Verify Setup

To verify everything is working:

1. **Check environment variable:**
   ```bash
   # In your terminal
   echo $NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
   # Should output: da0efyquk
   ```

2. **Check upload preset exists:**
   - Go to Cloudinary Dashboard
   - Settings → Upload → Upload presets
   - Look for `cityscroll_kyc`

3. **Test upload manually:**
   ```bash
   curl -X POST \
     https://api.cloudinary.com/v1_1/da0efyquk/upload \
     -F "upload_preset=cityscroll_kyc" \
     -F "file=@/path/to/test-image.jpg"
   ```

## Security Notes

### Current Setup (Development)
- ✅ Using unsigned uploads (good for development)
- ✅ Cloud name is public (required for client-side uploads)
- ⚠️ API key/secret in `.env.local` (safe, not exposed to client)

### Production Recommendations
1. **Keep unsigned uploads** for KYC (simplifies user experience)
2. **Add transformations** to optimize storage:
   - Auto-format to WebP for images
   - Compress PDFs
   - Add watermark to sensitive documents
3. **Set up webhooks** to track upload events
4. **Enable backup storage** in Cloudinary settings

## What's Next?

After setup:
1. ✅ Vendors can upload KYC documents during signup
2. ✅ Documents stored in `kyc_documents` folder
3. ✅ Admins can view documents in approval UI
4. ✅ Secure URLs for document access

## Support

If you encounter issues:
1. Check Cloudinary dashboard for upload logs
2. Check browser console for error messages
3. Verify upload preset configuration
4. Contact Cloudinary support for account-specific issues

---

**Status:** Environment variables configured ✅  
**Next Step:** Create upload preset in Cloudinary dashboard
