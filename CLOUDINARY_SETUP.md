# Cloudinary Setup Guide for Profile Image Uploads

## Problem Fixed

Profile image uploads were failing in production (Vercel) because the previous implementation used file system writes (`fs.writeFile`), which doesn't work on Vercel's read-only filesystem. The solution uses **Cloudinary** for cloud-based image storage.

## What Changed

### 1. **Installed Cloudinary Package**

```bash
npm install cloudinary
```

### 2. **Created Cloudinary Configuration** (`lib/cloudinary.ts`)

- Configured Cloudinary client with environment variables
- Added helper functions for upload, delete, and image optimization
- Images are automatically optimized (max 1000x1000, quality: auto)

### 3. **Updated Image Upload API** (`app/api/upload/image/route.ts`)

- Replaced filesystem operations with Cloudinary uploads
- Returns secure HTTPS URLs from Cloudinary CDN
- Added proper error logging
- Configured with `maxDuration: 60` seconds for large uploads

### 4. **Updated Vercel Configuration** (`vercel.json`)

- Added function-specific configuration for upload endpoint
- Set 60-second timeout and 1024MB memory limit

## Setup Instructions

### Step 1: Create Cloudinary Account

1. Go to [cloudinary.com](https://cloudinary.com/)
2. Sign up for a **free account** (up to 25GB storage and 25GB bandwidth/month)
3. After signup, go to your Dashboard

### Step 2: Get Your Credentials

From your Cloudinary Dashboard, copy:

- **Cloud Name**: `dxxxxxxxx`
- **API Key**: `123456789012345`
- **API Secret**: `xxxxxxxxxxxxxxxxxxxxxxxxxxxx`

### Step 3: Add Environment Variables

#### For Local Development (.env.local)

```env
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

#### For Vercel Production

1. Go to your Vercel project dashboard
2. Click on **Settings** → **Environment Variables**
3. Add these three variables:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
4. Click **Save**

### Step 4: Redeploy

After adding environment variables in Vercel:

```bash
git add .
git commit -m "Fix: Migrate image uploads to Cloudinary for production"
git push
```

Or trigger a redeploy from Vercel dashboard.

## How It Works

### Upload Flow

1. User selects an image in the profile edit page
2. Frontend sends FormData to `/api/upload/image`
3. API validates file type and size (max 5MB)
4. Image is uploaded to Cloudinary
5. Cloudinary returns a secure HTTPS URL
6. URL is saved to user's profile in MongoDB

### Image Organization

Images are organized in folders:

- `beautybook/profiles/` - Profile images
- `beautybook/coupons/` - Coupon images
- `beautybook/general/` - Other images

### Automatic Optimization

Cloudinary automatically:

- Resizes large images (max 1000x1000)
- Optimizes quality (`auto:good`)
- Converts to best format (WebP for modern browsers)
- Delivers via global CDN for fast loading

## Benefits

✅ **Works in Production**: No filesystem dependencies
✅ **Fast Delivery**: Images served from Cloudinary's global CDN
✅ **Automatic Optimization**: Better performance and smaller file sizes
✅ **Reliable Storage**: Cloud-based with 99.95% uptime
✅ **Free Tier**: Generous limits for small to medium projects
✅ **Easy Management**: Web dashboard to view/delete images

## Testing

### Local Testing

1. Make sure environment variables are set in `.env.local`
2. Run `npm run dev`
3. Go to `/account/edit`
4. Upload a profile image
5. Check the response URL - should be `https://res.cloudinary.com/...`

### Production Testing

1. Deploy to Vercel with environment variables configured
2. Visit your production site
3. Upload a profile image
4. Image should upload successfully and display immediately

## Troubleshooting

### Error: "Failed to upload image"

- Check that all three Cloudinary environment variables are set
- Verify credentials are correct (no extra spaces)
- Check Vercel deployment logs for detailed error messages

### Image not displaying

- Verify the URL format is `https://res.cloudinary.com/...`
- Check browser console for CORS or loading errors
- Ensure image URL is saved correctly in MongoDB

### Timeout issues

- Increase `maxDuration` in `vercel.json` if needed
- Check file size (max 5MB enforced)
- Verify Cloudinary account is active

## Migration from Old System

Old images stored in `/public/uploads/` won't be automatically migrated. They will still work for users who uploaded before this change, but new uploads will go to Cloudinary.

To fully migrate:

1. Download existing images from `/public/uploads/`
2. Upload them to Cloudinary using the web dashboard or API
3. Update user records in MongoDB with new Cloudinary URLs

## Cost Consideration

Cloudinary Free Tier includes:

- 25 GB storage
- 25 GB bandwidth/month
- 25,000 transformations/month

This is sufficient for:

- ~5,000 profile images (avg 5MB each, optimized to ~500KB)
- Thousands of daily active users

If you exceed limits, Cloudinary will notify you and you can upgrade to a paid plan.
