#!/bin/bash
set -euo pipefail

# Install Node.js 22 via NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

# Verify
node --version
npm --version

echo "Node.js $(node --version) installed"
