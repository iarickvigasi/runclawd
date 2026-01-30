import { describe, it, expect, vi, beforeEach } from 'vitest';

import { EmailService } from '../../src/services/email.service.js';

// Mock Resend
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn().mockResolvedValue({ id: 'email_123' }),
    },
  })),
}));

describe('EmailService', () => {
  let service: EmailService;
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    service = new EmailService({
      apiKey: 're_test_key',
      fromEmail: 'noreply@clawdbot.com',
    });
    // Access the mock send function
    mockSend = (service as any).resend.emails.send;
  });

  describe('sendEmail', () => {
    it('calls Resend with correct parameters', async () => {
      await service.sendEmail({
        to: 'user@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
        text: 'Hello',
      });

      expect(mockSend).toHaveBeenCalledWith({
        from: 'noreply@clawdbot.com',
        to: 'user@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
        text: 'Hello',
      });
    });

    it('sends without text when not provided', async () => {
      await service.sendEmail({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      });

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          text: undefined,
        })
      );
    });
  });

  describe('sendWelcomeEmail', () => {
    it('sends welcome email with correct subject', async () => {
      await service.sendWelcomeEmail('user@example.com', 'John');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: 'Welcome to ClawdBot!',
        })
      );
    });

    it('includes customer name in HTML', async () => {
      await service.sendWelcomeEmail('user@example.com', 'John');

      const call = mockSend.mock.calls[0][0];
      expect(call.html).toContain('John');
    });

    it('includes dashboard link', async () => {
      await service.sendWelcomeEmail('user@example.com', 'John');

      const call = mockSend.mock.calls[0][0];
      expect(call.html).toContain('app.clawdbot.com');
    });
  });

  describe('sendInstanceReadyEmail', () => {
    it('sends with correct subject', async () => {
      await service.sendInstanceReadyEmail('user@example.com', 'John');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Your ClawdBot instance is ready!',
        })
      );
    });

    it('includes customer name and terminal link', async () => {
      await service.sendInstanceReadyEmail('user@example.com', 'John');

      const call = mockSend.mock.calls[0][0];
      expect(call.html).toContain('John');
      expect(call.html).toContain('terminal');
    });
  });

  describe('sendInstanceErrorEmail', () => {
    it('sends with correct subject', async () => {
      await service.sendInstanceErrorEmail('user@example.com', 'John', 'Server failed');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Issue with your ClawdBot instance',
        })
      );
    });

    it('includes error message in HTML', async () => {
      await service.sendInstanceErrorEmail('user@example.com', 'John', 'SSH connection timeout');

      const call = mockSend.mock.calls[0][0];
      expect(call.html).toContain('SSH connection timeout');
      expect(call.html).toContain('John');
    });
  });

  describe('sendSubscriptionCanceledEmail', () => {
    it('sends with correct subject', async () => {
      await service.sendSubscriptionCanceledEmail('user@example.com', 'John');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Your ClawdBot subscription has been canceled',
        })
      );
    });

    it('includes billing settings link', async () => {
      await service.sendSubscriptionCanceledEmail('user@example.com', 'John');

      const call = mockSend.mock.calls[0][0];
      expect(call.html).toContain('billing');
      expect(call.html).toContain('John');
    });
  });
});
