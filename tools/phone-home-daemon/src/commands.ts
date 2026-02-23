import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { execSync } from 'node:child_process';
import type pino from 'pino';
import { collectMetrics, collectFullStatus } from './telemetry.js';

const DOMAIN_FILE = '/etc/shikigami/domain';

/**
 * Handles commands received from the central API over WebSocket.
 * Each handler returns data suitable for a command_result DaemonMessage.
 */
export class CommandHandler {
  private logger: pino.Logger;

  constructor(logger: pino.Logger) {
    this.logger = logger.child({ component: 'commands' });
  }

  /**
   * Handle a configure command.
   * Writes domain to /etc/shikigami/domain and logs other config values.
   * More sophisticated handling will be added in Phase 2.
   */
  async handleConfigure(
    commandId: string,
    config: Record<string, unknown>,
  ): Promise<{ ok: boolean; error?: string }> {
    this.logger.info({ commandId, config }, 'Handling configure command');

    try {
      if (typeof config.domain === 'string') {
        mkdirSync(dirname(DOMAIN_FILE), { recursive: true });
        writeFileSync(DOMAIN_FILE, config.domain, 'utf-8');
        this.logger.info(
          { domain: config.domain },
          'Domain written to %s',
          DOMAIN_FILE,
        );
      }

      return { ok: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error({ commandId, error: message }, 'Configure failed');
      return { ok: false, error: message };
    }
  }

  /**
   * Handle a health_check command.
   * Collects metrics and service status and returns combined report.
   */
  async handleHealthCheck(
    commandId: string,
  ): Promise<{ ok: boolean; data: object }> {
    this.logger.info({ commandId }, 'Handling health_check command');

    const metrics = collectMetrics();
    const status = await collectFullStatus();

    return {
      ok: true,
      data: { metrics, status },
    };
  }

  /**
   * Handle an update command.
   * For v1, logs the update request. Actual package update logic deferred.
   */
  async handleUpdate(
    commandId: string,
    packages: string[],
  ): Promise<{ ok: boolean; error?: string }> {
    this.logger.info({ commandId, packages }, 'Handling update command (v1: logging only)');

    // Actual update logic deferred to later phase
    return { ok: true };
  }

  /**
   * Handle an update_ssh_keys command.
   * Replaces authorized_keys for the shikigami user with the provided keys.
   */
  async handleUpdateSshKeys(
    commandId: string,
    keys: string[],
  ): Promise<{ ok: boolean; error?: string }> {
    this.logger.info({ commandId, keyCount: keys.length }, 'Handling update_ssh_keys command');

    const sshDir = '/home/shikigami/.ssh';
    const authKeysPath = `${sshDir}/authorized_keys`;

    try {
      mkdirSync(sshDir, { recursive: true });
      writeFileSync(authKeysPath, keys.join('\n') + '\n', { mode: 0o600 });
      execSync(`chown -R shikigami:shikigami ${sshDir}`);
      execSync(`chmod 700 ${sshDir}`);

      this.logger.info({ keyCount: keys.length }, 'SSH authorized_keys updated');
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error({ commandId, error: message }, 'update_ssh_keys failed');
      return { ok: false, error: message };
    }
  }

  /**
   * Handle a shutdown command.
   * Logs the reason and exits the process.
   */
  async handleShutdown(commandId: string, reason: string): Promise<void> {
    this.logger.warn({ commandId, reason }, 'Shutdown requested');
    process.exit(0);
  }
}
