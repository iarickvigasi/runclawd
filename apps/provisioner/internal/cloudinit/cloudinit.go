// Package cloudinit generates cloud-init user-data for VM bootstrap.
//
// The generated cloud-config installs base packages (Node.js 22, OpenClaw)
// during VM boot. Per-instance secrets (token, API key) are written via SSH
// post-boot -- they must NEVER appear in cloud-init user-data, which is
// visible through the Hetzner API and VM metadata service.
package cloudinit

// GenerateUserData returns a cloud-init user-data string that installs
// Node.js 22 and OpenClaw on a fresh Ubuntu VM.
//
// The returned YAML is the same for all instances because per-instance
// configuration (token, config file, systemd service) is applied over SSH
// after boot. This avoids leaking secrets through cloud-init metadata.
func GenerateUserData() string {
	return `#cloud-config
package_update: true
package_upgrade: true

packages:
  - build-essential
  - git
  - curl
  - ca-certificates
  - gnupg

runcmd:
  # Install Node.js 22 via NodeSource
  - curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  - apt-get install -y nodejs

  # Install OpenClaw globally (skip interactive onboarding)
  - npm install -g openclaw@latest

  # Create OpenClaw home directory
  - mkdir -p /root/.openclaw/workspace

final_message: "Cloud-init complete: Node.js and OpenClaw installed"
`
}
