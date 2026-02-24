/**
 * Creates deployment tarballs for the Shrine standalone output.
 *
 * Produces two archives in the shrine/ directory:
 *   - shrine-standalone.tar.gz: Complete standalone app (server.js + .next + node_modules)
 *   - shrine-static.tar.gz: Static assets (.next/static/)
 *
 * These tarballs are consumed by the Packer build process (packer/scripts/webapp.sh)
 * to install the Shrine on the golden snapshot VPS.
 */

import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const shrineRoot = resolve(__dirname, '..');
const standaloneShrineDir = resolve(shrineRoot, '.next/standalone/shrine');
const staticDir = resolve(shrineRoot, '.next/static');

// Verify build artifacts exist
if (!existsSync(resolve(standaloneShrineDir, 'server.js'))) {
  console.error('ERROR: .next/standalone/shrine/server.js not found. Run build first.');
  process.exit(1);
}

if (!existsSync(staticDir)) {
  console.error('ERROR: .next/static/ not found. Run build first.');
  process.exit(1);
}

console.log('=== Creating Shrine deployment bundles ===');

// Create standalone tarball (server.js + .next + node_modules + package.json)
execSync(
  'tar -czf shrine-standalone.tar.gz -C .next/standalone/shrine .',
  { cwd: shrineRoot, stdio: 'inherit' }
);
console.log('Created shrine-standalone.tar.gz');

// Create static assets tarball
execSync(
  'tar -czf shrine-static.tar.gz -C .next/static .',
  { cwd: shrineRoot, stdio: 'inherit' }
);
console.log('Created shrine-static.tar.gz');

// Include public directory if it exists
if (existsSync(resolve(shrineRoot, 'public'))) {
  execSync(
    'tar -czf shrine-public.tar.gz -C public .',
    { cwd: shrineRoot, stdio: 'inherit' }
  );
  console.log('Created shrine-public.tar.gz');
} else {
  console.log('No public/ directory -- skipping shrine-public.tar.gz');
}

console.log('=== Shrine bundles ready ===');
