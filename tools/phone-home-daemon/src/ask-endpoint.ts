import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import type pino from 'pino';

const DOMAIN_FILE = '/etc/shikigami/domain';

/**
 * Start the Caddy ask endpoint HTTP server.
 * Listens on localhost only (not exposed externally).
 *
 * Endpoints:
 * - GET /ask?domain=<domain>  Validates domain for Caddy on-demand TLS
 * - GET /health               Health check for local diagnostics
 */
export function startAskEndpoint(port: number, logger: pino.Logger): Server {
  const log = logger.child({ component: 'ask-endpoint' });

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/ask') {
      const requestedDomain = url.searchParams.get('domain');
      if (!requestedDomain) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Missing domain parameter' }));
        return;
      }

      let configuredDomain: string | null = null;
      try {
        configuredDomain = readFileSync(DOMAIN_FILE, 'utf-8').trim();
      } catch {
        // No domain configured yet
      }

      if (configuredDomain && requestedDomain === configuredDomain) {
        log.info({ domain: requestedDomain }, 'Domain validated');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      log.warn(
        { requested: requestedDomain, configured: configuredDomain },
        'Domain validation failed',
      );
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Domain not authorized' }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  server.listen(port, '127.0.0.1', () => {
    log.info({ port }, 'Ask endpoint listening on localhost:%d', port);
  });

  return server;
}
