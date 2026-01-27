import type { PlanConfig } from '@clawdbot/config';

interface CloudInitParams {
  customerId: string;
  tailscaleAuthKey: string;
  plan: PlanConfig;
}

export function generateCloudInit(params: CloudInitParams): string {
  const { customerId, tailscaleAuthKey, plan } = params;

  return `#cloud-config
package_update: true
package_upgrade: true

packages:
  - build-essential
  - git
  - curl
  - wget
  - vim
  - tmux
  - htop
  - jq
  - unzip
  - python3
  - python3-pip
  - ca-certificates
  - gnupg
  - lsb-release

write_files:
  - path: /etc/clawdbot/config.env
    content: |
      CUSTOMER_ID=${customerId}
      PLAN=${plan.id}
      CPU_LIMIT=${plan.limits.cpu}
      MEMORY_LIMIT=${plan.limits.memoryGb}G
    permissions: '0600'

  - path: /etc/systemd/system/ttyd.service
    content: |
      [Unit]
      Description=ttyd - Terminal emulator as a web service
      After=network.target

      [Service]
      Type=simple
      ExecStart=/usr/local/bin/ttyd --interface lo --port 7681 -W /bin/bash -l
      Restart=always
      RestartSec=5

      [Install]
      WantedBy=multi-user.target

runcmd:
  # Install Tailscale
  - curl -fsSL https://tailscale.com/install.sh | sh
  - systemctl enable --now tailscaled
  - tailscale up --authkey=${tailscaleAuthKey} --hostname=clawdbot-${customerId}

  # Install Node.js 22 via NodeSource
  - curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  - apt-get install -y nodejs
  - npm install -g corepack
  - corepack enable

  # Install Go (latest stable)
  - curl -fsSL https://go.dev/dl/go1.23.4.linux-amd64.tar.gz -o /tmp/go.tar.gz
  - tar -C /usr/local -xzf /tmp/go.tar.gz
  - echo 'export PATH=$PATH:/usr/local/go/bin' >> /etc/profile.d/go.sh
  - rm /tmp/go.tar.gz

  # Install Rust via rustup (system-wide)
  - curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --default-toolchain stable
  - echo 'source /root/.cargo/env' >> /root/.bashrc

  # Install Docker (official repo)
  - install -m 0755 -d /etc/apt/keyrings
  - curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  - chmod a+r /etc/apt/keyrings/docker.gpg
  - echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" > /etc/apt/sources.list.d/docker.list
  - apt-get update
  - apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  # Install ttyd (native binary)
  - curl -fsSL https://github.com/tsl0922/ttyd/releases/download/1.7.7/ttyd.x86_64 -o /usr/local/bin/ttyd
  - chmod +x /usr/local/bin/ttyd

  # Set up data volume mount
  - mkdir -p /data/clawdbot
  - chown -R root:root /data/clawdbot

  # Enable and start ttyd
  - systemctl daemon-reload
  - systemctl enable --now ttyd

  # Signal provisioning complete
  - curl -X POST "https://api.clawdbot.com/internal/provision-complete/${customerId}" || true

final_message: "ClawdBot instance provisioned successfully"
`;
}
