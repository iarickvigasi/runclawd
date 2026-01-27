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
  - docker.io
  - docker-compose
  - curl
  - wget
  - git

write_files:
  - path: /etc/clawdbot/config.env
    content: |
      CUSTOMER_ID=${customerId}
      PLAN=${plan.id}
      CPU_LIMIT=${plan.limits.cpu}
      MEMORY_LIMIT=${plan.limits.memoryGb}G
    permissions: '0600'

  - path: /etc/systemd/system/tailscale.service.d/override.conf
    content: |
      [Service]
      Environment="TS_AUTHKEY=${tailscaleAuthKey}"

  - path: /etc/systemd/system/clawdbot.service
    content: |
      [Unit]
      Description=ClawdBot Service
      After=docker.service tailscaled.service
      Requires=docker.service

      [Service]
      Type=oneshot
      RemainAfterExit=yes
      EnvironmentFile=/etc/clawdbot/config.env
      ExecStart=/opt/clawdbot/start.sh
      ExecStop=/opt/clawdbot/stop.sh

      [Install]
      WantedBy=multi-user.target

  - path: /opt/clawdbot/start.sh
    permissions: '0755'
    content: |
      #!/bin/bash
      set -e
      cd /opt/clawdbot
      docker-compose up -d

  - path: /opt/clawdbot/stop.sh
    permissions: '0755'
    content: |
      #!/bin/bash
      set -e
      cd /opt/clawdbot
      docker-compose down

  - path: /opt/clawdbot/docker-compose.yml
    content: |
      version: '3.8'
      services:
        clawdbot:
          image: ghcr.io/clawdbot/clawdbot:latest
          restart: unless-stopped
          volumes:
            - /data/clawdbot:/data
          environment:
            - CUSTOMER_ID=\${CUSTOMER_ID}
          deploy:
            resources:
              limits:
                cpus: '\${CPU_LIMIT}'
                memory: \${MEMORY_LIMIT}

        ttyd:
          image: tsl0922/ttyd:latest
          restart: unless-stopped
          command: ttyd -W -p 7681 /bin/bash
          ports:
            - "127.0.0.1:7681:7681"
          volumes:
            - /data/clawdbot:/data
          working_dir: /data

runcmd:
  # Install Tailscale
  - curl -fsSL https://tailscale.com/install.sh | sh
  - systemctl enable --now tailscaled
  - tailscale up --authkey=${tailscaleAuthKey} --hostname=clawdbot-${customerId}

  # Set up data volume mount
  - mkdir -p /data/clawdbot
  - chown -R 1000:1000 /data/clawdbot

  # Start ClawdBot services
  - systemctl daemon-reload
  - systemctl enable --now clawdbot

  # Signal provisioning complete
  - curl -X POST "https://api.clawdbot.com/internal/provision-complete/${customerId}" || true

final_message: "ClawdBot instance provisioned successfully"
`;
}
