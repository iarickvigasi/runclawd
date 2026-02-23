variable "snapshot_name" {
  type    = string
  default = "shikigami-golden-{{timestamp}}"
}

variable "node_version" {
  type    = string
  default = "22"
}

variable "openclaw_version" {
  type        = string
  default     = "latest"
  description = "OpenClaw version to install. Set to a specific version for reproducible builds."
}
