package openclaw

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/clawdbot/provisioner/internal/sshclient"
)

// ConfigureOpts contains the parameters for configuring OpenClaw on a VM.
type ConfigureOpts struct {
	IP            string       // Public IP of the VM
	PrivateKeyPEM string       // SSH private key from provisioning
	AnthropicKey  string       // API key (may be empty)
	Logger        *slog.Logger
}

// ConfigureResult contains the outputs of a successful VM configuration.
type ConfigureResult struct {
	Token        string // Generated auth token
	DashboardURL string // Full dashboard URL
}

// ConfigureVM orchestrates the full post-boot configuration of OpenClaw on a
// provisioned VM. It connects via SSH, waits for cloud-init, writes the config
// and .env files, installs the systemd service, and verifies the gateway is
// healthy.
//
// This is the core of Phase 2 -- the caller (provisioner) just needs to call
// this once after resource creation and check the error.
func ConfigureVM(ctx context.Context, opts ConfigureOpts) (*ConfigureResult, error) {
	logger := opts.Logger

	// Step 1: SSH connect with retry (10 retries ~30s of backoff).
	logger.Info("connecting to VM via SSH", "ip", opts.IP)
	client, err := sshclient.DialWithRetry(ctx, opts.IP, opts.PrivateKeyPEM, 10, logger)
	if err != nil {
		return nil, fmt.Errorf("SSH connect: %w", err)
	}
	defer client.Close()

	// Step 2: Wait for cloud-init to complete (Node.js + OpenClaw install).
	logger.Info("waiting for cloud-init to complete", "ip", opts.IP)
	if err := client.WaitCloudInit(ctx); err != nil {
		return nil, fmt.Errorf("wait cloud-init: %w", err)
	}
	logger.Info("cloud-init complete, proceeding with configuration", "ip", opts.IP)

	// Step 3: Generate auth token.
	token, err := GenerateToken()
	if err != nil {
		return nil, fmt.Errorf("generate token: %w", err)
	}

	// Step 4: Write OpenClaw config file.
	configJSON, err := GenerateConfig(token)
	if err != nil {
		return nil, fmt.Errorf("generate config: %w", err)
	}
	if err := client.WriteFile("/root/.openclaw/openclaw.json", string(configJSON), "0600"); err != nil {
		return nil, fmt.Errorf("write openclaw config: %w", err)
	}
	logger.Debug("wrote openclaw.json", "ip", opts.IP)

	// Step 5: Write .env file with Anthropic API key.
	envContent := fmt.Sprintf("ANTHROPIC_API_KEY=%s\n", opts.AnthropicKey)
	if err := client.WriteFile("/root/.openclaw/.env", envContent, "0600"); err != nil {
		return nil, fmt.Errorf("write .env file: %w", err)
	}
	logger.Debug("wrote .env file", "ip", opts.IP)

	// Step 6: Install systemd service.
	for _, cmd := range InstallCommands() {
		logger.Debug("executing install command", "cmd", cmd, "ip", opts.IP)
		if output, err := client.Exec(cmd); err != nil {
			return nil, fmt.Errorf("install systemd service (cmd: %s): %w (output: %s)", cmd, err, output)
		}
	}
	logger.Info("systemd service installed and started", "ip", opts.IP)

	// Step 7: Internal health check over SSH.
	if err := waitForHealth(ctx, client, logger, opts.IP); err != nil {
		return nil, fmt.Errorf("internal health check: %w", err)
	}

	return &ConfigureResult{
		Token:        token,
		DashboardURL: DashboardURL(opts.IP, token),
	}, nil
}

// waitForHealth retries `openclaw health --json` over SSH until success or
// max retries exceeded. Waits 3 seconds between attempts.
func waitForHealth(ctx context.Context, client *sshclient.Client, logger *slog.Logger, ip string) error {
	const maxRetries = 3
	const retryDelay = 3 * time.Second

	// Initial wait for the service to start.
	select {
	case <-time.After(retryDelay):
	case <-ctx.Done():
		return fmt.Errorf("health check cancelled: %w", ctx.Err())
	}

	var lastErr error
	for i := 0; i < maxRetries; i++ {
		output, err := client.Exec("openclaw health --json")
		if err == nil {
			logger.Info("OpenClaw health check passed", "ip", ip, "output", output)
			return nil
		}

		lastErr = err
		logger.Debug("health check attempt failed",
			"attempt", i+1,
			"max_retries", maxRetries,
			"ip", ip,
			"error", err,
		)

		if i < maxRetries-1 {
			select {
			case <-time.After(retryDelay):
			case <-ctx.Done():
				return fmt.Errorf("health check cancelled: %w", ctx.Err())
			}
		}
	}

	return fmt.Errorf("openclaw health check failed after %d attempts: %w", maxRetries, lastErr)
}
