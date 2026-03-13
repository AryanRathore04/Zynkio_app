# SMS Provider Setup Guide

## Security Fix Applied ✅

**CRITICAL SECURITY ISSUE RESOLVED**: OTP values are no longer logged to the console under any circumstances. This prevents:

- OTP exposure in development logs
- Accidental logging in production
- Security breaches through log monitoring services

## Current Status

- ✅ OTP logging removed from console (security breach fixed)
- ⚠️ SMS Provider: Currently in **MOCK MODE** (no actual SMS sent)
- ⚠️ Twilio: Not configured (needs credentials)

## To Enable Real SMS Sending

### Step 1: Get Twilio Account

1. Go to https://www.twilio.com/try-twilio
2. Sign up for a free trial account (you get free credits)
3. Verify your email and phone number

### Step 2: Get Twilio Credentials

1. Log in to [Twilio Console](https://console.twilio.com/)
2. Find your **Account SID** and **Auth Token** on the dashboard
3. Go to Phone Numbers → Buy a Number (or use the trial number)
4. Copy your phone number (format: +1234567890)

### Step 3: Update Environment Variables

Open `.env.local` and update these values:

```env
# Change from 'mock' to 'twilio'
SMS_PROVIDER=twilio

# Replace with your actual Twilio credentials
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1234567890
```

### Step 4: Restart Development Server

```bash
# Stop the current server (Ctrl+C)
npm run dev
```

### Step 5: Test SMS Delivery

1. Go to http://localhost:3000/signin
2. Click "Phone" tab
3. Enter your phone number
4. Click "Send OTP"
5. Check your phone for the SMS message

## Twilio Trial Limitations

- **Trial accounts** can only send SMS to verified phone numbers
- To verify a phone number:
  1. Go to [Twilio Console](https://console.twilio.com/)
  2. Navigate to Phone Numbers → Verified Caller IDs
  3. Click "Add a new number"
  4. Enter your phone number and complete verification
- To send to any number, upgrade to a paid account (pay-as-you-go)

## Cost Estimation

- **SMS Cost**: ~$0.0079 per message in India
- **Phone Number**: ~$1/month
- **Example**: 1000 OTPs = ~$8 + $1/month

## Alternative SMS Providers

If you prefer other providers, update [lib/sms-service.ts](lib/sms-service.ts):

### Supported Providers

- **Twilio** (current implementation)
- **AWS SNS** (needs implementation)
- **Firebase Cloud Messaging** (needs implementation)
- **MSG91** (India-specific, needs implementation)
- **Kaleyra** (India-specific, needs implementation)

## Development Testing Without Real SMS

If you want to test locally without Twilio:

### Option 1: Mock Mode (Current)

- Keep `SMS_PROVIDER=mock`
- OTP is generated and stored in database
- **Important**: Since security fix, OTP is NOT shown in console
- Use a test OTP in your code for development

### Option 2: Test Phone Numbers

- Use Twilio's trial account
- Verify your phone number in Twilio Console
- Keep `SMS_PROVIDER=twilio`
- SMS will be sent only to verified numbers

### Option 3: Development UI (Recommended)

Consider creating a development-only endpoint that returns OTP for testing:

```typescript
// app/api/dev/get-otp/route.ts (create this file)
import { NextResponse } from "next/server";
import { getOtpForPhone } from "@/lib/otp-service";

export async function POST(req: Request) {
  // ONLY allow in development mode
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 },
    );
  }

  const { phone } = await req.json();
  const otpData = await getOtpForPhone(phone);

  return NextResponse.json({
    otp: otpData?.otp, // Return hashed OTP (not plain text)
    expiresAt: otpData?.expiresAt,
  });
}
```

## Security Best Practices ✅

### ✅ Implemented

- [x] OTP never logged to console
- [x] OTP hashed in database (bcrypt)
- [x] OTP expires after 5 minutes
- [x] Rate limiting on OTP requests (1 per 60 seconds)
- [x] Max 3 verification attempts per OTP
- [x] Phone numbers partially masked in logs

### ⚠️ Additional Recommendations

- [ ] Add IP-based rate limiting
- [ ] Implement CAPTCHA on OTP request
- [ ] Monitor for suspicious patterns (same phone, multiple attempts)
- [ ] Set up SMS provider webhooks for delivery tracking
- [ ] Implement SMS cost alerts in Twilio dashboard

## Troubleshooting

### Issue: SMS not received

**Check:**

1. Is `SMS_PROVIDER=twilio` in `.env.local`?
2. Are Twilio credentials correct?
3. Is phone number in E.164 format (+1234567890)?
4. (Trial) Is the phone number verified in Twilio Console?
5. Check Twilio dashboard logs for delivery status

### Issue: "Invalid credentials" error

**Solution:**

- Verify Account SID starts with "AC"
- Regenerate Auth Token from Twilio Console
- Ensure no extra spaces in `.env.local`
- Restart development server after changes

### Issue: "From number not verified" error

**Solution (Trial accounts):**

- Go to Phone Numbers → Verified Caller IDs
- Add and verify your Twilio phone number
- Or upgrade to paid account

### Issue: OTP expired immediately

**Check:**

- Server time is correct
- Database timezone settings
- OTP expiry is 5 minutes (check [lib/otp-service.ts](lib/otp-service.ts))

## Support

- Twilio Support: https://support.twilio.com/
- Twilio Documentation: https://www.twilio.com/docs/sms
- CityScroll Issues: File a GitHub issue

## Security Incident Response

If OTP was previously logged and you're concerned about security:

1. ✅ Security fix already applied (OTP logging removed)
2. Rotate any exposed OTPs (they expire in 5 minutes anyway)
3. Review application logs for any suspicious activity
4. Consider implementing additional monitoring
5. Audit all console.log statements in authentication code

---

**Last Updated**: Security fix applied - OTP logging completely removed
**Status**: ✅ Secure | ⚠️ Needs Twilio configuration for production use
