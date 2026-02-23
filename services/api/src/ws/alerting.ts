import pino from 'pino';

const logger = pino({ name: 'alerting' });

/**
 * Configuration for operator alerting.
 */
export interface AlertConfig {
  webhookUrl?: string;
}

/**
 * Alert event payload for operator notifications.
 */
interface AlertEvent {
  type: 'disconnect';
  serverId: string;
  ipv4?: string;
  lastHeartbeat?: Date;
}

/**
 * Alert the operator about a VPS event via configurable webhook.
 *
 * This is a minimal alerting stub. The webhook URL can point to an
 * email/Telegram integration service (e.g., ntfy.sh, Pipedream).
 * Full email/Telegram integration is not implemented in Phase 1.
 *
 * Alerting failures are logged but never thrown -- they must not
 * crash the WebSocket handler.
 */
export async function alertOperator(event: AlertEvent): Promise<void> {
  const webhookUrl = process.env.ALERT_WEBHOOK_URL;

  if (!webhookUrl) {
    logger.warn(
      { event },
      'ALERT_WEBHOOK_URL not set -- operator alert skipped',
    );
    return;
  }

  try {
    const payload = {
      event: `vps_${event.type}`,
      serverId: event.serverId,
      ipv4: event.ipv4 ?? null,
      lastHeartbeat: event.lastHeartbeat?.toISOString() ?? null,
      timestamp: new Date().toISOString(),
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      logger.error(
        { status: response.status, webhookUrl },
        'Alert webhook returned non-OK status',
      );
    } else {
      logger.info(
        { serverId: event.serverId, type: event.type },
        'Operator alert sent successfully',
      );
    }
  } catch (error) {
    logger.error(
      { error, webhookUrl },
      'Failed to send operator alert -- alerting failure will not crash handler',
    );
  }
}
