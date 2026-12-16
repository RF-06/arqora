function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBaseLayout(params: {
  previewText: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 24px 0;">
          <tr>
            <td style="background:#D45D2A;border-radius:10px;">
              <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:13px 26px;color:#FAF8F2;text-decoration:none;font-weight:600;font-size:14px;letter-spacing:0.02em;">
                ${escapeHtml(params.ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F0E6;color:#333B35;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.previewText)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#FAF8F2;border:1px solid #DFD8C8;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:26px 32px;background:#333B35;color:#FAF8F2;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:19px;font-weight:700;letter-spacing:0.14em;">ArqoRa</td>
                  <td align="right" style="font-size:11px;color:#EB8F5E;letter-spacing:0.12em;text-transform:uppercase;">Spatial Studio</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:23px;line-height:1.3;color:#333B35;font-weight:600;">
                ${escapeHtml(params.heading)}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#475049;">
                ${params.bodyHtml}
              </div>
              ${ctaBlock}
              ${
                params.ctaUrl
                  ? `<p style="margin:0;font-size:12px;color:#6E776F;word-break:break-all;">Or open this direct link:<br /><a href="${escapeHtml(params.ctaUrl)}" style="color:#687D68;">${escapeHtml(params.ctaUrl)}</a></p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background:#F0EAE0;border-top:1px solid #DFD8C8;font-size:12px;color:#6E776F;line-height:1.5;">
              ${params.footerNote ? escapeHtml(params.footerNote) : 'Sent by ARQORA Spatial Planning Studio. Manage notification preferences anytime in Account Settings.'}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function buildVerificationEmail(params: {
  displayName: string;
  verifyUrl: string;
  expiresHours: number;
}): RenderedEmail {
  const subject = 'Verify your ARQORA email address';
  const html = renderBaseLayout({
    previewText: 'Confirm your email address to activate full ARQORA studio access.',
    heading: `Verify your email, ${params.displayName}`,
    bodyHtml: `<p style="margin:0 0 12px 0;">Welcome to ARQORA. Confirm your email address to verify your studio account and unlock project sharing.</p>
               <p style="margin:0;">This verification link expires in <strong>${params.expiresHours} hours</strong> and can only be used once.</p>`,
    ctaLabel: 'Verify Email Address',
    ctaUrl: params.verifyUrl,
  });
  const text = `Verify your ARQORA email address\n\nHi ${params.displayName},\n\nConfirm your email to activate your ARQORA account:\n${params.verifyUrl}\n\nThis link expires in ${params.expiresHours} hours.`;
  return { subject, html, text };
}

export function buildWelcomeEmail(params: {
  displayName: string;
  dashboardUrl: string;
}): RenderedEmail {
  const subject = 'Welcome to ARQORA — Your spatial studio is ready';
  const html = renderBaseLayout({
    previewText: 'Start drafting rooms in 2D and visualizing them in real-time 3D.',
    heading: `Welcome to ARQORA, ${params.displayName}`,
    bodyHtml: `<p style="margin:0 0 12px 0;">Your account is set up. You can now configure accurate room dimensions, arrange customizable furniture, inspect layouts in real-time 3D, and check spatial clearances.</p>
               <p style="margin:0;">Visit your studio dashboard to start your first room plan.</p>`,
    ctaLabel: 'Open Studio Dashboard',
    ctaUrl: params.dashboardUrl,
  });
  const text = `Welcome to ARQORA, ${params.displayName}!\n\nYour spatial studio is ready. Open your dashboard:\n${params.dashboardUrl}`;
  return { subject, html, text };
}

export function buildPasswordResetEmail(params: {
  displayName: string;
  resetUrl: string;
  expiresMinutes: number;
}): RenderedEmail {
  const subject = 'Reset your ARQORA password';
  const html = renderBaseLayout({
    previewText: 'A password reset was requested for your ARQORA account.',
    heading: 'Reset your password',
    bodyHtml: `<p style="margin:0 0 12px 0;">Hi ${escapeHtml(params.displayName)}, we received a request to reset your ARQORA password.</p>
               <p style="margin:0;">This secure link expires in <strong>${params.expiresMinutes} minutes</strong>. If you did not request this, you can safely ignore this email.</p>`,
    ctaLabel: 'Choose a New Password',
    ctaUrl: params.resetUrl,
    footerNote: 'Security notice from ARQORA. Never share your password reset link with anyone.',
  });
  const text = `Reset your ARQORA password\n\nHi ${params.displayName},\n\nUse this single-use link within ${params.expiresMinutes} minutes:\n${params.resetUrl}\n\nIf you did not request a reset, ignore this email.`;
  return { subject, html, text };
}

export function buildProjectInvitationEmail(params: {
  senderName: string;
  projectName: string;
  shareUrl: string;
  personalMessage?: string;
  expiresAtLabel: string;
}): RenderedEmail {
  const subject = `${params.senderName} invited you to view "${params.projectName}" on ARQORA`;
  const msgHtml = params.personalMessage
    ? `<blockquote style="margin:16px 0;padding:12px 16px;background:#F5F0E6;border-left:3px solid #CC6B3D;border-radius:6px;font-style:italic;color:#333B35;">"${escapeHtml(params.personalMessage)}"</blockquote>`
    : '';
  const html = renderBaseLayout({
    previewText: `${params.senderName} shared "${params.projectName}" with you on ARQORA.`,
    heading: `${params.senderName} shared "${params.projectName}"`,
    bodyHtml: `<p style="margin:0 0 12px 0;"><strong>${escapeHtml(params.senderName)}</strong> invited you to explore their 2D floor plan and 3D room design on ARQORA.</p>
               ${msgHtml}
               <p style="margin:0 0 8px 0;"><strong>Access level:</strong> View-only (you can inspect the layout in 2D and 3D without altering the original project).</p>
               <p style="margin:0;"><strong>Link expiration:</strong> ${escapeHtml(params.expiresAtLabel)}.</p>`,
    ctaLabel: 'View Shared Room',
    ctaUrl: params.shareUrl,
  });
  const text = `${params.senderName} invited you to view "${params.projectName}" on ARQORA.\n\n${params.personalMessage ? `Personal note: "${params.personalMessage}"\n\n` : ''}Access level: View-only.\nExpires: ${params.expiresAtLabel}\n\nView Shared Room:\n${params.shareUrl}`;
  return { subject, html, text };
}

export function buildSecurityAlertEmail(params: {
  displayName: string;
  eventTitle: string;
  eventDetail: string;
  settingsUrl: string;
}): RenderedEmail {
  const subject = `ARQORA Security Notice: ${params.eventTitle}`;
  const html = renderBaseLayout({
    previewText: params.eventDetail,
    heading: params.eventTitle,
    bodyHtml: `<p style="margin:0 0 12px 0;">Hi ${escapeHtml(params.displayName)},</p>
               <p style="margin:0 0 12px 0;">${escapeHtml(params.eventDetail)}</p>
               <p style="margin:0;">If this wasn't you, review your security settings immediately.</p>`,
    ctaLabel: 'Review Account Security',
    ctaUrl: params.settingsUrl,
    footerNote: 'Mandatory account security notice from ARQORA.',
  });
  const text = `ARQORA Security Notice: ${params.eventTitle}\n\nHi ${params.displayName},\n\n${params.eventDetail}\n\nManage security: ${params.settingsUrl}`;
  return { subject, html, text };
}

export function buildContactConfirmationEmail(params: {
  name: string;
  topic: string;
  subject?: string;
  message: string;
}): RenderedEmail {
  const subjectLine = params.subject?.trim()
    ? `We received your message: ${params.subject.trim()} — Arqora Support`
    : 'We received your message — Arqora Support';
  const html = renderBaseLayout({
    previewText: 'Thank you for reaching out to the Arqora team.',
    heading: 'We received your message',
    bodyHtml: `<p style="margin:0 0 12px 0;">Hi ${escapeHtml(params.name)}, our team has received your <strong>${escapeHtml(params.topic)}</strong> inquiry.</p>
               ${params.subject ? `<p style="margin:0 0 8px 0;"><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>` : ''}
               <div style="margin:16px 0;padding:14px;background:#F5F0E6;border-radius:8px;font-size:13px;color:#475049;white-space:pre-line;">${escapeHtml(params.message)}</div>
               <p style="margin:0;">A team member will respond directly to your email address.</p>`,
  });
  const text = `We received your message, ${params.name}.\n\nTopic: ${params.topic}${params.subject ? `\nSubject: ${params.subject}` : ''}\nMessage:\n${params.message}`;
  return { subject: subjectLine, html, text };
}

export function buildContactTeamAlertEmail(params: {
  submissionId: string;
  senderName: string;
  senderEmail: string;
  topic: string;
  subject?: string;
  message: string;
}): RenderedEmail {
  const cleanSubject = params.subject?.trim() || `${params.topic} inquiry`;
  const subject = `New ARQORA Support Request: ${cleanSubject}`;
  const html = renderBaseLayout({
    previewText: `New support request from ${params.senderName} (${params.senderEmail}).`,
    heading: `New ARQORA Support Request`,
    bodyHtml: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px 0;background:#F5F0E6;border-radius:10px;padding:14px;font-size:13px;color:#333B35;">
                 <tr><td style="padding:3px 0;"><strong>From:</strong> ${escapeHtml(params.senderName)} &lt;${escapeHtml(params.senderEmail)}&gt;</td></tr>
                 <tr><td style="padding:3px 0;"><strong>Topic:</strong> ${escapeHtml(params.topic)}</td></tr>
                 <tr><td style="padding:3px 0;"><strong>Subject:</strong> ${escapeHtml(cleanSubject)}</td></tr>
                 <tr><td style="padding:3px 0;"><strong>Reference:</strong> ${escapeHtml(params.submissionId)}</td></tr>
               </table>
               <div style="margin:0 0 14px 0;padding:16px;background:#FFFFFF;border:1px solid #DFD8C8;border-radius:10px;font-size:14px;line-height:1.6;color:#333B35;white-space:pre-line;">${escapeHtml(params.message)}</div>
               <p style="margin:0;font-size:13px;color:#4F6A52;">Reply directly to this email to respond to <strong>${escapeHtml(params.senderEmail)}</strong>.</p>`,
    footerNote: `Arqora Support Dispatch · Reference ${params.submissionId}`,
  });
  const text = `New Arqora Support Inquiry\nReference: ${params.submissionId}\nFrom: ${params.senderName} <${params.senderEmail}>\nTopic: ${params.topic}\nSubject: ${cleanSubject}\n\nMessage:\n${params.message}\n\nReply directly to ${params.senderEmail}.`;
  return { subject, html, text };
}
