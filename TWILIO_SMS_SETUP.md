# Twilio SMS Setup Guide for Vendor Phone Verification

This guide will help you set up Twilio SMS integration for OTP-based phone verification in the vendor signup flow.

## 📋 Overview

The vendor signup flow requires phone verification via OTP (One-Time Password) sent through SMS. Currently, the system has **Twilio integration ready** and can operate in two modes:

- **Mock Mode (Development)**: OTPs are logged to console (no real SMS sent)
- **Production Mode (Twilio)**: OTPs are sent via real SMS using Twilio

---

## 🚀 Quick Start (Development Mode)

By default, the app runs in **mock mode** for development. OTPs will be logged to the console.

### Current Behavior

```bash
# When user requests OTP:
============================================================
📱 DEVELOPMENT MODE - SMS MOCK
============================================================
📞 Phone: +9198***
🔑 OTP: 123456
⏱️  Valid for: 10 minutes
💡 Tip: Enter this code in your app to verify
============================================================
```

**No configuration needed** - just check your server console for OTP codes during development.

---

## 🔧 Production Setup (Twilio Integration)

### Prerequisites

- Twilio account (free trial available)
- Active phone number from Twilio
- npm package `twilio` (already installed ✅)

### Step 1: Create Twilio Account

1. **Sign up** at [https://www.twilio.com/try-twilio](https://www.twilio.com/try-twilio)
2. **Verify your email** and phone number
3. **Get $15 free credit** (trial account)

### Step 2: Get Credentials

1. Go to [Twilio Console](https://console.twilio.com/)
2. Copy these values from the dashboard:
   - **Account SID**: `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
   - **Auth Token**: Click "View" to reveal

### Step 3: Get a Phone Number

1. In Twilio Console, navigate to: **Phone Numbers** → **Manage** → **Buy a number**
2. Select your country (e.g., United States, India)
3. **Choose a number** with SMS capability
4. **Purchase** (free on trial, uses credit)

Example numbers:

- US: `+1 (555) 123-4567`
- India: `+91 98765 43210`

**Trial Limitation**: You can only send SMS to **verified phone numbers**. Verify recipient numbers at:

- **Phone Numbers** → **Verified Caller IDs**

### Step 4: Configure Environment Variables

Edit your `.env.local` file:

```env
# SMS Service Configuration
SMS_PROVIDER=twilio

# Twilio Credentials
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+15551234567
```

**Important:**

- `SMS_PROVIDER=twilio` enables real SMS sending
- Phone number must include country code with `+` prefix
- Never commit `.env.local` to git (already in `.gitignore`)

### Step 5: Test Integration

#### Test Script

```bash
# Check if Twilio is configured correctly
npm run build

# Start dev server
npm run dev
```

#### Manual Test Flow

1. **Navigate to**: `http://localhost:3000/vendor/verify-phone`
2. **Enter phone number**: Must be verified in Twilio Console (trial limitation)
3. **Click "Send OTP"**
4. **Check**:
   - Server console logs: `✅ SMS sent via Twilio`
   - Your phone: You should receive SMS with OTP
5. **Enter OTP** in the app
6. **Success**: Phone verified ✅

---

## 📊 Cost & Pricing

### Trial Account (Free)

- **$15 credit** included
- **~1,900 SMS** messages (at $0.0079/SMS)
- Only send to **verified numbers**

### Paid Account (Upgrade)

- **$0.0079 per SMS** (US)
- **$0.0115 per SMS** (India)
- No verified number restriction
- Volume discounts available

### Calculate Your Costs

```
Monthly SMS = Number of vendors × 2 OTPs per signup
Cost = Monthly SMS × $0.0079

Example: 100 vendors/month
= 100 × 2 × $0.0079
= $1.58/month
```

---

## 🔍 Troubleshooting

### Problem: "Twilio client not initialized"

**Cause**: Missing or incorrect credentials

**Solution**:

```bash
# Check .env.local file
cat .env.local | grep TWILIO

# Ensure all three variables are set:
TWILIO_ACCOUNT_SID=ACxxx...
TWILIO_AUTH_TOKEN=xxx...
TWILIO_PHONE_NUMBER=+1xxx...

# Restart server
npm run dev
```

### Problem: "Invalid phone number format"

**Cause**: Phone number not in E.164 format

**Solution**: Phone must start with `+` and country code

```
❌ Wrong: 1234567890
❌ Wrong: 91-1234567890
✅ Correct: +911234567890
✅ Correct: +15551234567
```

### Problem: "Permission to send to this number has been revoked"

**Cause**: Trial account restriction - phone not verified

**Solution**:

1. Go to [Verified Caller IDs](https://console.twilio.com/us1/develop/phone-numbers/manage/verified)
2. Click **"Add a new number"**
3. Enter recipient phone number
4. Complete verification via call/SMS

### Problem: SMS not received

**Check these in order:**

1. ✅ Phone number is verified in Twilio (trial accounts)
2. ✅ Account has sufficient credit
3. ✅ Phone has SMS capability
4. ✅ No carrier blocking (check spam)
5. ✅ Correct country code in phone number

**Debug logs:**

```bash
# Look for these in server console:
✅ [SMS SERVICE] SMS sent via Twilio
📱 To: +9198***
📨 Message SID: SMxxxxxxxxxxxxxxxxxx
📊 Status: queued

# Or error:
❌ [SMS SERVICE] Failed to send SMS
Twilio Error Code: 21614
```

### Common Twilio Error Codes

| Code  | Meaning                    | Solution                           |
| ----- | -------------------------- | ---------------------------------- |
| 21211 | Invalid phone number       | Check E.164 format (+country code) |
| 21408 | Permission revoked         | Verify number in Twilio Console    |
| 21610 | Cannot send to destination | Number may not support SMS         |
| 21614 | Not a valid mobile number  | Number is landline or invalid      |

**Reference**: [Twilio Error Codes](https://www.twilio.com/docs/api/errors)

---

## 🔒 Security Best Practices

### ✅ Implemented

- ✅ OTP never logged in production mode
- ✅ Phone numbers masked in logs (`+9198***`)
- ✅ 10-minute OTP expiry
- ✅ Rate limiting (60-second cooldown)
- ✅ OTP hashed with bcrypt before storage

### 🔐 Environment Variables

```bash
# NEVER commit these to git:
.env.local      # Your real credentials
.env.production # Production credentials

# Safe to commit:
.env.example    # Template without real values
```

### 📝 Production Checklist

- [ ] Environment variables set correctly
- [ ] `SMS_PROVIDER=twilio` in production
- [ ] Twilio account upgraded (remove trial restrictions)
- [ ] Rate limiting configured
- [ ] Error monitoring set up (Sentry, etc.)
- [ ] Test with real phone numbers

---

## 🔄 Switching Between Mock and Twilio

### Development (Mock Mode)

```env
# .env.local
SMS_PROVIDER=mock
# No Twilio credentials needed
```

### Production (Twilio Mode)

```env
# .env.production
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxx...
TWILIO_AUTH_TOKEN=xxx...
TWILIO_PHONE_NUMBER=+1xxx...
```

---

## 📚 Additional Resources

- [Twilio Console](https://console.twilio.com/)
- [Twilio Node.js SDK](https://www.twilio.com/docs/libraries/node)
- [Twilio SMS Quickstart](https://www.twilio.com/docs/sms/quickstart/node)
- [Twilio Pricing](https://www.twilio.com/sms/pricing)
- [E.164 Phone Format](https://www.twilio.com/docs/glossary/what-e164)

---

## 🆘 Support

If you encounter issues:

1. **Check server logs** for error messages
2. **Verify Twilio Console** for account status
3. **Test with Twilio's API Explorer**
4. **Review error codes** in logs
5. **Contact Twilio Support** (excellent free support)

---

## 📝 Summary

**Development Mode (Default):**

- Set `SMS_PROVIDER=mock` (or leave unset)
- OTPs logged to console
- No Twilio setup needed
- Perfect for local development

**Production Mode:**

1. Create Twilio account
2. Get phone number
3. Copy credentials to `.env.local`
4. Set `SMS_PROVIDER=twilio`
5. Test with verified numbers (trial)
6. Upgrade account for production use

**Cost:** ~$0.008 per OTP = $1.60 per 100 vendor signups

---

_Last Updated: January 26, 2026_
