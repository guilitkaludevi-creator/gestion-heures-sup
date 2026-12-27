import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import nodemailer from 'nodemailer';

initializeApp();
const db = getFirestore('heures-sup-db');

const runtimeMetrics = {
  startedAt: new Date().toISOString(),
  mailProcessed: 0,
  mailSkippedDuplicate: 0,
  mailErrors: 0,
  mailRetries: 0,
};

function logStructured(level: 'info' | 'warn' | 'error', event: string, data: Record<string, unknown> = {}) {
  const payload = {
    ts: new Date().toISOString(),
    service: 'heures-sup-functions',
    event,
    ...data,
  };
  if (level === 'error') logger.error(event, payload);
  else if (level === 'warn') logger.warn(event, payload);
  else logger.info(event, payload);
}

async function withRetryBackoff<T>(fn: () => Promise<T>, label: string, retries = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === retries) break;
      runtimeMetrics.mailRetries += 1;
      const delayMs = Math.pow(2, attempt - 1) * 500 + Math.floor(Math.random() * 250);
      logStructured('warn', 'retry_backoff', {
        label,
        attempt,
        delayMs,
        error: err instanceof Error ? err.message : String(err),
      });
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

/**
 * Health check HTTP endpoint (Vidéo 11.19.42 — 7 fondamentaux backend).
 */
export const health = onRequest({ region: 'europe-west9', cors: false }, async (req, res) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  let firestoreOk = false;
  try {
    await db.collection('settings').doc('offerRules').get();
    firestoreOk = true;
  } catch (err) {
    logStructured('warn', 'health_firestore_warn', { error: err instanceof Error ? err.message : String(err) });
  }
  res.status(firestoreOk ? 200 : 503).json({
    status: firestoreOk ? 'ok' : 'degraded',
    service: 'heures-sup-functions',
    timestamp: new Date().toISOString(),
    checks: { firestore: firestoreOk ? 'ok' : 'unreachable' },
    metrics: { ...runtimeMetrics },
  });
});

/**
 * Cloud Function Firebase v2 : écoute les créations dans la collection `mail`
 * avec idempotence atomique, retry exponential backoff, logs & alertes structurés.
 */
export const sendQueuedMail = onDocumentCreated(
  {
    document: 'mail/{mailId}',
    database: 'heures-sup-db',
    region: 'europe-west9',
    secrets: ['SMTP_PASS'],
  },
  async (event) => {
    const started = Date.now();
    const snap = event.data;
    if (!snap) return;

    const mailId = event.params.mailId;
    const data = snap.data() as {
      to?: string[];
      message?: { subject?: string; text?: string; html?: string };
      deliveryState?: string;
    };

    // Validation stricte du payload
    if (!Array.isArray(data.to) || data.to.length === 0 || !data.message?.subject) {
      await snap.ref.update({ deliveryState: 'INVALID_PAYLOAD' });
      logStructured('warn', 'mail_invalid_payload', { mailId });
      return;
    }

    // Idempotence atomique : ne traiter que les mails en état QUEUED
    let claimed = false;
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(snap.ref);
      const curState = fresh.data()?.deliveryState;
      if (curState && curState !== 'QUEUED') {
        return;
      }
      tx.update(snap.ref, {
        deliveryState: 'SENDING',
        processingStartedAt: FieldValue.serverTimestamp(),
      });
      claimed = true;
    });

    if (!claimed) {
      runtimeMetrics.mailSkippedDuplicate += 1;
      logStructured('info', 'mail_duplicate_skipped', { mailId });
      return;
    }

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const port = Number(process.env.SMTP_PORT || 587);
    const from = process.env.SMTP_FROM || user || 'no-reply@fondation-sjd.fr';

    if (!host || !user || !pass) {
      await snap.ref.update({ deliveryState: 'QUEUED' });
      logStructured('warn', 'smtp_missing_config', { mailId });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      await withRetryBackoff(
        () =>
          transporter.sendMail({
            from,
            to: data.to!.join(', '),
            subject: data.message!.subject!,
            text: data.message!.text || '',
            html: data.message!.html || '',
          }),
        `smtp_send_${mailId}`
      );

      await snap.ref.update({
        deliveryState: 'SENT',
        sentAt: FieldValue.serverTimestamp(),
      });
      runtimeMetrics.mailProcessed += 1;
      logStructured('info', 'mail_sent', {
        mailId,
        recipientCount: data.to.length,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      runtimeMetrics.mailErrors += 1;
      const message = err instanceof Error ? err.message : String(err);
      logStructured('error', 'mail_send_failed', {
        severity: 'CRITICAL',
        alert: true,
        mailId,
        error: message,
        latencyMs: Date.now() - started,
      });
      await snap.ref.update({
        deliveryState: 'ERROR',
        errorMessage: message.slice(0, 500),
      });
    }
  }
);
