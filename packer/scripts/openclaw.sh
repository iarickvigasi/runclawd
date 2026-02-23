#!/bin/bash
set -euo pipefail

# Install OpenClaw via npm directly (skip install.sh which runs interactive onboard)
npm install -g openclaw

# Create OpenClaw directory structure (config pushed at assignment via WebSocket)
mkdir -p /home/shikigami/.openclaw
chown -R shikigami:shikigami /home/shikigami/.openclaw

# Verify installation
openclaw --version || echo "OpenClaw installed (version check may require config)"

# No config baked in -- entire config pushed via WebSocket configure command at assignment time
# This includes API keys, model selection, token limits, and gateway settings

echo "OpenClaw installed"
