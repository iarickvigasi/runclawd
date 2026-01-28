import type { PlanType } from '@clawdbot/types';

export interface PlanConfig {
  id: PlanType;
  name: string;
  description: string;
  price: number;
  infraCostEur: number;
  serviceFee: number;
  priceId: string;
  features: string[];
  limits: {
    cpu: number;
    memoryGb: number;
    storageGb: number;
  };
  hetzner: {
    serverType: string;
    volumeSize: number;
  };
}

export const plans: Record<PlanType, PlanConfig> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    description: 'Perfect for personal use and small projects',
    price: 13,
    infraCostEur: 3.49,
    serviceFee: 9,
    priceId: process.env.STRIPE_STARTER_PRICE_ID || 'price_starter',
    features: [
      '2 vCPU cores',
      '4 GB RAM',
      '40 GB SSD storage',
      'Daily backups',
      'Web terminal access',
      'Dedicated support',
    ],
    limits: {
      cpu: 2,
      memoryGb: 4,
      storageGb: 40,
    },
    hetzner: {
      serverType: 'cx23',
      volumeSize: 40,
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'For power users and growing teams',
    price: 15,
    infraCostEur: 5.49,
    serviceFee: 9,
    priceId: process.env.STRIPE_PRO_PRICE_ID || 'price_pro',
    features: [
      '4 vCPU cores',
      '8 GB RAM',
      '80 GB SSD storage',
      'Daily backups',
      'Web terminal access',
      'Dedicated support',
    ],
    limits: {
      cpu: 4,
      memoryGb: 8,
      storageGb: 80,
    },
    hetzner: {
      serverType: 'cx33',
      volumeSize: 80,
    },
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'For organizations with advanced needs',
    price: 19,
    infraCostEur: 9.49,
    serviceFee: 9,
    priceId: process.env.STRIPE_ENTERPRISE_PRICE_ID || 'price_enterprise',
    features: [
      '8 vCPU cores',
      '16 GB RAM',
      '160 GB SSD storage',
      'Daily backups',
      'Web terminal access',
      'Dedicated support',
    ],
    limits: {
      cpu: 8,
      memoryGb: 16,
      storageGb: 160,
    },
    hetzner: {
      serverType: 'cx43',
      volumeSize: 160,
    },
  },
};

export const constants = {
  // Instance settings
  instance: {
    idleTimeoutMinutes: 30,
    provisioningTimeoutMinutes: 15,
    gracePeriodDays: 7,
  },

  // Terminal settings
  terminal: {
    port: 7681,
    idleTimeoutMs: 30 * 60 * 1000, // 30 minutes
    heartbeatIntervalMs: 30 * 1000, // 30 seconds
  },

  // Backup settings
  backup: {
    retentionDays: 30,
    schedule: '0 3 * * *', // 3 AM daily
  },

  // Monitoring settings
  monitor: {
    healthCheckIntervalMs: 5 * 60 * 1000, // 5 minutes
    metricsRetentionDays: 7,
  },

  // API rate limits
  rateLimit: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100,
  },

  // Hetzner settings
  hetzner: {
    location: 'fsn1', // Falkenstein, Germany
    defaultImage: 'ubuntu-24.04',
  },
};

export function getPlanById(planId: PlanType): PlanConfig | undefined {
  return plans[planId];
}

export function getPlanByPriceId(priceId: string): PlanConfig | undefined {
  return Object.values(plans).find((plan) => plan.priceId === priceId);
}
