import type { Request, Response } from 'express';
import { sendTestEmail } from '../../../../services/smtp.service.js';
import { logger } from '../../../../config/logger.js';

function requestedRecipient(body: { to?: unknown; email?: unknown } | undefined): string {
  if (typeof body?.to === 'string') return body.to.trim().toLowerCase();
  return typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
}

export const infrastructureSettingsController = {
  testSmtp: async (req: Request, res: Response) => {
    const own = req.user?.email?.trim().toLowerCase();
    const requested = requestedRecipient(req.body);
    if (!own || own.endsWith('@phone.hrmsystem.local')) return res.status(400).json({ message: 'Your account has no email address to receive the test email.' });
    if (requested && requested !== own) return res.status(400).json({ message: 'Test emails can only be sent to your own email address.' });
    try {
      await sendTestEmail(own);
      return res.json({ ok: true, message: `Test email sent successfully to ${own}` });
    } catch (error) {
      logger.error('[SMTP Test]', (error as { message?: string })?.message || error);
      return res.status(502).json({ message: 'The mail server did not accept the test email. Check the SMTP settings.' });
    }
  },
};
