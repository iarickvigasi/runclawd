package openclaw

import "fmt"

// SystemdUnit is the systemd service unit file content for the OpenClaw gateway.
//
// This is a SYSTEM-level service installed to /etc/systemd/system/ (not a user
// service) because the VM runs as root and user services require loginctl
// enable-linger which is an unnecessary complication.
//
// Environment=HOME=/root ensures OpenClaw finds its config at ~/.openclaw/
// when run under systemd (which does not set HOME by default).
const SystemdUnit = `[Unit]
Description=OpenClaw Gateway
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/openclaw gateway --port 18789
Restart=always
RestartSec=5
Environment=HOME=/root

[Install]
WantedBy=multi-user.target
`

// InstallCommands returns the ordered shell commands to install and enable
// the OpenClaw gateway systemd service. Commands must be executed sequentially
// via SSH.
//
// The "enable --now" flag both enables the service (auto-start on boot) and
// starts it immediately.
func InstallCommands() []string {
	return []string{
		fmt.Sprintf("cat > /etc/systemd/system/openclaw-gateway.service << 'EOF'\n%sEOF", SystemdUnit),
		"systemctl daemon-reload",
		"systemctl enable --now openclaw-gateway.service",
	}
}
