#!/bin/bash
set -euo pipefail

echo "=== Installing Shikigami Shrine web app ==="

# Create webapp directory
mkdir -p /home/shikigami/webapp

# Extract standalone bundle (server.js + .next + node_modules + package.json)
tar xzf /tmp/shrine-standalone.tar.gz -C /home/shikigami/webapp

# Extract static assets into .next/static/
mkdir -p /home/shikigami/webapp/.next/static
tar xzf /tmp/shrine-static.tar.gz -C /home/shikigami/webapp/.next/static

# Extract public assets if present
if [ -f /tmp/shrine-public.tar.gz ]; then
  mkdir -p /home/shikigami/webapp/public
  tar xzf /tmp/shrine-public.tar.gz -C /home/shikigami/webapp/public
fi

# Set ownership
chown -R shikigami:shikigami /home/shikigami/webapp

# Clean up tarballs
rm -f /tmp/shrine-standalone.tar.gz /tmp/shrine-static.tar.gz /tmp/shrine-public.tar.gz

echo "=== Shrine web app installed at /home/shikigami/webapp/ ==="
