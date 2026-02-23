#!/bin/bash
set -euo pipefail

# Clean package caches (per pitfall #2 from research)
apt-get clean
apt-get autoremove -y
rm -rf /var/cache/apt/*

# Clean cloud-init artifacts
cloud-init clean --logs || true

# Truncate log files
find /var/log -type f -name '*.log' -exec truncate -s 0 {} \;
truncate -s 0 /var/log/wtmp || true
truncate -s 0 /var/log/lastlog || true

# Remove SSH host keys (regenerated on first boot)
rm -f /etc/ssh/ssh_host_*

# Remove machine-id (regenerated on first boot for unique identity)
truncate -s 0 /etc/machine-id

# Remove bash history
rm -f /root/.bash_history
rm -f /home/shikigami/.bash_history

# Disk trim for minimal snapshot size
fstrim --all || true

echo "Cleanup complete - snapshot ready"
