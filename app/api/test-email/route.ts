import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Block in production — this is a dev/testing tool only
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    // Get email from query parameter
    const { searchParams } = new URL(request.url);
    const testEmail = searchParams.get("email");

    if (!testEmail) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Please provide an email query parameter. Example: /api/test-email?email=youraddress@example.com",
        },
        { status: 400 },
      );
    }

    // Check SMTP configuration
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return NextResponse.json({
        success: false,
        error: "SMTP credentials not configured in .env.local",
        details: {
          SMTP_USER: process.env.SMTP_USER ? "✓ Set" : "✗ Missing",
          SMTP_PASS: process.env.SMTP_PASS ? "✓ Set" : "✗ Missing",
          SMTP_HOST: process.env.SMTP_HOST || "smtp.gmail.com",
          SMTP_PORT: process.env.SMTP_PORT || "587",
        },
      });
    }

    // Create transporter with improved configuration
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: false, // use STARTTLS
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: false,
      },
      requireTLS: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
      debug: true, // Enable debug output
      logger: true, // Enable logger
    });

    // Verify connection
    console.log("🔍 [EMAIL TEST] Verifying SMTP connection...");
    await transporter.verify();
    console.log("✅ [EMAIL TEST] SMTP connection verified successfully");

    // Send test email
    console.log("📧 [EMAIL TEST] Sending test email to:", testEmail);
    const info = await transporter.sendMail({
      from: `"Zynkio Test" <${process.env.SMTP_USER}>`,
      to: testEmail,
      subject: "✅ Zynkio Email Test - Successful!",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                border-radius: 10px;
                text-align: center;
              }
              .content {
                background: #f9fafb;
                padding: 30px;
                margin-top: 20px;
                border-radius: 10px;
              }
              .success-box {
                background: #d1fae5;
                border-left: 4px solid #10b981;
                padding: 15px;
                margin: 20px 0;
                border-radius: 4px;
              }
              .info {
                background: white;
                padding: 15px;
                border-radius: 8px;
                margin: 15px 0;
              }
              .info-row {
                display: flex;
                justify-content: space-between;
                padding: 8px 0;
                border-bottom: 1px solid #e5e7eb;
              }
              .info-row:last-child {
                border-bottom: none;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>✅ Email Configuration Test</h1>
              <p>Your Zynkio email system is working!</p>
            </div>
            
            <div class="content">
              <div class="success-box">
                <strong>🎉 Success!</strong>
                <p style="margin: 10px 0 0 0;">This email was sent successfully from your Zynkio application.</p>
              </div>

              <h3>Configuration Details:</h3>
              <div class="info">
                <div class="info-row">
                  <span><strong>SMTP Host:</strong></span>
                  <span>${process.env.SMTP_HOST || "smtp.gmail.com"}</span>
                </div>
                <div class="info-row">
                  <span><strong>SMTP Port:</strong></span>
                  <span>${process.env.SMTP_PORT || "587"}</span>
                </div>
                <div class="info-row">
                  <span><strong>SMTP User:</strong></span>
                  <span>${process.env.SMTP_USER}</span>
                </div>
                <div class="info-row">
                  <span><strong>Test Time:</strong></span>
                  <span>${new Date().toLocaleString()}</span>
                </div>
              </div>

              <p><strong>What this means:</strong></p>
              <ul>
                <li>✅ SMTP credentials are correctly configured</li>
                <li>✅ Connection to email server is successful</li>
                <li>✅ Emails can be sent to external addresses</li>
                <li>✅ Your password reset and notification emails will work</li>
              </ul>

              <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                If you received this email, your Zynkio application is ready to send emails to users!
              </p>
            </div>
          </body>
        </html>
      `,
      text: `
Zynkio Email Test - Success!

This email was sent successfully from your Zynkio application.

Configuration Details:
- SMTP Host: ${process.env.SMTP_HOST || "smtp.gmail.com"}
- SMTP Port: ${process.env.SMTP_PORT || "587"}
- SMTP User: ${process.env.SMTP_USER}
- Test Time: ${new Date().toLocaleString()}

What this means:
✅ SMTP credentials are correctly configured
✅ Connection to email server is successful
✅ Emails can be sent to external addresses
✅ Your password reset and notification emails will work

If you received this email, your Zynkio application is ready to send emails to users!
      `,
    });

    console.log("✅ [EMAIL TEST] Email sent successfully");
    console.log("Message ID:", info.messageId);
    console.log("Response:", info.response);

    return NextResponse.json({
      success: true,
      message: "Test email sent successfully! Check your inbox.",
      details: {
        to: testEmail,
        from: process.env.SMTP_USER,
        messageId: info.messageId,
        response: info.response,
        smtpConfig: {
          host: process.env.SMTP_HOST || "smtp.gmail.com",
          port: process.env.SMTP_PORT || "587",
          user: process.env.SMTP_USER,
        },
      },
    });
  } catch (error: any) {
    console.error("❌ [EMAIL TEST] Error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to send test email",
        details: {
          ...(process.env.NODE_ENV !== ("production" as string) && { message: error.message }),
          code: error.code,
          command: error.command,
          response: error.response,
          responseCode: error.responseCode,
        },
        troubleshooting: {
          common_issues: [
            "Invalid App Password - regenerate in Google Account settings",
            "2-Step Verification not enabled on Google Account",
            "Wrong SMTP credentials in .env.local file",
            "Gmail blocking access - check security settings",
            "Network/firewall blocking SMTP port 587",
          ],
          steps_to_fix: [
            "1. Go to https://myaccount.google.com/security",
            "2. Enable 2-Step Verification if not already enabled",
            "3. Go to https://myaccount.google.com/apppasswords",
            "4. Create a new App Password (select 'Mail' and 'Other')",
            "5. Copy the 16-character password (no spaces)",
            "6. Update SMTP_PASS in .env.local with this password",
            "7. Restart your development server",
            "8. Try this test endpoint again",
          ],
        },
      },
      { status: 500 },
    );
  }
}
