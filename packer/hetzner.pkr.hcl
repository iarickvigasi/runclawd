packer {
  required_plugins {
    hcloud = {
      source  = "github.com/hetznercloud/hcloud"
      version = "~> 1"
    }
  }
}

variable "hcloud_token" {
  type      = string
  sensitive = true
  default   = env("HCLOUD_TOKEN")
}

source "hcloud" "golden" {
  token         = var.hcloud_token
  image         = "ubuntu-24.04"
  location      = "hel1"
  server_type   = "cx23"
  ssh_username  = "root"
  ssh_timeout   = "5m"
  snapshot_name = var.snapshot_name
  snapshot_labels = {
    role    = "golden"
    project = "shikigami"
  }
}

build {
  sources = ["source.hcloud.golden"]

  provisioner "shell" {
    script = "scripts/base.sh"
  }

  provisioner "shell" {
    script = "scripts/node.sh"
  }

  provisioner "shell" {
    script = "scripts/openclaw.sh"
  }

  provisioner "shell" {
    script = "scripts/caddy.sh"
  }

  provisioner "file" {
    source      = "../tools/phone-home-daemon/daemon.tar.gz"
    destination = "/tmp/shikigami-daemon.tar.gz"
  }

  provisioner "file" {
    source      = "files/shikigami-daemon.service"
    destination = "/tmp/shikigami-daemon.service"
  }

  provisioner "file" {
    source      = "files/openclaw.service"
    destination = "/tmp/openclaw.service"
  }

  provisioner "file" {
    source      = "files/shikigami-webapp.service"
    destination = "/tmp/shikigami-webapp.service"
  }

  provisioner "file" {
    source      = "files/Caddyfile"
    destination = "/tmp/Caddyfile"
  }

  provisioner "shell" {
    inline = [
      "mkdir -p /opt/shikigami-daemon",
      "tar xzf /tmp/shikigami-daemon.tar.gz -C /opt/shikigami-daemon",
      "mv /tmp/shikigami-daemon.service /etc/systemd/system/",
      "mv /tmp/openclaw.service /etc/systemd/system/",
      "mv /tmp/shikigami-webapp.service /etc/systemd/system/",
      "mv /tmp/Caddyfile /etc/caddy/Caddyfile",
      "rm -f /tmp/shikigami-daemon.tar.gz"
    ]
  }

  # Shrine webapp tarballs (pre-built via `cd shrine && bun run build:bundle`)
  provisioner "file" {
    source      = "../shrine/shrine-standalone.tar.gz"
    destination = "/tmp/shrine-standalone.tar.gz"
  }

  provisioner "file" {
    source      = "../shrine/shrine-static.tar.gz"
    destination = "/tmp/shrine-static.tar.gz"
  }

  provisioner "shell" {
    script = "scripts/webapp.sh"
  }

  provisioner "shell" {
    script = "scripts/daemon.sh"
  }

  provisioner "shell" {
    script = "scripts/firewall.sh"
  }

  provisioner "shell" {
    script = "scripts/cleanup.sh"
  }
}
