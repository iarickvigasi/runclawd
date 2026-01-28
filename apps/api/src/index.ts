import 'dotenv/config';
import { buildApp } from './app.js';
import { startWorkers } from './jobs/index.js';

const PORT = parseInt(process.env.PORT || '6001', 10);
const HOST = process.env.HOST || '0.0.0.0';

async function main() {
  const app = await buildApp();

  // Start job workers
  await startWorkers(app);

  // Start server
  await app.listen({ port: PORT, host: HOST });

  app.log.info(`Server listening on http://${HOST}:${PORT}`);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
