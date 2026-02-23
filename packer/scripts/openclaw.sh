#!/bin/bash
set -euo pipefail

# Install OpenClaw
curl -fsSL https://openclaw.ai/install.sh | bash

# Run initial setup (creates ~/.openclaw directory structure)
# Use --install-daemon to set up the OpenClaw daemon
su - shikigami -c "openclaw onboard --install-daemon" || true

# Verify installation
openclaw --version || echo "OpenClaw installed (version check may require config)"

# No config baked in -- entire config pushed via WebSocket configure command at assignment time
# This includes API keys, model selection, token limits, and gateway settings

echo "OpenClaw installed"
