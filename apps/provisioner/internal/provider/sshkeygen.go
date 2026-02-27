package provider

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/pem"
	"fmt"

	"golang.org/x/crypto/ssh"
)

// SSHKeyPair holds an ed25519 SSH key pair in OpenSSH format.
type SSHKeyPair struct {
	PublicKey  string // OpenSSH authorized_keys format (ssh-ed25519 ...)
	PrivateKey string // OpenSSH PEM format (-----BEGIN OPENSSH PRIVATE KEY-----)
}

// GenerateSSHKeyPair creates a new ed25519 SSH key pair. The comment is
// embedded in the public key and private key PEM block (e.g. "clawdbot-<uuid>").
func GenerateSSHKeyPair(comment string) (*SSHKeyPair, error) {
	pubKey, privKey, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("generate ed25519 key: %w", err)
	}

	sshPubKey, err := ssh.NewPublicKey(pubKey)
	if err != nil {
		return nil, fmt.Errorf("create SSH public key: %w", err)
	}

	authorizedKey := string(ssh.MarshalAuthorizedKey(sshPubKey))

	pemBlock, err := ssh.MarshalPrivateKey(privKey, comment)
	if err != nil {
		return nil, fmt.Errorf("marshal private key: %w", err)
	}

	privateKeyPEM := string(pem.EncodeToMemory(pemBlock))

	return &SSHKeyPair{
		PublicKey:  authorizedKey,
		PrivateKey: privateKeyPEM,
	}, nil
}
