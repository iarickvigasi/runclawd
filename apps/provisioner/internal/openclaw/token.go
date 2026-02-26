// Package openclaw provides OpenClaw gateway configuration, token generation,
// and systemd service management for provisioned VMs.
package openclaw

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
)

// GenerateToken produces a cryptographically secure 256-bit (32-byte) token
// encoded as a 64-character hex string. Uses crypto/rand for security-critical
// randomness -- math/rand must NOT be used for auth tokens.
func GenerateToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("generate token: %w", err)
	}
	return hex.EncodeToString(b), nil
}
