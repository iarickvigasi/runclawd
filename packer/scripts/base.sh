#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

# Wait for cloud-init to finish (Packer sometimes races with it)
cloud-init status --wait || true

# System updates
apt-get update
apt-get upgrade -y

# Essential packages
apt-get install -y curl wget gnupg2 ca-certificates lsb-release ufw jq

# Create shikigami system user (non-root, for running OpenClaw and web app)
useradd --system --create-home --shell /bin/bash shikigami

# Create config directory
mkdir -p /etc/shikigami
chmod 700 /etc/shikigami

# Create data directories
mkdir -p /home/shikigami/.openclaw
chown -R shikigami:shikigami /home/shikigami

echo "Base setup complete"
