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
    source      = "../tools/phone-home-daemon/dist/"
    destination = "/opt/shikigami-daemon/"
  }

  provisioner "file" {
    source      = "files/shikigami-daemon.service"
    destination = "/etc/systemd/system/shikigami-daemon.service"
  }

  provisioner "file" {
    source      = "files/openclaw.service"
    destination = "/etc/systemd/system/openclaw.service"
  }

  provisioner "file" {
    source      = "files/shikigami-webapp.service"
    destination = "/etc/systemd/system/shikigami-webapp.service"
  }

  provisioner "file" {
    source      = "files/Caddyfile"
    destination = "/etc/caddy/Caddyfile"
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
