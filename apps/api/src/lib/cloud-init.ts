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

runcmd:
  # Fix SSH directory permissions (write_files creates it with 755, sshd StrictModes requires 700)
  - chmod 700 /root/.ssh
  - systemctl restart sshd

  # Install Node.js 22 via NodeSource
  - curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  - apt-get install -y nodejs
  - npm install -g corepack
  - corepack enable

  # Install ClawdBot
  - npm install -g clawdbot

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

  # Set up data volume mount
  - mkdir -p /data/clawdbot
  - chown -R root:root /data/clawdbot

  # Signal provisioning complete
  - curl -X POST "https://api.clawdbot.com/internal/provision-complete/${customerId}" || true

final_message: "ClawdBot instance provisioned successfully"
`;
}
