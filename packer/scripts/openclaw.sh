#!/bin/bash
set -euo pipefail

# Install OpenClaw
curl -fsSL https://openclaw.ai/install.sh | bash

# Run initial setup (creates ~/.openclaw directory structure)
# Use --install-daemon to set up the OpenClaw daemon
su - shikigami -c "openclaw onboard --install-daemon" || true

# Verify installation
openclaw --version || echo "OpenClaw installed (version check may require config)"

# Create a template gateway config that will be overwritten at assignment time
# This is a minimal placeholder -- real config pushed via WebSocket configure command
cat > /home/shikigami/.openclaw/openclaw.json << 'OCEOF'
{
  "gateway": {
    "port": 18789,
    "auth": {
      "enabled": true
    }
  },
  "models": {
    "default": {
      "provider": "anthropic",
      "model": "claude-sonnet-4-20250514",
      "maxTokensPerMinute": 100000,
      "maxTokensPerDay": 1000000
    }
  }
}
OCEOF
chown shikigami:shikigami /home/shikigami/.openclaw/openclaw.json

echo "OpenClaw installed"
