#!/usr/bin/env node

/**
 * env-setup.mjs
 *
 * Reads the root .env file and generates app-level env files for IDE support
 * and standalone execution (outside of `pnpm dev` which uses dotenv-cli).
 *
 * Generated files:
 *   - apps/web/.env.local  (NEXT_PUBLIC_* + CLERK_SECRET_KEY)
 *   - apps/api/.env        (all vars)
 *
 * Both are already in .gitignore.
 *
 * Usage: pnpm env:setup
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function parseEnvFile(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const vars = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    // Strip inline comments (only outside quotes)
    if (!value.startsWith('"') && !value.startsWith("'")) {
      const commentIndex = value.indexOf('#');
      if (commentIndex !== -1) {
        value = value.slice(0, commentIndex).trim();
      }
    }
    vars[key] = value;
  }
  return vars;
}

function formatEnv(vars) {
  return Object.entries(vars)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n') + '\n';
}

// --- Main ---

const rootEnvPath = resolve(ROOT, '.env');
let vars;
try {
  vars = parseEnvFile(rootEnvPath);
} catch (err) {
  console.error(`Error: Could not read ${rootEnvPath}`);
  console.error('Make sure root .env exists. Copy from .env.example if needed.');
  process.exit(1);
}

// Web env: NEXT_PUBLIC_* vars + CLERK_SECRET_KEY (needed at runtime by Next.js middleware)
const webKeys = Object.keys(vars).filter(
  (k) => k.startsWith('NEXT_PUBLIC_') || k === 'CLERK_SECRET_KEY'
);
const webVars = {};
for (const k of webKeys) {
  webVars[k] = vars[k];
}

const webEnvPath = resolve(ROOT, 'apps/web/.env.local');
writeFileSync(webEnvPath, formatEnv(webVars));
console.log(`Wrote ${webEnvPath} (${Object.keys(webVars).length} vars)`);

// API env: all vars
const apiEnvPath = resolve(ROOT, 'apps/api/.env');
writeFileSync(apiEnvPath, formatEnv(vars));
console.log(`Wrote ${apiEnvPath} (${Object.keys(vars).length} vars)`);
