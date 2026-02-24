import { chmodSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { execSync } from 'node:child_process';
import type pino from 'pino';
import { collectMetrics, collectFullStatus } from './telemetry.js';

const DOMAIN_FILE = '/etc/shikigami/domain';
const OPENCLAW_CONFIG_DIR = '/home/shikigami/.openclaw';
const OPENCLAW_CONFIG_FILE = `${OPENCLAW_CONFIG_DIR}/openclaw.json`;
const WORKSPACE_DIR = '/home/shikigami/workspace';
const SOUL_MD_FILE = `${WORKSPACE_DIR}/SOUL.md`;
const BOOTSTRAP_MD_FILE = `${WORKSPACE_DIR}/BOOTSTRAP.md`;
const USER_MD_FILE = `${WORKSPACE_DIR}/USER.md`;
const OPENCLAW_ENV_DIR = '/etc/shikigami';
const OPENCLAW_ENV_FILE = `${OPENCLAW_ENV_DIR}/openclaw.env`;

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
   * Writes domain, OpenClaw config, SOUL.md, and LLM API keys as needed.
   * Restarts the OpenClaw systemd service when any OpenClaw-related files are written.
   */
  async handleConfigure(
    commandId: string,
    config: Record<string, unknown>,
  ): Promise<{ ok: boolean; error?: string }> {
    this.logger.info({ commandId, config }, 'Handling configure command');

    try {
      // Existing: write domain file
      if (typeof config.domain === 'string') {
        mkdirSync(dirname(DOMAIN_FILE), { recursive: true });
        writeFileSync(DOMAIN_FILE, config.domain, 'utf-8');
        this.logger.info(
          { domain: config.domain },
          'Domain written to %s',
          DOMAIN_FILE,
        );
      }

      let openclawChanged = false;

      // Write openclaw.json if provided
      if (
        config.openclawConfig != null &&
        typeof config.openclawConfig === 'object'
      ) {
        mkdirSync(OPENCLAW_CONFIG_DIR, { recursive: true });
        writeFileSync(
          OPENCLAW_CONFIG_FILE,
          JSON.stringify(config.openclawConfig, null, 2),
          'utf-8',
        );
        this.logger.info('OpenClaw config written to %s', OPENCLAW_CONFIG_FILE);
        openclawChanged = true;
      }

      // Write SOUL.md if provided
      if (typeof config.soulMd === 'string') {
        mkdirSync(WORKSPACE_DIR, { recursive: true });
        writeFileSync(SOUL_MD_FILE, config.soulMd, 'utf-8');
        this.logger.info('SOUL.md written to %s', SOUL_MD_FILE);
        openclawChanged = true;
      }

      // Write BOOTSTRAP.md if provided (first-run onboarding script)
      if (typeof config.bootstrapMd === 'string') {
        mkdirSync(WORKSPACE_DIR, { recursive: true });
        writeFileSync(BOOTSTRAP_MD_FILE, config.bootstrapMd, 'utf-8');
        this.logger.info('BOOTSTRAP.md written to %s', BOOTSTRAP_MD_FILE);
        openclawChanged = true;
      }

      // Write USER.md if provided (empty scaffold for agent to populate)
      if (typeof config.userMd === 'string') {
        mkdirSync(WORKSPACE_DIR, { recursive: true });
        writeFileSync(USER_MD_FILE, config.userMd, 'utf-8');
        this.logger.info('USER.md written to %s', USER_MD_FILE);
        openclawChanged = true;
      }

      // Write LLM API keys to openclaw.env if provided (SECR-05: isolated from LLM context)
      if (
        config.llmKeys != null &&
        typeof config.llmKeys === 'object'
      ) {
        const keys = config.llmKeys as Record<string, string>;
        const envContent = Object.entries(keys)
          .map(([key, value]) => `${key}=${value}`)
          .join('\n') + '\n';

        mkdirSync(OPENCLAW_ENV_DIR, { recursive: true });
        writeFileSync(OPENCLAW_ENV_FILE, envContent, { mode: 0o600 });
        chmodSync(OPENCLAW_ENV_FILE, 0o600);
        this.logger.info(
          { keyCount: Object.keys(keys).length },
          'LLM keys written to %s (mode 0600)',
          OPENCLAW_ENV_FILE,
        );
        openclawChanged = true;
      }

      // Restart OpenClaw if any config files were written
      if (openclawChanged) {
        try {
          execSync('systemctl restart openclaw');
          this.logger.info('OpenClaw service restarted');
        } catch (restartError) {
          const restartMsg =
            restartError instanceof Error
              ? restartError.message
              : 'Unknown restart error';
          this.logger.warn(
            { error: restartMsg },
            'OpenClaw restart failed -- service may not be fully ready',
          );
        }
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
