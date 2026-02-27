import { Resend } from 'resend';

interface EmailConfig {
  apiKey: string;
  fromEmail: string;
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  private resend: Resend;
  private fromEmail: string;

  constructor(config: EmailConfig) {
    this.resend = new Resend(config.apiKey);
    this.fromEmail = config.fromEmail;
  }

  async sendEmail(options: SendEmailOptions): Promise<void> {
    await this.resend.emails.send({
      from: this.fromEmail,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
  }

  async sendWelcomeEmail(email: string, customerName: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Welcome to OpenClaw!',
      html: `
        <h1>Welcome to OpenClaw, ${customerName}!</h1>
        <p>Your OpenClaw bot is being provisioned. You'll receive another email once it's ready.</p>
        <p>In the meantime, you can access your dashboard at <a href="https://runclaw.ai/dashboard">runclaw.ai</a>.</p>
        <br>
        <p>Best regards,<br>The OpenClaw Team</p>
      `,
    });
  }

  async sendInstanceReadyEmail(
    email: string,
    customerName: string,
    dashboardUrl?: string
  ): Promise<void> {
    const dashboardLink = dashboardUrl
      ? `<a href="${dashboardUrl}">Open your AI Dashboard</a>`
      : `<a href="https://runclaw.ai/dashboard">runclaw.ai</a>`;

    await this.sendEmail({
      to: email,
      subject: 'Your OpenClaw bot is ready!',
      html: `
        <h1>Good news, ${customerName}!</h1>
        <p>Your OpenClaw bot has been provisioned and is ready to use.</p>
        <p>Access your dashboard: ${dashboardLink}</p>
        <br>
        <p>Best regards,<br>The OpenClaw Team</p>
      `,
    });
  }

  async sendInstanceErrorEmail(email: string, customerName: string, error: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Issue with your OpenClaw bot',
      html: `
        <h1>Hi ${customerName},</h1>
        <p>We encountered an issue while setting up your OpenClaw bot:</p>
        <p><em>${error}</em></p>
        <p>Our team has been notified and is working on resolving this. We'll update you as soon as possible.</p>
        <br>
        <p>Best regards,<br>The OpenClaw Team</p>
      `,
    });
  }

  async sendSubscriptionCanceledEmail(email: string, customerName: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Your OpenClaw subscription has been canceled',
      html: `
        <h1>Hi ${customerName},</h1>
        <p>Your OpenClaw subscription has been canceled. Your bot will remain active until the end of your current billing period.</p>
        <p>If you change your mind, you can reactivate your subscription at any time from your <a href="https://runclaw.ai/dashboard/billing">billing settings</a>.</p>
        <br>
        <p>We hope to see you again!<br>The OpenClaw Team</p>
      `,
    });
  }
}
