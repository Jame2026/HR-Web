import type { Request, Response } from 'express';
import { sendTestEmail, sendUserInviteEmail } from '../../../../services/smtp.service.js';

function errorMessage(error: unknown, fallback: string) { return (error as { message?: string })?.message || fallback; }

export const infrastructureSettingsController = {
  testSmtp: async (req: Request, res: Response) => {
    try {
      const recipient = req.body?.to || req.body?.email || req.user?.email;
      if (!recipient) return res.status(400).json({ message: 'Could not determine recipient email address. Please ensure your user has an email or provide one in the request.' });
      await sendTestEmail(recipient);
      return res.json({ ok: true, message: `Test email sent successfully to ${recipient}` });
    } catch (error) {
      console.error('[SMTP Test]', errorMessage(error, 'Failed to send test email.'));
      return res.status(500).json({ message: errorMessage(error, 'Failed to send test email.') });
    }
  },

  sendInvite: async (req: Request, res: Response) => {
    try {
      const { email, name, invite_link } = req.body;
      if (!email || !invite_link) return res.status(400).json({ message: 'Email and invite_link are required.' });
      await sendUserInviteEmail(email, name || email.split('@')[0], invite_link);
      return res.json({ ok: true, message: `Invitation email sent successfully to ${email}` });
    } catch (error) {
      console.error('[SMTP Invite]', errorMessage(error, 'Failed to send invitation email.'));
      return res.status(500).json({ message: errorMessage(error, 'Failed to send invitation email.') });
    }
  },
};
