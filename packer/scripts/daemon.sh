#!/bin/bash
set -euo pipefail

# Install phone-home daemon dependencies
cd /opt/shikigami-daemon
npm install --omit=dev

# Enable systemd services (they won't start until first boot with config)
systemctl daemon-reload
systemctl enable shikigami-daemon.service
systemctl enable openclaw.service
systemctl enable caddy.service
# shikigami-webapp is enabled but will be configured later (Phase 3)
systemctl enable shikigami-webapp.service || true

echo "Systemd services enabled"
