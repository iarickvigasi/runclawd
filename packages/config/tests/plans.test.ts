import { describe, it, expect } from 'vitest';

import { plans, constants, getPlanById, getPlanByPriceId, type PlanConfig } from '../src/index.js';

describe('Plans Configuration', () => {
  describe('plans', () => {
    it('has all required plan types', () => {
      expect(plans.starter).toBeDefined();
      expect(plans.pro).toBeDefined();
      expect(plans.enterprise).toBeDefined();
    });

    it('each plan has required properties', () => {
      Object.values(plans).forEach((plan: PlanConfig) => {
        expect(plan.id).toBeDefined();
        expect(plan.name).toBeDefined();
        expect(plan.description).toBeDefined();
        expect(plan.price).toBeGreaterThan(0);
        expect(plan.priceId).toBeDefined();
        expect(plan.features).toBeInstanceOf(Array);
        expect(plan.features.length).toBeGreaterThan(0);
        expect(plan.limits).toBeDefined();
        expect(plan.limits.cpu).toBeGreaterThan(0);
        expect(plan.limits.memoryGb).toBeGreaterThan(0);
        expect(plan.limits.storageGb).toBeGreaterThan(0);
        expect(plan.hetzner).toBeDefined();
        expect(plan.hetzner.serverType).toBeDefined();
        expect(plan.hetzner.volumeSize).toBeGreaterThan(0);
      });
    });

    it('plans are ordered by price (starter < pro < enterprise)', () => {
      expect(plans.starter.price).toBeLessThan(plans.pro.price);
      expect(plans.pro.price).toBeLessThan(plans.enterprise.price);
    });

    it('plans have increasing resource limits', () => {
      expect(plans.starter.limits.cpu).toBeLessThan(plans.pro.limits.cpu);
      expect(plans.pro.limits.cpu).toBeLessThan(plans.enterprise.limits.cpu);

      expect(plans.starter.limits.memoryGb).toBeLessThan(plans.pro.limits.memoryGb);
      expect(plans.pro.limits.memoryGb).toBeLessThan(plans.enterprise.limits.memoryGb);

      expect(plans.starter.limits.storageGb).toBeLessThan(plans.pro.limits.storageGb);
      expect(plans.pro.limits.storageGb).toBeLessThan(plans.enterprise.limits.storageGb);
    });
  });

  describe('getPlanById', () => {
    it('returns correct plan for valid id', () => {
      expect(getPlanById('starter')).toBe(plans.starter);
      expect(getPlanById('pro')).toBe(plans.pro);
      expect(getPlanById('enterprise')).toBe(plans.enterprise);
    });

    it('returns undefined for invalid id', () => {
      // @ts-expect-error - testing invalid input
      expect(getPlanById('invalid')).toBeUndefined();
    });
  });

  describe('getPlanByPriceId', () => {
    it('returns correct plan for valid price id', () => {
      const starterPriceId = plans.starter.priceId;
      expect(getPlanByPriceId(starterPriceId)?.id).toBe('starter');
    });

    it('returns undefined for invalid price id', () => {
      expect(getPlanByPriceId('invalid_price_id')).toBeUndefined();
    });

    it('each plan has a unique priceId', () => {
      const priceIds = Object.values(plans).map((p) => p.priceId);
      const unique = new Set(priceIds);
      expect(unique.size).toBe(priceIds.length);
    });
  });

  describe('plan consistency', () => {
    it('plan keys match plan IDs', () => {
      Object.entries(plans).forEach(([key, plan]) => {
        expect(plan.id).toBe(key);
      });
    });

    it('all plans have unique IDs', () => {
      const ids = Object.values(plans).map((p) => p.id);
      const unique = new Set(ids);
      expect(unique.size).toBe(ids.length);
    });

    it('hetzner volume sizes match storage limits', () => {
      Object.values(plans).forEach((plan: PlanConfig) => {
        expect(plan.hetzner.volumeSize).toBe(plan.limits.storageGb);
      });
    });
  });
});

describe('Constants Configuration', () => {
  describe('instance settings', () => {
    it('has reasonable timeouts', () => {
      expect(constants.instance.idleTimeoutMinutes).toBeGreaterThan(0);
      expect(constants.instance.provisioningTimeoutMinutes).toBeGreaterThan(0);
      expect(constants.instance.gracePeriodDays).toBeGreaterThan(0);
    });
  });

  describe('terminal settings', () => {
    it('has valid port', () => {
      expect(constants.terminal.port).toBeGreaterThan(0);
      expect(constants.terminal.port).toBeLessThan(65536);
    });

    it('has reasonable timeouts', () => {
      expect(constants.terminal.idleTimeoutMs).toBeGreaterThan(0);
      expect(constants.terminal.heartbeatIntervalMs).toBeGreaterThan(0);
      expect(constants.terminal.heartbeatIntervalMs).toBeLessThan(constants.terminal.idleTimeoutMs);
    });
  });

  describe('backup settings', () => {
    it('has valid retention period', () => {
      expect(constants.backup.retentionDays).toBeGreaterThan(0);
    });

    it('has valid cron schedule', () => {
      expect(constants.backup.schedule).toMatch(/^[\d\s\*,\-\/]+$/);
    });
  });

  describe('monitor settings', () => {
    it('has reasonable intervals', () => {
      expect(constants.monitor.healthCheckIntervalMs).toBeGreaterThan(0);
      expect(constants.monitor.metricsRetentionDays).toBeGreaterThan(0);
    });
  });

  describe('rate limit settings', () => {
    it('has valid rate limit configuration', () => {
      expect(constants.rateLimit.windowMs).toBeGreaterThan(0);
      expect(constants.rateLimit.maxRequests).toBeGreaterThan(0);
    });
  });

  describe('hetzner settings', () => {
    it('has valid location', () => {
      expect(constants.hetzner.location).toBeDefined();
      expect(constants.hetzner.location.length).toBeGreaterThan(0);
    });

    it('has valid default image', () => {
      expect(constants.hetzner.defaultImage).toBeDefined();
      expect(constants.hetzner.defaultImage.length).toBeGreaterThan(0);
    });
  });
});
