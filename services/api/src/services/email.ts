import { err, ok, type Result } from '@shikigami/types';
import { Resend } from 'resend';

let resendClient: Resend | null = null;

function getResend(apiKey: string): Resend {
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export interface WelcomeEmailConfig {
  apiKey: string;
  from: string;
  to: string;
  shikigamiName: string;
  subdomainUrl: string;
}

/**
 * Send a welcome email when provisioning completes successfully.
 * Includes the Shikigami name, subdomain URL, and a visit link.
 */
export async function sendWelcomeEmail(
  config: WelcomeEmailConfig,
): Promise<Result<{ emailId: string }>> {
  const { apiKey, from, to, shikigamiName, subdomainUrl } = config;

  if (!apiKey) {
    return err('EMAIL_CONFIG_MISSING', 'RESEND_API_KEY is not configured');
  }

  try {
    const resend = getResend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      subject: `${shikigamiName} is ready for you`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
          <h1 style="font-family: Georgia, serif; font-size: 24px; color: #1a1a1a;">Your Shikigami is alive</h1>
          <p style="font-size: 16px; color: #333; line-height: 1.5;">
            <strong>${shikigamiName}</strong> is ready and waiting for you at:
          </p>
          <p style="margin: 24px 0;">
            <a href="${subdomainUrl}" style="display: inline-block; padding: 12px 24px; background: #1a1a1a; color: #fff; text-decoration: none; border-radius: 6px; font-size: 16px;">
              Visit ${shikigamiName}
            </a>
          </p>
          <p style="font-size: 14px; color: #666;">
            ${subdomainUrl}
          </p>
        </div>
      `,
    });

    if (error) {
      return err('EMAIL_SEND_FAILED', error.message);
    }

    return ok({ emailId: data?.id ?? '' });
  } catch (e) {
    return err(
      'EMAIL_SEND_FAILED',
      `Failed to send welcome email: ${(e as Error).message}`,
    );
  }
}

export interface QueueNotificationEmailConfig {
  apiKey: string;
  from: string;
  to: string;
  shikigamiName: string;
}

/**
 * Send a queue notification email when no VPS is immediately available.
 * Tells the user their Shikigami is being prepared and they will be notified.
 */
export async function sendQueueNotificationEmail(
  config: QueueNotificationEmailConfig,
): Promise<Result<{ emailId: string }>> {
  const { apiKey, from, to, shikigamiName } = config;

  if (!apiKey) {
    return err('EMAIL_CONFIG_MISSING', 'RESEND_API_KEY is not configured');
  }

  try {
    const resend = getResend(apiKey);
    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      subject: `${shikigamiName} is being prepared`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
          <h1 style="font-family: Georgia, serif; font-size: 24px; color: #1a1a1a;">Almost there</h1>
          <p style="font-size: 16px; color: #333; line-height: 1.5;">
            <strong>${shikigamiName}</strong> is being set up on a dedicated server just for you.
            This usually takes a few minutes.
          </p>
          <p style="font-size: 16px; color: #333; line-height: 1.5;">
            We will send you another email with a link as soon as ${shikigamiName} is ready.
          </p>
          <p style="font-size: 14px; color: #666; margin-top: 24px;">
            No action needed on your part -- just sit tight.
          </p>
        </div>
      `,
    });

    if (error) {
      return err('EMAIL_SEND_FAILED', error.message);
    }

    return ok({ emailId: data?.id ?? '' });
  } catch (e) {
    return err(
      'EMAIL_SEND_FAILED',
      `Failed to send queue notification email: ${(e as Error).message}`,
    );
  }
}

/**
 * Reset the cached Resend client (for testing).
 */
export function resetEmailClient(): void {
  resendClient = null;
}
