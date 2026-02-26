package openclaw

import (
	"encoding/json"
	"fmt"
)

// OpenClawConfig is the top-level configuration structure for openclaw.json.
// Fields must match the OpenClaw strict schema EXACTLY -- unknown keys cause
// the gateway to refuse to start.
type OpenClawConfig struct {
	Gateway GatewayConfig `json:"gateway"`
	Agents  AgentsConfig  `json:"agents"`
}

// GatewayConfig controls the OpenClaw gateway server.
type GatewayConfig struct {
	Mode string      `json:"mode"`
	Port int         `json:"port"`
	Bind string      `json:"bind"`
	Auth GatewayAuth `json:"auth"`
}

// GatewayAuth configures gateway authentication.
type GatewayAuth struct {
	Mode  string `json:"mode"`
	Token string `json:"token"`
}

// AgentsConfig controls agent behavior defaults.
type AgentsConfig struct {
	Defaults AgentDefaults `json:"defaults"`
}

// AgentDefaults defines default settings for all agents.
type AgentDefaults struct {
	Workspace string `json:"workspace"`
}

// GenerateConfig creates an OpenClaw configuration JSON with the given auth token.
//
// The config uses:
//   - gateway.mode: "local" (required for gateway to start)
//   - gateway.port: 18789 (default OpenClaw port)
//   - gateway.bind: "lan" (maps to 0.0.0.0 -- NOT literal "0.0.0.0")
//   - gateway.auth.mode: "token" (required for non-loopback bind)
//   - gateway.auth.token: the provided token
//   - agents.defaults.workspace: "~/.openclaw/workspace"
func GenerateConfig(token string) ([]byte, error) {
	cfg := OpenClawConfig{
		Gateway: GatewayConfig{
			Mode: "local",
			Port: 18789,
			Bind: "lan",
			Auth: GatewayAuth{
				Mode:  "token",
				Token: token,
			},
		},
		Agents: AgentsConfig{
			Defaults: AgentDefaults{
				Workspace: "~/.openclaw/workspace",
			},
		},
	}
	return json.MarshalIndent(cfg, "", "  ")
}

// DashboardURL returns the OpenClaw dashboard URL for a given instance.
// The token is passed as a URL fragment (not a query parameter) so it is not
// sent to the server in HTTP requests -- the UI reads it from the fragment
// and stores it in localStorage.
func DashboardURL(publicIP, token string) string {
	return fmt.Sprintf("http://%s:18789/#token=%s", publicIP, token)
}
