# Coupon System - User Guide

## For Vendors

### Creating a Coupon

1. **Access Coupon Management**

   - Go to your Vendor Dashboard
   - Click on "Coupons" in the sidebar navigation

2. **Click "Create Coupon"**

   - Fill in the required fields:
     - **Coupon Code**: Unique code (e.g., `SAVE20`, `HAIRCUT50`)
       - 3-20 characters, uppercase letters and numbers only
     - **Category**: Select the service category (Hair, Makeup, Facial, Spa, Nails, or General)
     - **Title**: Short descriptive title (e.g., "20% Off First Haircut")
     - **Description** (optional): Additional details about the offer
     - **Discount Type**: Choose Percentage or Fixed Amount
     - **Discount Value**: Enter the discount amount
       - For Percentage: 0-100
       - For Fixed Amount: Amount in ₹
     - **Minimum Order Amount** (optional): Set minimum booking amount required
     - **Maximum Discount** (optional, for percentage): Cap the maximum discount
     - **Max Total Uses**: Total number of times coupon can be used
     - **Max Uses Per Customer**: How many times one customer can use it
     - **Start Date & Time**: When coupon becomes active
     - **End Date & Time**: When coupon expires
     - **Active**: Toggle to activate/deactivate immediately

3. **Save the Coupon**
   - Click "Create Coupon"
   - Your coupon will now appear on your salon page automatically

### Managing Existing Coupons

#### View Coupons

- **All Tab**: Shows all your coupons
- **Active Tab**: Shows only active, non-expired coupons
- **Expired Tab**: Shows only expired coupons

#### Edit a Coupon

1. Click the edit icon (pencil) on any coupon
2. Modify the fields you want to change
3. Click "Update Coupon"

**Note**: You cannot edit expired coupons

#### Activate/Deactivate

- Use the toggle switch on each coupon card
- This allows you to temporarily disable a coupon without deleting it

#### Delete a Coupon

1. Click the delete icon (trash) on the coupon
2. Confirm deletion

**Important**: You cannot delete coupons that have already been used by customers. This protects data integrity and customer records.

#### Copy Coupon Code

- Click the copy icon next to any coupon code
- Share the code with your customers via social media, WhatsApp, etc.

### Best Practices

1. **Use Clear Code Names**

   - Good: `FIRST20`, `HAIRCUT50`, `SPA30OFF`
   - Avoid: `ABC123`, `TEST1`, `COUPON`

2. **Set Appropriate Categories**

   - Choose the most relevant category for better organization
   - Use "General" for coupons applicable to all services

3. **Set Realistic Limits**

   - Don't set `maxUses` too high initially
   - Monitor usage and create new coupons if needed

4. **Time-Bound Offers**

   - Create urgency with shorter validity periods
   - Weekend offers, festival specials, etc.

5. **Minimum Order Amount**
   - Set this to ensure profitability
   - Example: 20% off on orders above ₹500

### Coupon Statistics

At the top of the Coupons page, you'll see:

- **Total Coupons**: All coupons you've created
- **Active Coupons**: Currently valid and active
- **Expired Coupons**: Past their end date
- **Total Uses**: Combined usage across all coupons

---

## For Admins

### Admin vs Vendor Coupons

**Admin Coupons** (Global):

- `vendorId` is null or undefined
- Apply to ALL vendors
- Visible on all salon pages
- Only admins can create/edit

**Vendor Coupons**:

- `vendorId` set to specific vendor
- Apply only to that vendor
- Visible only on that vendor's salon page
- Only that vendor can edit

### Creating Admin/Global Coupons

1. Go to Admin Dashboard > Coupons
2. Click "Create Coupon"
3. Fill in all fields (same as vendor form)
4. **Leave vendorId empty** to make it global
5. Admins can also create:
   - `free_service` type coupons (vendors cannot)
   - Platform-wide campaigns
   - First-time user discounts

### Admin-Only Features

1. **Free Service Coupons**

   - Set type to "free_service"
   - Value is ignored (100% discount)

2. **Advanced Restrictions**

   - First-time customers only
   - Minimum vendor rating requirement
   - Day of week restrictions
   - Time slot restrictions

3. **Vendor-Specific Admin Coupons**
   - Set vendorId to target a specific vendor
   - Useful for promotional campaigns

### Viewing All Coupons

Admin dashboard shows:

- All admin coupons
- All vendor coupons (filter by vendorId)
- Usage statistics across platform

---

## For Customers (Salon Page)

