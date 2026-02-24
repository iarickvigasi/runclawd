packer {
  required_plugins {
    digitalocean = {
      source  = "github.com/digitalocean/digitalocean"
      version = "~> 1"
    }
  }
}

variable "do_token" {
  type      = string
  sensitive = true
  default   = env("DIGITALOCEAN_TOKEN")
}

source "digitalocean" "golden" {
  api_token     = var.do_token
  image         = "ubuntu-24-04-x64"
  region        = "fra1"
  size          = "s-2vcpu-4gb"
  ssh_username  = "root"
  snapshot_name = var.snapshot_name
}

build {
  sources = ["source.digitalocean.golden"]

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
