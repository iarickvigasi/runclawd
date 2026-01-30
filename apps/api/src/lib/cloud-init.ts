import type { PlanConfig } from '@clawdbot/config';

interface CloudInitParams {
  customerId: string;
  sshPublicKey: string;
  plan: PlanConfig;
}

export function generateCloudInit(params: CloudInitParams): string {
  const { customerId, sshPublicKey, plan } = params;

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

  - path: /root/.ssh/authorized_keys
    owner: root:root
    permissions: '0600'
    content: |
      ${sshPublicKey}

  - path: /etc/ssh/sshd_config.d/clawdbot.conf
    owner: root:root
    permissions: '0644'
    content: |
      PasswordAuthentication no
      PubkeyAuthentication yes
      PermitRootLogin prohibit-password

  - path: /root/.openclaw-install-hook.sh
    owner: root:root
    permissions: '0755'
    content: |
      #!/bin/bash
      # OpenClaw auto-install on first login (runs once)
      if [ ! -f /root/.openclaw-installed ]; then
        echo "Setting up OpenClaw..."
        bash <(curl -fsSL https://openclaw.ai/install.sh) && touch /root/.openclaw-installed
      fi

  - path: /root/.terminal-init.sh
    owner: root:root
    permissions: '0755'
    content: |
      #!/bin/bash
      # Terminal entry point: run install hook (if needed), then start/attach tmux
      if tmux has-session -t clawdbot 2>/dev/null; then
        exec tmux attach-session -t clawdbot
      fi
      if [ ! -f /root/.openclaw-installed ] && [ -f /root/.openclaw-install-hook.sh ]; then
        exec tmux new-session -s clawdbot "bash /root/.openclaw-install-hook.sh; exec bash --login"
      else
        exec tmux new-session -s clawdbot
      fi

runcmd:
  # Fix SSH directory permissions (write_files creates it with 755, sshd StrictModes requires 700)
  - chmod 700 /root/.ssh
  - systemctl restart sshd

  # Install Node.js 22 via NodeSource
  - curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  - apt-get install -y nodejs
  - npm install -g corepack
  - corepack enable

  # Install Docker (official repo)
  - install -m 0755 -d /etc/apt/keyrings
  - curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  - chmod a+r /etc/apt/keyrings/docker.gpg
  - echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" > /etc/apt/sources.list.d/docker.list
  - apt-get update
  - apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  # Set up data volume mount
  - mkdir -p /data/clawdbot
  - chown -R root:root /data/clawdbot

  # Source OpenClaw install hook from .bashrc (interactive on first login)
  - echo 'source /root/.openclaw-install-hook.sh' >> /root/.bashrc

  # Signal provisioning complete
  - curl -X POST "https://api.clawdbot.com/internal/provision-complete/${customerId}" || true

final_message: "ClawdBot instance provisioned successfully"
`;
}
