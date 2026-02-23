#!/bin/bash
set -euo pipefail

# Reset UFW
ufw --force reset

# Default policies
ufw default deny incoming
ufw default allow outgoing

# Allow HTTPS only (Caddy handles TLS termination)
ufw allow 443/tcp

# SSH is NOT opened in the golden image
# Packer uses SSH during build, but SSH port is closed for production VPSes
# Emergency access: use Hetzner Cloud Console (out-of-band)
# Per research open question #1: keep sshd installed but port closed

# Enable UFW
ufw --force enable

echo "Firewall configured: deny-all-incoming, allow 443/tcp only"
