import { Queue, Worker } from 'bullmq';
import type { FastifyInstance } from 'fastify';
import { provisionWorker, type ProvisionJobData } from './provision.job.js';
import { deprovisionWorker, type DeprovisionJobData } from './deprovision.job.js';
import { backupWorker, type BackupJobData } from './backup.job.js';
import { monitorWorker } from './monitor.job.js';

let provisionQueue: Queue<ProvisionJobData | DeprovisionJobData>;
let backupQueue: Queue<BackupJobData>;
let monitorQueue: Queue;

export function getProvisionQueue() {
  return provisionQueue;
}

export function getBackupQueue() {
  return backupQueue;
}

export function getMonitorQueue() {
  return monitorQueue;
}

export async function startWorkers(app: FastifyInstance) {
  const redisUrl = new URL(process.env.REDIS_URL || 'redis://localhost:6379');
  const redisConnection = {
    host: redisUrl.hostname,
    port: parseInt(redisUrl.port || '6379'),
    password: redisUrl.password || undefined,
  };

  // Create queues
  provisionQueue = new Queue('provision', { connection: redisConnection });
  backupQueue = new Queue('backup', { connection: redisConnection });
  monitorQueue = new Queue('monitor', { connection: redisConnection });

  // Create workers
  const provisionWorkerInstance = new Worker(
    'provision',
    async (job) => {
      if (job.name === 'provision') {
        return provisionWorker(job.data as ProvisionJobData, app, job);
      } else if (job.name === 'deprovision') {
        return deprovisionWorker(job.data as DeprovisionJobData, app);
      }
    },
    { connection: redisConnection, concurrency: 5 }
  );

  const backupWorkerInstance = new Worker('backup', async (job) => backupWorker(job.data, app), {
    connection: redisConnection,
    concurrency: 3,
  });

  const monitorWorkerInstance = new Worker('monitor', async (job) => monitorWorker(job.data, app), {
    connection: redisConnection,
    concurrency: 10,
  });

  // Set up recurring monitor job (every 5 minutes)
  await monitorQueue.add(
    'health-check',
    {},
    {
      repeat: {
        every: 5 * 60 * 1000,
      },
    }
  );

  // Log worker events
  for (const worker of [provisionWorkerInstance, backupWorkerInstance, monitorWorkerInstance]) {
    worker.on('completed', (job) => {
      app.log.info({ jobId: job.id, name: job.name }, 'Job completed');
    });

    worker.on('failed', (job, err) => {
      app.log.error({ jobId: job?.id, name: job?.name, error: err.message }, 'Job failed');
    });
  }

  app.log.info('Job workers started');

  // Graceful shutdown
  app.addHook('onClose', async () => {
    await provisionWorkerInstance.close();
    await backupWorkerInstance.close();
    await monitorWorkerInstance.close();
    await provisionQueue.close();
    await backupQueue.close();
    await monitorQueue.close();
  });
}
