package hetzner

import (
	"strings"
	"testing"

	"github.com/clawdbot/provisioner/internal/provider"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Compile-time check: HetznerProvider must implement provider.Provider.
var _ provider.Provider = (*HetznerProvider)(nil)

func TestBuildLabels(t *testing.T) {
	labels := buildLabels("test-instance-123")

	assert.Equal(t, "clawdbot", labels["managed-by"])
	assert.Equal(t, "test-instance-123", labels["instance-id"])
	assert.Len(t, labels, 2)
}

func TestBuildLabelsUUID(t *testing.T) {
	labels := buildLabels("550e8400-e29b-41d4-a716-446655440000")

	assert.Equal(t, "clawdbot", labels["managed-by"])
	assert.Equal(t, "550e8400-e29b-41d4-a716-446655440000", labels["instance-id"])
}

func TestGenerateSSHKeyPair(t *testing.T) {
	kp, err := provider.GenerateSSHKeyPair("test-comment")
	require.NoError(t, err)
	require.NotNil(t, kp)

	// Public key should be in OpenSSH authorized_keys format.
	assert.True(t, strings.HasPrefix(kp.PublicKey, "ssh-ed25519 "),
		"public key should start with 'ssh-ed25519 ', got: %s", kp.PublicKey)

	// Private key should be in OpenSSH PEM format.
	assert.True(t, strings.HasPrefix(kp.PrivateKey, "-----BEGIN OPENSSH PRIVATE KEY-----"),
		"private key should start with PEM header, got: %s", kp.PrivateKey[:50])
	assert.True(t, strings.Contains(kp.PrivateKey, "-----END OPENSSH PRIVATE KEY-----"),
		"private key should contain PEM footer")
}

func TestGenerateSSHKeyPairUniqueness(t *testing.T) {
	kp1, err := provider.GenerateSSHKeyPair("key-1")
	require.NoError(t, err)

	kp2, err := provider.GenerateSSHKeyPair("key-2")
	require.NoError(t, err)

	// Each call should produce a different key pair.
	assert.NotEqual(t, kp1.PublicKey, kp2.PublicKey)
	assert.NotEqual(t, kp1.PrivateKey, kp2.PrivateKey)
}

func TestNewHetznerProvider(t *testing.T) {
	hp := NewHetznerProvider("test-token")
	require.NotNil(t, hp)
	require.NotNil(t, hp.client)
}
