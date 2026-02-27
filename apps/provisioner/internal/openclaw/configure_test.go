package openclaw_test

import (
	"encoding/json"
	"testing"

	"github.com/clawdbot/provisioner/internal/openclaw"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGenerateToken(t *testing.T) {
	token1, err := openclaw.GenerateToken()
	require.NoError(t, err, "GenerateToken should not error")
	assert.Len(t, token1, 64, "token should be 64 hex chars (32 bytes)")

	token2, err := openclaw.GenerateToken()
	require.NoError(t, err, "second GenerateToken should not error")
	assert.Len(t, token2, 64, "second token should be 64 hex chars")

	assert.NotEqual(t, token1, token2, "two tokens should be different (not deterministic)")
}

func TestGenerateConfig(t *testing.T) {
	configJSON, err := openclaw.GenerateConfig("test-token-abc")
	require.NoError(t, err, "GenerateConfig should not error")

	// Verify it's valid JSON.
	var raw map[string]interface{}
	err = json.Unmarshal(configJSON, &raw)
	require.NoError(t, err, "output should be valid JSON")

	// Unmarshal into the typed struct for field verification.
	var cfg openclaw.OpenClawConfig
	err = json.Unmarshal(configJSON, &cfg)
	require.NoError(t, err, "should unmarshal into OpenClawConfig")

	assert.Equal(t, "local", cfg.Gateway.Mode)
	assert.Equal(t, "lan", cfg.Gateway.Bind, "bind must be 'lan', NOT '0.0.0.0'")
	assert.Equal(t, "test-token-abc", cfg.Gateway.Auth.Token)
	assert.Equal(t, 18789, cfg.Gateway.Port)
	assert.Equal(t, "token", cfg.Gateway.Auth.Mode)
	assert.Equal(t, "~/.openclaw/workspace", cfg.Agents.Defaults.Workspace)
}

func TestGenerateConfigStrictSchema(t *testing.T) {
	configJSON, err := openclaw.GenerateConfig("strict-test-token")
	require.NoError(t, err)

	// Unmarshal into generic map and walk all keys to verify only known keys exist.
	var raw map[string]interface{}
	err = json.Unmarshal(configJSON, &raw)
	require.NoError(t, err)

	// Top-level keys.
	allowedTopLevel := map[string]bool{"gateway": true, "agents": true}
	for key := range raw {
		assert.True(t, allowedTopLevel[key], "unexpected top-level key: %s", key)
	}

	// Gateway keys.
	gateway, ok := raw["gateway"].(map[string]interface{})
	require.True(t, ok, "gateway should be an object")
	allowedGateway := map[string]bool{"mode": true, "port": true, "bind": true, "auth": true}
	for key := range gateway {
		assert.True(t, allowedGateway[key], "unexpected gateway key: %s", key)
	}

	// Gateway.auth keys.
	auth, ok := gateway["auth"].(map[string]interface{})
	require.True(t, ok, "gateway.auth should be an object")
	allowedAuth := map[string]bool{"mode": true, "token": true}
	for key := range auth {
		assert.True(t, allowedAuth[key], "unexpected gateway.auth key: %s", key)
	}

	// Agents keys.
	agents, ok := raw["agents"].(map[string]interface{})
	require.True(t, ok, "agents should be an object")
	allowedAgents := map[string]bool{"defaults": true}
	for key := range agents {
		assert.True(t, allowedAgents[key], "unexpected agents key: %s", key)
	}

	// Agents.defaults keys.
	defaults, ok := agents["defaults"].(map[string]interface{})
	require.True(t, ok, "agents.defaults should be an object")
	allowedDefaults := map[string]bool{"workspace": true}
	for key := range defaults {
		assert.True(t, allowedDefaults[key], "unexpected agents.defaults key: %s", key)
	}
}

func TestDashboardURL(t *testing.T) {
	url := openclaw.DashboardURL("1.2.3.4", "abc123")
	assert.Equal(t, "http://1.2.3.4:18789/#token=abc123", url)
}

func TestSystemdUnit(t *testing.T) {
	unit := openclaw.SystemdUnit

	assert.Contains(t, unit, "[Unit]")
	assert.Contains(t, unit, "[Service]")
	assert.Contains(t, unit, "[Install]")
	assert.Contains(t, unit, "ExecStart=/usr/local/bin/openclaw gateway --port 18789")
	assert.Contains(t, unit, "Restart=always")
	assert.Contains(t, unit, "WantedBy=multi-user.target", "must be system-level, NOT default.target")
	assert.Contains(t, unit, "Environment=HOME=/root")
}

func TestInstallCommands(t *testing.T) {
	cmds := openclaw.InstallCommands()
	require.Len(t, cmds, 3, "should return 3 install commands")

	assert.Contains(t, cmds[0], "/etc/systemd/system/openclaw-gateway.service",
		"first command should write the service file")
	assert.Equal(t, "systemctl daemon-reload", cmds[1],
		"second command should reload systemd")
	assert.Equal(t, "systemctl enable --now openclaw-gateway.service", cmds[2],
		"third command should enable and start the service")
}
