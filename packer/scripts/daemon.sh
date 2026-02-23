#!/bin/bash
set -euo pipefail

# Daemon is bundled into a single JS file -- no npm install needed
chmod +x /opt/shikigami-daemon/daemon.js

# Enable systemd services (they won't start until first boot with config)
systemctl daemon-reload
systemctl enable shikigami-daemon.service
systemctl enable openclaw.service
systemctl enable caddy.service
# shikigami-webapp is enabled but will be configured later (Phase 3)
systemctl enable shikigami-webapp.service || true

echo "Systemd services enabled"
