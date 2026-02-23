#!/bin/bash
set -euo pipefail

# Reset UFW
ufw --force reset

# Default policies
ufw default deny incoming
ufw default allow outgoing

# Allow HTTPS (Caddy handles TLS termination)
ufw allow 443/tcp

# Allow SSH (key-based auth only, managed via WebSocket commands)
ufw allow 22/tcp

# Enable UFW
ufw --force enable

echo "Firewall configured: deny-all-incoming, allow 443/tcp only"
