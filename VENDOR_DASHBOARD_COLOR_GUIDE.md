# VENDOR DASHBOARD - DARK THEME QUICK REFERENCE

**Visual Guide for Dark Mode Colors**

---

## 🎨 COLOR PALETTE

### Status Badges

#### Pending / New Request

```
Light Mode: bg-yellow-500 (bright yellow)
Dark Mode:  bg-yellow-600 (deeper yellow)
Text:       white in light, gray-900 in dark
Use:        New booking requests needing attention
```

#### Confirmed

```
Light Mode: bg-blue-500 (standard blue)
Dark Mode:  bg-blue-600 (deeper blue)
Text:       white
Use:        Accepted bookings
```

#### Completed

```
Light Mode: bg-green-500 (bright green)
Dark Mode:  bg-green-600 (deeper green)
Text:       white
Use:        Successfully finished bookings
```

#### Cancelled

```
Light Mode: bg-red-500 (bright red)
Dark Mode:  bg-red-600 (deeper red)
Text:       white
Use:        Cancelled bookings
```

#### No-show

```
Light Mode: bg-orange-600 (deep orange)
Dark Mode:  bg-orange-700 (darker orange)
Text:       white
Use:        Customer didn't arrive
```

---

## 🔔 NOTIFICATION BADGE

### Header Bell Icon Badge

```
Light Mode:
- Background: yellow-500 (bright warning yellow)
- Border: card color
- Text: white
- Shadow: default

Dark Mode:
- Background: yellow-600 (deeper yellow)
- Border: gray-800 (dark card edge)
- Text: gray-900 (dark text for contrast)
- Shadow: lg (enhanced visibility)

Animation: pulse (both modes)
Position: -top-1 -right-1 (top-right of bell icon)
```

---

## 📊 DASHBOARD CARDS

### New Requests Card

```
Light Mode:
- Border: yellow-500/30 (subtle yellow)
- Shadow: standard
- Icon bg: yellow-500/10 (very light)
- Icon: yellow-500 (bright)
- Text: yellow-600 (strong)

Dark Mode:
- Border: yellow-600/40 (more visible)
- Shadow: yellow-900/20 (warm glow)
- Icon bg: yellow-600/20 (slightly visible)
- Icon: yellow-400 (lighter for visibility)
- Text: yellow-400 (high contrast)

Special: Border and shadow make it stand out
```

### Other Dashboard Cards

```
All use semantic colors:
- bg-card (theme-aware)
- text-foreground (theme-aware)
- border-border (theme-aware)

Icons use color/10 for backgrounds:
- Light: Shows as tinted
- Dark: Slightly more opaque for visibility
```

---

## 💰 REVENUE BREAKDOWN

### Today's Earnings

```
Light Mode:
- Card: green-50 to emerald-50 gradient
- Title: green-900
- Amount: green-600
- Commission text: orange-600
- Inner cards: white background

Dark Mode:
- Card: green-950/20 to emerald-950/20 gradient
- Title: green-100
- Amount: green-400 (lighter for visibility)
- Commission text: orange-400
- Inner cards: gray-900 background
```

### Pending Revenue (Yellow Warning Box)

```
Light Mode:
- Background: yellow-50
- Border: yellow-200
- Icon: yellow-600
- Title: yellow-900
- Amount: yellow-600
- Text: yellow-700

Dark Mode:
- Background: yellow-950/20 (dark yellow tint)
- Border: yellow-800 (visible edge)
- Icon: yellow-400 (lighter)
- Title: yellow-100 (light text)
- Amount: yellow-400 (bright)
- Text: yellow-300 (readable)
```

### Next Payout (Blue Info Box)

```
Light Mode:
- Background: blue-50
- Border: blue-200
- Title: blue-900
- Badge: blue-300 border, blue-700 text
- Amount: blue-600
- Text: blue-700

Dark Mode:
- Background: blue-950/20
- Border: blue-800
- Title: blue-100
- Badge: blue-700 border, blue-300 text
- Amount: blue-400
- Text: blue-300
```

---

## 🔘 BUTTONS

### No-Show Button

```
Light Mode:
- Variant: outline
- Border: orange-500
- Text: orange-600
- Hover bg: orange-500
- Hover text: white

Dark Mode:
- Border: orange-600 (deeper)
- Text: orange-400 (lighter)
- Hover bg: orange-600
- Hover text: white

Size: sm
Padding: text-xs
```

### Standard Action Buttons

```
All use semantic variants:
- Primary: Uses theme primary color
- Destructive: Red (theme-aware)
- Outline: Uses border-border
- Ghost: Transparent with hover

All have dark mode built-in via shadcn/ui
```

