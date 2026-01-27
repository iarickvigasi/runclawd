import { describe, it, expect } from 'vitest';

import { generateCloudInit } from '../../src/lib/cloud-init.js';
import { plans } from '@clawdbot/config';

describe('generateCloudInit', () => {
  const baseParams = {
    customerId: 'cust_abc123',
    tailscaleAuthKey: 'tskey-auth-abcdef',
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

  it('contains the tailscale auth key', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('tskey-auth-abcdef');
  });

  it('contains CPU limit from plan', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain(`CPU_LIMIT=${plans.starter.limits.cpu}`);
  });

  it('contains memory limit from plan', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain(`MEMORY_LIMIT=${plans.starter.limits.memoryGb}G`);
  });

  it('sets hostname with customerId', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('--hostname=clawdbot-cust_abc123');
  });

  it('contains docker-compose resource limits', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain("cpus: '${CPU_LIMIT}'");
    expect(result).toContain('memory: ${MEMORY_LIMIT}');
  });

  it('contains provisioning callback URL', () => {
    const result = generateCloudInit(baseParams);
    expect(result).toContain('provision-complete/cust_abc123');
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
