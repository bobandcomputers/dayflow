import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const messages = {
  confirmation: {
    subject: 'Welcome to Dayflow — confirm your email',
    preview: 'Open your private planner and set your first goal for today.',
    heading: 'Welcome to Dayflow',
    body: 'Confirm your email to open your private planner. Start with one goal for today, then track your focus time and trades as you go.',
    action: 'Confirm email',
    note: 'If you didn’t create a Dayflow account, you can ignore this email.',
  },
  recovery: {
    subject: 'Reset your Dayflow password',
    preview: 'Use this one-time link to choose a new password.',
    heading: 'Reset your password',
    body: 'We received a request to reset your Dayflow password. Use this one-time link to choose a new one.',
    action: 'Reset password',
    note: 'If you didn’t request a reset, you can ignore this email. Your password will stay the same.',
  },
  email_change: {
    subject: 'Confirm your Dayflow email change',
    preview: 'Review the new email address for your Dayflow account.',
    heading: 'Confirm your email change',
    body: 'You asked to use this email address to sign in to Dayflow:<strong style="display:block;margin:6px 0 14px;color:#f5fcf8;word-break:break-all">{{ .NewEmail }}</strong>If you receive a confirmation at both addresses, follow the link in each email.',
    action: 'Confirm change',
    note: 'If you didn’t request this change, don’t confirm it. Reset your password directly in Dayflow.',
  },
};

// Keep the action as Supabase's complete URL, including the redirect for password recovery.
function layout(message: typeof messages[keyof typeof messages], origin: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${message.subject}</title>
  <style>
    @media only screen and (max-width:480px) {
      .frame { padding:16px 10px !important; }
      .content { padding:8px 22px 26px !important; }
      .brand { padding-left:22px !important; font-size:21px !important; }
      .mark { width:30px !important; height:30px !important; }
      .title { font-size:25px !important; line-height:31px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#061914">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${message.preview}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#061914">
    <tr><td align="center" class="frame" style="padding:40px 16px">
      <!--[if mso]><table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0e3027" style="max-width:560px;border:1px solid #275044;border-radius:24px;border-spacing:0">
        <tr><td>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed">
            <tr>
              <td width="52%" valign="middle" class="brand" style="padding:18px 0 18px 6.8%;font:bold 24px/36px 'Helvetica Neue',Arial,sans-serif;letter-spacing:-1px;color:#f5fcf8;white-space:nowrap">
                <img class="mark" src="${origin}/email/mark.png" width="34" height="34" alt="" style="vertical-align:middle;border:0;margin-right:7px">Dayflow
              </td>
              <td width="48%" align="right" valign="top"><img src="${origin}/email/orbit.png" alt="" width="268" style="display:block;width:100%;max-width:268px;height:auto;border:0;border-radius:0 23px 0 0"></td>
            </tr>
          </table>
        </td></tr>
        <tr><td class="content" style="padding:0 7% 34px;font-family:'Helvetica Neue',Arial,sans-serif;color:#f5fcf8;text-align:left">
          <h1 class="title" style="margin:0 0 14px;font-size:31px;line-height:38px;letter-spacing:-1px;font-weight:700">${message.heading}</h1>
          <p style="margin:0 0 26px;font-size:16px;line-height:25px;color:#d2e6de">${message.body}</p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr><td align="center" bgcolor="#a4f5ae" style="border-radius:28px;background-image:linear-gradient(110deg,#baff9c,#80e9ae);mso-padding-alt:14px 26px">
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 26px;font:bold 16px/22px 'Helvetica Neue',Arial,sans-serif;color:#092a1a;text-decoration:none;border-radius:28px">${message.action}</a>
            </td></tr>
          </table>
          <p style="margin:30px 0 0;padding-top:20px;border-top:1px solid #315449;color:#b3cdc2;font-size:14px;line-height:21px">${message.note}</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

export function authEmails(assetUrl?: string) {
  const url = assetUrl ? new URL(assetUrl) : null;
  if (url && url.protocol !== 'https:') throw new Error('Email images need a public HTTPS origin.');
  const origin = url?.origin ?? '{{ .SiteURL }}';
  return Object.entries(messages).map(([id, message]) => ({
    id, subject: message.subject, html: layout(message, origin),
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const directory = new URL('./generated/', import.meta.url);
  mkdirSync(directory, { recursive: true });
  for (const { id, subject, html } of authEmails(process.argv[2])) {
    writeFileSync(new URL(`${id}.html`, directory), html);
    console.log(`supabase/generated/${id}.html — Subject: ${subject}`);
  }
}
