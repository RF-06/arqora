import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { contactFormSchema } from '@/lib/validation';
import { getSupportTeamEmails, sendTransactionalEmail } from '@/services/email/mailer';
import {
  buildContactConfirmationEmail,
  buildContactTeamAlertEmail,
} from '@/services/email/templates';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`contact:${ip}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rate.retryAfterSec} seconds before sending another message.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);

  // Allow safe retry of a previously saved inquiry whose email dispatch failed
  const retryId =
    typeof body?.retrySubmissionId === 'string' && body.retrySubmissionId.trim()
      ? body.retrySubmissionId.trim()
      : null;

  let submission: {
    id: string;
    name: string;
    email: string;
    topic: string;
    message: string;
    status: string;
  } | null = null;
  let subjectForEmail = '';
  let bodyForEmail = '';

  if (retryId) {
    const existing = await prisma.contactSubmission.findUnique({ where: { id: retryId } });
    if (!existing) {
      return NextResponse.json({ error: 'Support reference not found.' }, { status: 404 });
    }
    if (existing.status === 'DELIVERED') {
      return NextResponse.json(
        { submissionId: existing.id, delivered: true },
        { status: 200 }
      );
    }
    submission = existing;
    const match = existing.message.match(/^\[Subject:\s*(.+?)\]\n\n([\s\S]*)$/);
    subjectForEmail = match ? match[1] : '';
    bodyForEmail = match ? match[2] : existing.message;
  } else {
    const parsed = contactFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Please review your message fields.' },
        { status: 400 }
      );
    }

    const { name, email, topic, subject, message } = parsed.data;
    subjectForEmail = subject ?? '';
    bodyForEmail = message;
    const fullMessage = subject ? `[Subject: ${subject}]\n\n${message}` : message;

    // Duplicate submission guard (only blocks already-delivered duplicates within 2 minutes)
    const duplicate = await prisma.contactSubmission.findFirst({
      where: {
        email,
        message: fullMessage,
        status: 'DELIVERED',
        createdAt: { gte: new Date(Date.now() - 2 * 60 * 1000) },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: 'This message was already submitted a moment ago.' },
        { status: 409 }
      );
    }

    submission = await prisma.contactSubmission.create({
      data: {
        name,
        email,
        topic,
        message: fullMessage,
        ipAddress: ip,
        status: 'RECEIVED',
      },
    });
  }

  // Deliver to all configured ARQORA team members (server-side only; Reply-To = sender email).
  // The sender's email is used strictly as Reply-To so a nonexistent customer address never blocks team delivery.
  const teamRecipients = getSupportTeamEmails();
  const teamDelivery = await sendTransactionalEmail({
    to: teamRecipients,
    replyTo: submission.email,
    template: 'contact_team_alert',
    rendered: buildContactTeamAlertEmail({
      submissionId: submission.id,
      senderName: submission.name,
      senderEmail: submission.email,
      topic: submission.topic,
      subject: subjectForEmail,
      message: bodyForEmail,
    }),
  });

  // Only confirm submission success when the email provider actually accepted the team dispatch.
  if (teamDelivery.status !== 'SENT') {
    await prisma.contactSubmission.update({
      where: { id: submission.id },
      data: { status: 'DELIVERY_FAILED' },
    });

    console.error('[ARQORA Support Email] Dispatch not accepted by external provider', {
      submissionId: submission.id,
      status: teamDelivery.status,
      mode: teamDelivery.deliveryMode,
      error: teamDelivery.errorMessage ?? 'External email provider is not configured',
    });

    return NextResponse.json(
      {
        submissionId: submission.id,
        delivered: false,
        error:
          'Your inquiry has been recorded, but we could not deliver it to our support team right now. Please try again in a moment.',
      },
      { status: 503 }
    );
  }

  await prisma.contactSubmission.update({
    where: { id: submission.id },
    data: { status: 'DELIVERED' },
  });

  // Best-effort confirmation copy to the customer; never fail the request if the customer's address bounces
  try {
    await sendTransactionalEmail({
      to: submission.email,
      template: 'contact_support',
      rendered: buildContactConfirmationEmail({
        name: submission.name,
        topic: submission.topic,
        subject: subjectForEmail,
        message: bodyForEmail,
      }),
    });
  } catch (err) {
    console.warn('[ARQORA Support Email] Customer confirmation receipt skipped:', err);
  }

  return NextResponse.json(
    {
      submissionId: submission.id,
      delivered: true,
    },
    { status: 201 }
  );
}
