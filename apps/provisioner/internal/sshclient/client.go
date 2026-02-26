// Package sshclient provides a reusable SSH client for executing commands
// and writing files on provisioned VMs.
//
// The client wraps golang.org/x/crypto/ssh with convenience methods for the
// provisioner's post-boot configuration workflow: connect with retry, execute
// commands, write files, and wait for cloud-init completion.
//
// Key design: each Exec call creates a new SSH session on the same connection.
// This gives clean exit codes per command without shell state leakage.
package sshclient

import (
	"context"
	"fmt"
	"log/slog"
	"math"
	"strings"
	"time"

	"golang.org/x/crypto/ssh"
)

// Client wraps an SSH connection with logging and convenience methods.
type Client struct {
	client *ssh.Client
	logger *slog.Logger
}

// Dial connects to a remote host via SSH using the provided PEM-encoded
// private key. The connection authenticates as root (Hetzner Ubuntu default).
func Dial(ip, privateKeyPEM string, logger *slog.Logger) (*Client, error) {
	signer, err := ssh.ParsePrivateKey([]byte(privateKeyPEM))
	if err != nil {
		return nil, fmt.Errorf("parse SSH key: %w", err)
	}

	config := &ssh.ClientConfig{
		User:            "root",
		Auth:            []ssh.AuthMethod{ssh.PublicKeys(signer)},
		HostKeyCallback: ssh.InsecureIgnoreHostKey(), // TODO: replace with TOFU or host key retrieval before production
		Timeout:         10 * time.Second,
	}

	client, err := ssh.Dial("tcp", ip+":22", config)
	if err != nil {
		return nil, fmt.Errorf("SSH dial %s: %w", ip, err)
	}

	return &Client{client: client, logger: logger}, nil
}

// DialWithRetry attempts to connect via SSH with exponential backoff.
// Retries are necessary because sshd may take time to start even after
// Hetzner reports the server as running.
//
// Backoff schedule: 1s, 2s, 4s, 8s, 16s, ...
func DialWithRetry(ctx context.Context, ip, privateKeyPEM string, maxRetries int, logger *slog.Logger) (*Client, error) {
	var lastErr error

	for i := 0; i < maxRetries; i++ {
		if i > 0 {
			backoff := time.Duration(math.Pow(2, float64(i))) * time.Second
			logger.Debug("retrying SSH connection",
				"attempt", i+1,
				"max_retries", maxRetries,
				"backoff", backoff,
				"ip", ip,
			)

			select {
			case <-ctx.Done():
				return nil, fmt.Errorf("SSH connect to %s cancelled: %w", ip, ctx.Err())
			case <-time.After(backoff):
			}
		}

		client, err := Dial(ip, privateKeyPEM, logger)
		if err == nil {
			logger.Info("SSH connected", "ip", ip, "attempt", i+1)
			return client, nil
		}

		lastErr = err
		logger.Debug("SSH connection failed",
			"attempt", i+1,
			"ip", ip,
			"error", err,
		)
	}

	return nil, fmt.Errorf("SSH connect to %s after %d retries: %w", ip, maxRetries, lastErr)
}

// Close closes the underlying SSH connection.
func (c *Client) Close() error {
	return c.client.Close()
}

// Exec runs a command on the remote host and returns the combined
// stdout+stderr output. Each call creates a new SSH session on the
// same connection, providing clean exit codes per command.
func (c *Client) Exec(cmd string) (string, error) {
	session, err := c.client.NewSession()
	if err != nil {
		return "", fmt.Errorf("create session: %w", err)
	}
	defer session.Close()

	output, err := session.CombinedOutput(cmd)
	if err != nil {
		return string(output), fmt.Errorf("exec %q: %w (output: %s)", cmd, err, output)
	}

	return string(output), nil
}

// WriteFile creates a file at the given path on the remote host with the
// specified content and permissions. Uses a heredoc to avoid shell escaping
// issues with JSON and other structured content.
func (c *Client) WriteFile(path, content, mode string) error {
	cmd := fmt.Sprintf("mkdir -p $(dirname %s) && cat > %s << 'CLAWDBOT_EOF'\n%s\nCLAWDBOT_EOF\nchmod %s %s",
		path, path, content, mode, path)
	_, err := c.Exec(cmd)
	return err
}

// WaitCloudInit blocks until cloud-init reaches a terminal state (done or error).
//
// CRITICAL: Do NOT just check TCP port 22. SSH may be ready before cloud-init
// finishes installing packages (Node.js, OpenClaw). Always use this method
// before proceeding with post-boot configuration.
func (c *Client) WaitCloudInit(ctx context.Context) error {
	type result struct {
		output string
		err    error
	}

	ch := make(chan result, 1)
	go func() {
		out, err := c.Exec("cloud-init status --wait")
		ch <- result{out, err}
	}()

	select {
	case res := <-ch:
		if res.err != nil {
			return fmt.Errorf("cloud-init wait: %w", res.err)
		}
		c.logger.Info("cloud-init completed", "output", strings.TrimSpace(res.output))

		if strings.Contains(res.output, "status: error") {
			return fmt.Errorf("cloud-init finished with errors: %s", res.output)
		}
		return nil

	case <-ctx.Done():
		return fmt.Errorf("cloud-init wait cancelled: %w", ctx.Err())
	}
}