### Finding Coupons

1. Visit any salon page
2. Scroll to the sidebar (right side)
3. Look for "Available Coupons" section

### Viewing Coupons

- **Default View**: First 2 active coupons displayed
- **Show More**: Click to see all available coupons grouped by category

### Using a Coupon

1. **Copy the Code**: Click the copy icon next to the coupon code
2. **Start Booking**: Select a service and proceed to booking
3. **Apply Coupon**: Paste the code in the coupon field during checkout
4. **Discount Applied**: See the discount reflected in your total

### Coupon Details Shown

For each coupon, you'll see:

- **Code**: The coupon code to apply
- **Discount**: Percentage or fixed amount off
- **Description**: What the coupon offers
- **Minimum Amount**: If there's a minimum order requirement
- **Expiry Date**: When the coupon expires
- **Usage Stats**: How many times it's been used (if applicable)

### Expired Coupons

- Shown in gray/disabled state in "Show All" modal
- Cannot be copied or used
- Kept visible for transparency

---

## Common Scenarios

### Scenario 1: First-Time Customer Discount

**Goal**: Offer 20% off for first-time visitors

**Vendor Setup**:

- Code: `FIRST20`
- Category: `General`
- Type: `percentage`
- Value: `20`
- Max Uses Per Customer: `1`
- Title: "20% Off Your First Visit"

### Scenario 2: Weekend Spa Special

**Goal**: ₹500 off spa services on weekends

**Vendor Setup**:

- Code: `WEEKEND500`
- Category: `Spa`
- Type: `fixed_amount`
- Value: `500`
- Days of Week: `[0, 6]` (Sunday, Saturday)
- Minimum Amount: `2000`
- Title: "Weekend Spa Special"

### Scenario 3: Limited Time Flash Sale

**Goal**: 30% off, max ₹300 discount, 50 uses only

**Vendor Setup**:

- Code: `FLASH30`
- Category: `General`
- Type: `percentage`
- Value: `30`
- Maximum Discount: `300`
- Max Uses: `50`
- Valid for 3 days only

### Scenario 4: Category-Specific Offer

**Goal**: 15% off all makeup services

**Vendor Setup**:

- Code: `MAKEUP15`
- Category: `Makeup`
- Type: `percentage`
- Value: `15`
- Service Categories: `["Makeup"]`
- Title: "15% Off Makeup Services"

---

## Troubleshooting

### "Coupon code already exists"

- Each code must be unique across ALL coupons (admin + vendors)
- Try a different code

### "Cannot delete coupon that has been used"

- Coupons with usage > 0 cannot be deleted
- Alternative: Deactivate the coupon instead

### "End date must be after start date"

- Check your date/time selection
- Ensure end date is later than start date

### "Percentage value cannot exceed 100"

- For percentage type, value must be 0-100

### Coupon not showing on salon page

- Check if coupon is **Active** (toggle ON)
- Check if current date is between **Start Date** and **End Date**
- Check if **Max Uses** limit has been reached

### Customer can't apply coupon

Backend validation checks:

- Coupon exists and is active
- Not expired
- Usage limits not exceeded
- Minimum order amount met
- Vendor matches (or is global coupon)
- Service category matches (if specified)
- Customer hasn't exceeded per-customer limit

---

## Tips for Maximum Impact

### For Vendors

1. **Create Multiple Coupons**

   - Different categories (Hair, Spa, etc.)
   - Different occasions (Weekend, Festival, etc.)
   - Different customer segments (First-time, Returning)

2. **Promote Actively**

   - Share coupon codes on social media
   - Include in email signatures
   - Display in-store

3. **Monitor Performance**

   - Check usage statistics regularly
   - Identify which coupons work best
   - Adjust strategy accordingly

4. **Seasonal Campaigns**
   - Valentine's Day specials
   - Summer discounts
   - Diwali offers

### For Admins

1. **Platform-Wide Campaigns**

   - Launch time-limited global offers
   - First 100 users get 50% off
   - Festival mega sales

2. **Vendor Support**

   - Create campaigns for struggling vendors
   - Boost new vendor visibility

3. **Data Analysis**
   - Track coupon effectiveness
   - ROI on discount campaigns
   - Customer acquisition cost via coupons

---

## Support

If you encounter any issues or need help:

- **Vendors**: Contact admin support
- **Admins**: Check logs for error details
- **Customers**: Contact salon directly

For technical issues, check `COUPON_SYSTEM_EXTENSION.md` for implementation details.
