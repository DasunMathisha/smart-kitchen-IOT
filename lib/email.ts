import nodemailer, { type Transporter } from "nodemailer";

export interface DangerAlertEmailParams {
  to: string;
  nodeName: string;
  nodeId: string;
  sensorType: string;
  currentReading: string;
  recommendedAction: string;
  timestamp: Date;
  isTest?: boolean;
}

declare global {
  var mailTransporter: Transporter | undefined;
}

function getGmailTransporter(): Transporter {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim();

  if (!user || !pass) {
    throw new Error(
      "EMAIL_USER and EMAIL_PASS must be configured in .env.local to send email alerts."
    );
  }

  if (!globalThis.mailTransporter) {
    globalThis.mailTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user,
        pass,
      },
    });
  }

  return globalThis.mailTransporter;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildAlertHtml(params: DangerAlertEmailParams): string {
  const formattedTime = params.timestamp.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
  });

  const badgeText = params.isTest
    ? "TEST EMAIL VERIFICATION"
    : "IMMEDIATE ACTION REQUIRED";

  const headerTitle = params.isTest
    ? `Test Alert — ${escapeHtml(params.nodeName)}`
    : `Danger Alert: ${escapeHtml(params.sensorType)} Detected!`;

  return `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:24px;background-color:#0f172a;font-family:Arial,Helvetica,sans-serif;color:#f1f5f9;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px;margin:0 auto;background-color:#1e293b;border:1px solid #334155;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background-color:#dc2626;padding:24px 28px;text-align:left;">
          <div style="display:inline-block;background-color:rgba(0,0,0,0.25);color:#fee2e2;font-size:11px;font-weight:700;letter-spacing:1px;padding:4px 10px;border-radius:999px;margin-bottom:10px;">
            ${badgeText}
          </div>
          <h1 style="margin:0;font-size:22px;line-height:1.3;color:#ffffff;">
            ${headerTitle}
          </h1>
          <p style="margin:6px 0 0;font-size:13px;color:#fecaca;">
            Smart Commercial Kitchen Monitor
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;">
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:13px;color:#94a3b8;width:155px;">
                Kitchen / Node
              </td>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:14px;font-weight:700;color:#ffffff;">
                ${escapeHtml(params.nodeName)} <span style="font-weight:400;color:#94a3b8;font-size:12px;">(${escapeHtml(params.nodeId)})</span>
              </td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:13px;color:#94a3b8;">
                Sensor Type
              </td>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:14px;font-weight:700;color:#fca5a5;">
                ${escapeHtml(params.sensorType)}
              </td>
            </tr>
            <tr>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:13px;color:#94a3b8;">
                Current Reading
              </td>
              <td style="padding:10px 0;border-bottom:1px solid #334155;font-size:15px;font-weight:700;font-family:monospace;color:#ffffff;">
                ${escapeHtml(params.currentReading)}
              </td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-size:13px;color:#94a3b8;">
                Timestamp
              </td>
              <td style="padding:10px 0;font-size:13px;color:#cbd5e1;">
                ${escapeHtml(formattedTime)}
              </td>
            </tr>
          </table>

          <div style="margin-top:20px;padding:16px;background-color:#450a0a;border:1px solid #b91c1c;border-radius:12px;">
            <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:#fca5a5;">
              Recommended Action
            </p>
            <p style="margin:0;font-size:14px;line-height:1.5;font-weight:600;color:#fee2e2;">
              ${escapeHtml(params.recommendedAction)}
            </p>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 28px;background-color:#0f172a;font-size:11px;color:#64748b;text-align:center;">
          Sent automatically by Smart Commercial Kitchen Monitor • Automated 3-minute per-sensor alert cooldown active.
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();
}

export async function sendDangerAlertEmail(
  params: DangerAlertEmailParams
): Promise<void> {
  const transporter = getGmailTransporter();
  const fromEmail = process.env.EMAIL_USER?.trim();

  const subjectPrefix = params.isTest ? "[TEST ALERT]" : "[DANGER ALERT]";
  const subject = `${subjectPrefix} ${params.sensorType} in ${params.nodeName} (${params.currentReading})`;

  await transporter.sendMail({
    from: `"Smart Kitchen Monitor" <${fromEmail}>`,
    to: params.to,
    subject,
    html: buildAlertHtml(params),
  });
}
