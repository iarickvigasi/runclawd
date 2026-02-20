import { errorResponse, successResponse } from '@shikigami/types';
import { Hono } from 'hono';
import type { CloudProvider, ServerSpec } from '../providers/interface.js';

/**
 * Server route handlers.
 * Provider instance is injected via Hono context variable.
 */
const servers = new Hono<{
  Variables: {
    provider: CloudProvider;
  };
}>();

/**
 * POST /servers -- Create a new server
 */
servers.post('/servers', async (c) => {
  const provider = c.get('provider');
  let body: Record<string, unknown>;

  try {
    body = await c.req.json();
  } catch {
    return c.json(errorResponse('INVALID_REQUEST', 'Invalid JSON body'), 400);
  }

  if (!body.name || typeof body.name !== 'string') {
    return c.json(
      errorResponse('INVALID_SPEC', 'name is required and must be a string'),
      400,
    );
  }
  if (!body.region || typeof body.region !== 'string') {
    return c.json(
      errorResponse('INVALID_SPEC', 'region is required and must be a string'),
      400,
    );
  }
  if (!Array.isArray(body.sshKeyIds)) {
    return c.json(
      errorResponse(
        'INVALID_SPEC',
        'sshKeyIds is required and must be an array',
      ),
      400,
    );
  }

  const spec: ServerSpec = {
    name: body.name,
    region: body.region,
    sshKeyIds: body.sshKeyIds as string[],
    labels: (body.labels as Record<string, string>) ?? {},
    userData: body.userData as string | undefined,
    snapshotId: body.snapshotId as string | undefined,
  };

  const result = await provider.createServer(spec);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data), 202);
});

/**
 * GET /servers -- List servers with optional label filtering
 */
servers.get('/servers', async (c) => {
  const provider = c.get('provider');
  const labelParam = c.req.query('label');

  let labels: Record<string, string> | undefined;
  if (labelParam) {
    labels = {};
    // Support comma-separated key=value pairs
    const pairs = labelParam.split(',');
    for (const pair of pairs) {
      const [key, value] = pair.split('=');
      if (key && value !== undefined) {
        labels[key.trim()] = value.trim();
      }
    }
  }

  const result = await provider.listServers(labels);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data));
});

/**
 * GET /servers/:serverId -- Get server info
 */
servers.get('/servers/:serverId', async (c) => {
  const provider = c.get('provider');
  const serverId = c.req.param('serverId');

  const result = await provider.getServer(serverId);

  if (!result.ok) {
    const status = result.error.code === 'SERVER_NOT_FOUND' ? 404 : 500;
    return c.json(
      errorResponse(result.error.code, result.error.message),
      status,
    );
  }

  return c.json(successResponse(result.data));
});

/**
 * DELETE /servers/:serverId -- Delete a server
 */
servers.delete('/servers/:serverId', async (c) => {
  const provider = c.get('provider');
  const serverId = c.req.param('serverId');

  const result = await provider.deleteServer(serverId);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data), 202);
});

/**
 * POST /servers/:serverId/rebuild -- Rebuild from snapshot
 */
servers.post('/servers/:serverId/rebuild', async (c) => {
  const provider = c.get('provider');
  const serverId = c.req.param('serverId');

  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json(errorResponse('INVALID_REQUEST', 'Invalid JSON body'), 400);
  }

  if (!body.snapshotId || typeof body.snapshotId !== 'string') {
    return c.json(
      errorResponse(
        'INVALID_SPEC',
        'snapshotId is required and must be a string',
      ),
      400,
    );
  }

  const result = await provider.rebuildServer(serverId, body.snapshotId);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data), 202);
});

/**
 * GET /jobs/:jobId -- Get job status
 */
servers.get('/jobs/:jobId', async (c) => {
  const provider = c.get('provider');
  const jobId = c.req.param('jobId');

  const result = await provider.getJobStatus(jobId);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data));
});

/**
 * POST /servers/:serverId/snapshots -- Create snapshot
 */
servers.post('/servers/:serverId/snapshots', async (c) => {
  const provider = c.get('provider');
  const serverId = c.req.param('serverId');

  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json(errorResponse('INVALID_REQUEST', 'Invalid JSON body'), 400);
  }

  if (!body.description || typeof body.description !== 'string') {
    return c.json(
      errorResponse(
        'INVALID_SPEC',
        'description is required and must be a string',
      ),
      400,
    );
  }

  const result = await provider.createSnapshot(serverId, body.description);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(result.data), 202);
});

/**
 * DELETE /snapshots/:snapshotId -- Delete snapshot
 */
servers.delete('/snapshots/:snapshotId', async (c) => {
  const provider = c.get('provider');
  const snapshotId = c.req.param('snapshotId');

  const result = await provider.deleteSnapshot(snapshotId);

  if (!result.ok) {
    return c.json(errorResponse(result.error.code, result.error.message), 500);
  }

  return c.json(successResponse(null));
});

export { servers };
