# Quick Cloudinary Setup Script

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Cloudinary Setup for BeautyBook" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Please enter your Cloudinary credentials:" -ForegroundColor Yellow
Write-Host "(You can find these at: https://console.cloudinary.com/)" -ForegroundColor Gray
Write-Host ""

# Get credentials
$cloudName = Read-Host "Cloud Name"
$apiKey = Read-Host "API Key"
$apiSecret = Read-Host "API Secret"

# Check if .env.local exists
$envPath = ".env.local"
$envContent = ""

if (Test-Path $envPath) {
    Write-Host ""
    Write-Host "Found existing .env.local file" -ForegroundColor Green
    $envContent = Get-Content $envPath -Raw
} else {
    Write-Host ""
    Write-Host "Creating new .env.local file" -ForegroundColor Yellow
}

# Remove old Cloudinary variables if they exist
$envContent = $envContent -replace "CLOUDINARY_CLOUD_NAME=.*`n?", ""
$envContent = $envContent -replace "CLOUDINARY_API_KEY=.*`n?", ""
$envContent = $envContent -replace "CLOUDINARY_API_SECRET=.*`n?", ""

# Add Cloudinary variables
$cloudinaryConfig = @"

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=$cloudName
CLOUDINARY_API_KEY=$apiKey
CLOUDINARY_API_SECRET=$apiSecret
"@

$envContent = $envContent.TrimEnd() + $cloudinaryConfig

# Save to file
Set-Content -Path $envPath -Value $envContent

Write-Host ""
Write-Host "✓ Environment variables saved to .env.local" -ForegroundColor Green
Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "1. Test locally: npm run dev" -ForegroundColor White
Write-Host "2. Go to /account/edit and try uploading an image" -ForegroundColor White
Write-Host ""
Write-Host "For Production (Vercel):" -ForegroundColor Yellow
Write-Host "1. Go to: https://vercel.com/[your-project]/settings/environment-variables" -ForegroundColor White
Write-Host "2. Add the same three variables" -ForegroundColor White
Write-Host "3. Redeploy your application" -ForegroundColor White
Write-Host ""
Write-Host "✓ Setup complete!" -ForegroundColor Green
