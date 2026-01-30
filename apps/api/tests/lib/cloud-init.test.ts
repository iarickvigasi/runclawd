import { describe, it, expect } from 'vitest';

import { generateCloudInit } from '../../src/lib/cloud-init.js';
import { plans } from '@clawdbot/config';

describe('generateCloudInit', () => {
  const baseParams = {
    customerId: 'cust_abc123',
    sshPublicKey: 'ssh-ed25519 AAAA... clawdbot-instance',
    plan: plans.starter,
  };

  it('starts with #cloud-config', () => {
    const result = generateCloudInit(baseParams);
    expect(result.startsWith('#cloud-config')).toBe(true);
  });

  it('contains the customerId', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('CUSTOMER_ID=cust_abc123');
  });

  it('contains SSH public key in authorized_keys', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('ssh-ed25519 AAAA... clawdbot-instance');
  });

  it('disables password authentication and fixes SSH directory permissions', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('PasswordAuthentication no');
    expect(result).toContain('PubkeyAuthentication yes');
    expect(result).toContain('PermitRootLogin prohibit-password');
    expect(result).toContain('chmod 700 /root/.ssh');
  });

  it('contains CPU limit from plan', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain(`CPU_LIMIT=${plans.starter.limits.cpu}`);
  });

  it('contains memory limit from plan', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain(`MEMORY_LIMIT=${plans.starter.limits.memoryGb}G`);
  });

  it('contains provisioning callback URL', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('provision-complete/cust_abc123');
  });

  describe('dev tools installation', () => {
    it('installs build-essential and common tools', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('build-essential');
      expect(result).toContain('git');
      expect(result).toContain('curl');
      expect(result).toContain('vim');
      expect(result).toContain('tmux');
      expect(result).toContain('htop');
      expect(result).toContain('jq');
      expect(result).toContain('python3');
    });

    it('installs Node.js 22 via NodeSource', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('nodesource.com/setup_22.x');
      expect(result).toContain('apt-get install -y nodejs');
    });

    it('installs ClawdBot globally', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('npm install -g clawdbot');
    });

    it('installs Go', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('go.dev/dl/go');
      expect(result).toContain('/usr/local/go');
    });

    it('installs Rust via rustup', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('rustup.rs');
      expect(result).toContain('--default-toolchain stable');
    });

    it('installs Docker from official repo', () => {
      const result = generateCloudInit(baseParams);
      expect(result).toContain('download.docker.com');
      expect(result).toContain('docker-ce');
    });
  });

  describe('no Docker containers for user environment', () => {
    it('does not contain docker-compose service definitions', () => {
      const result = generateCloudInit(baseParams);
      expect(result).not.toContain('docker-compose up');
      expect(result).not.toContain('docker-compose down');
      expect(result).not.toContain("version: '3.8'");
      expect(result).not.toContain('tsl0922/ttyd:latest');
      expect(result).not.toContain('ghcr.io/clawdbot/clawdbot:latest');
    });
  });

  it('works with pro plan', () => {
    const result = generateCloudInit({
      ...baseParams,
      plan: plans.pro,
    });
    expect(result).toContain(`CPU_LIMIT=${plans.pro.limits.cpu}`);
    expect(result).toContain(`MEMORY_LIMIT=${plans.pro.limits.memoryGb}G`);
    expect(result).toContain(`PLAN=pro`);
  });

  it('works with enterprise plan', () => {
    const result = generateCloudInit({
      ...baseParams,
      plan: plans.enterprise,
    });
    expect(result).toContain(`CPU_LIMIT=${plans.enterprise.limits.cpu}`);
    expect(result).toContain(`MEMORY_LIMIT=${plans.enterprise.limits.memoryGb}G`);
    expect(result).toContain(`PLAN=enterprise`);
  });
});