---

## 📋 TABLES

### Status Badge in Table

```
Same as status badges above, but:
- Size: text-[10px] sm:text-xs
- Font: font-medium
- Shadow: shadow-sm
- Capitalize: capitalize class

Always includes text color for readability
```

### Payment Status Badge

```
Paid:
- Light: green-500
- Dark: green-600
- Text: white

Pending:
- Light: orange-500
- Dark: orange-600
- Text: white in light, gray-900 in dark
```

---

## 🎯 USAGE GUIDELINES

### When to Use Each Color:

**Yellow (500/600):**

- ⚠️ Warnings
- 🔔 Notifications
- ⏳ Pending actions
- 📢 Attention needed

**Blue (500/600):**

- ✅ Confirmed status
- ℹ️ Information
- 📅 Scheduled items
- 💼 Professional tone

**Green (500/600):**

- ✅ Success
- 💰 Money earned
- ✓ Completed
- 💳 Paid status

**Red (500/600):**

- ❌ Cancelled
- ⚠️ Errors
- 🚫 Rejected
- ⛔ Critical alerts

**Orange (600/700):**

- 👤 No-show
- ⏰ Pending payment
- ⚡ Urgent but not critical
- 🔶 Secondary warnings

---

## 🔍 VISIBILITY CHECKLIST

### Test Each Element:

**In Light Mode:**

- [ ] Yellow notification badge bright and visible
- [ ] Status badges distinct colors
- [ ] New Requests card border visible
- [ ] Revenue cards readable
- [ ] No-show button stands out
- [ ] All text has good contrast

**In Dark Mode:**

- [ ] Yellow badge darker but still prominent
- [ ] Status badges deeper tones, clear
- [ ] New Requests card has warm glow
- [ ] Revenue cards well contrasted
- [ ] No-show button clearly outlined
- [ ] All text maintains readability

**Animation:**

- [ ] Pulse animation works (New Requests text)
- [ ] Badge pulse works (notification)
- [ ] Hover states smooth transition

---

## 📱 RESPONSIVE BEHAVIOR

All colors work consistently across:

- ✅ Desktop (full width cards)
- ✅ Tablet (responsive grid)
- ✅ Mobile (stacked cards)

Text sizes adjust but colors remain constant.

---

## ⚡ QUICK FIXES

### If a color doesn't show in dark mode:

1. **Check for missing dark: variant**

   ```tsx
   // ❌ Wrong
   className = "bg-yellow-500";

   // ✅ Correct
   className = "bg-yellow-500 dark:bg-yellow-600";
   ```

2. **Add explicit text color**

   ```tsx
   // ❌ Wrong
   className = "bg-green-500";

   // ✅ Correct
   className = "bg-green-500 dark:bg-green-600 text-white";
   ```

3. **Increase dark mode opacity**

   ```tsx
   // ❌ Too subtle
   className = "bg-yellow-500/10";

   // ✅ More visible
   className = "bg-yellow-500/10 dark:bg-yellow-600/20";
   ```

4. **Adjust icon colors**

   ```tsx
   // ❌ Same as light
   className = "text-yellow-500";

   // ✅ Lighter for dark mode
   className = "text-yellow-500 dark:text-yellow-400";
   ```

---

## 🎨 COLOR INTENSITY GUIDE

### Numeric Values Explained:

**50:** Very light tint (backgrounds)
**100-200:** Light shades (subtle borders, disabled states)
**300-400:** Medium-light (icons in dark mode, text accents)
**500-600:** Standard/Deep (primary colors, buttons, badges)
**700-800:** Dark shades (borders in dark mode, deep accents)
**900-950:** Very dark (text in light mode, backgrounds in dark mode)

### Dark Mode Pattern:

```
Light Mode → Dark Mode
50 → 950/20 (very dark with opacity)
500 → 600 (one step deeper)
600 → 700 (one step deeper)
Text 600 → Text 400 (lighter for contrast)
Text 900 → Text 100 (inverted)
```

---

## ✅ FINAL CHECKLIST

Before deploying:

- [ ] Toggle dark mode manually
- [ ] Check each status badge color
- [ ] Verify notification badge visible
- [ ] Test hover states on buttons
- [ ] Confirm revenue cards readable
- [ ] Check New Requests card prominence
- [ ] Verify no color clashes
- [ ] Test on real device (not just emulator)
- [ ] Check in different lighting conditions
- [ ] Verify animations work smoothly

---

**Remember:** Colors should enhance functionality, not just look pretty. Each color choice serves a purpose in the vendor's workflow.

🎯 **Goal:** Vendor can instantly identify status and take action, regardless of theme.
