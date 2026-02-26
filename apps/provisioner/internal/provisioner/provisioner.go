package provisioner

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/clawdbot/provisioner/internal/cloudinit"
	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/openclaw"
	"github.com/clawdbot/provisioner/internal/provider"
)

const (
	provisionTimeout   = 15 * time.Minute
	deprovisionTimeout = 5 * time.Minute
)

// ConfigureFunc is the signature for the VM configuration step. The default
// implementation calls openclaw.ConfigureVM. Tests can inject a mock to avoid
// requiring a real SSH connection.
type ConfigureFunc func(ctx context.Context, opts openclaw.ConfigureOpts) (*openclaw.ConfigureResult, error)

// VerifyHealthFunc is the signature for the external health verification step.
// The default implementation performs HTTP GET to port 18789. Tests can inject
// a mock to avoid requiring a running gateway.
type VerifyHealthFunc func(ctx context.Context, publicIP string) error

// Provisioner orchestrates async provisioning and deprovisioning using a
// Provider for cloud operations and a Store for job state tracking.
type Provisioner struct {
	provider        provider.Provider
	store           *Store
	config          *config.Config
	logger          *slog.Logger
	configureFunc   ConfigureFunc   // nil = use openclaw.ConfigureVM
	verifyHealthFunc VerifyHealthFunc // nil = use verifyExternalHealth
}

// NewProvisioner creates a new Provisioner with the given dependencies.
func NewProvisioner(p provider.Provider, s *Store, cfg *config.Config, logger *slog.Logger) *Provisioner {
	return &Provisioner{
		provider: p,
		store:    s,
		config:   cfg,
		logger:   logger,
	}
}

// SetConfigureFunc sets a custom ConfigureFunc (used for testing).
func (p *Provisioner) SetConfigureFunc(fn ConfigureFunc) {
	p.configureFunc = fn
}

// SetVerifyHealthFunc sets a custom VerifyHealthFunc (used for testing).
func (p *Provisioner) SetVerifyHealthFunc(fn VerifyHealthFunc) {
	p.verifyHealthFunc = fn
}

// Store returns the underlying job store for read-only access (e.g. by HTTP handlers).
func (p *Provisioner) Store() *Store {
	return p.store
}

// StartProvision creates a pending job and launches a goroutine to perform
// the actual provisioning. It returns immediately (async pattern).
func (p *Provisioner) StartProvision(instanceID, serverType string, volumeSize int, region, userData string) {
	job := &Job{
		InstanceID: instanceID,
		Status:     StatusPending,
		Step:       "",
		Percent:    0,
		Message:    "provisioning queued",
		UpdatedAt:  time.Now().UTC(),
	}
	p.store.Set(job)

	go p.runProvision(instanceID, serverType, volumeSize, region, userData)
}

// runProvision executes the provisioning sequence in a goroutine with panic
// recovery. It generates an SSH key, calls the provider, configures OpenClaw
// via SSH, verifies the gateway is reachable, and updates the job at each step.
// On failure it triggers compensating transaction cleanup.
func (p *Provisioner) runProvision(instanceID, serverType string, volumeSize int, region, userData string) {
	ctx, cancel := context.WithTimeout(context.Background(), provisionTimeout)
	defer cancel()

	defer func() {
		if r := recover(); r != nil {
			p.logger.Error("panic in provisioning goroutine",
				"instance_id", instanceID,
				"panic", r,
			)
			job, ok := p.store.Get(instanceID)
			if ok {
				job.Status = StatusError
				job.Error = fmt.Sprintf("internal error: provisioning panicked: %v", r)
				job.UpdatedAt = time.Now().UTC()
				p.store.Set(job)
				p.cleanup(ctx, job)
			}
		}
	}()

	// Generate cloud-init user-data if not provided by caller.
	if userData == "" {
		userData = cloudinit.GenerateUserData()
	}

	// Step 1: Generate SSH key pair.
	p.updateJob(instanceID, StatusRunning, "creating_ssh_key", 10, "Generating SSH key pair...")

	keyPair, err := provider.GenerateSSHKeyPair("clawdbot-" + instanceID)
	if err != nil {
		p.failJob(ctx, instanceID, "generate SSH key", err)
		return
	}

	// Step 2: Create Hetzner resources (SSH key + server + volume).
	p.updateJob(instanceID, StatusRunning, "creating_resources", 30, "Creating Hetzner server and volume...")

	image := p.config.HetznerImage
	if image == "" {
		image = "ubuntu-24.04"
	}

	labels := map[string]string{
		"managed-by":  "clawdbot",
		"instance-id": instanceID,
	}

	result, err := p.provider.Provision(ctx, provider.ProvisionOpts{
		InstanceID:   instanceID,
		ServerType:   serverType,
		Image:        image,
		Location:     region,
		SSHPublicKey: keyPair.PublicKey,
		UserData:     userData,
		Labels:       labels,
		VolumeSize:   volumeSize,
	})
	if err != nil {
		p.failJob(ctx, instanceID, "provision resources", err)
		return
	}

	// Step 3: SSH + cloud-init wait + OpenClaw configuration.
	p.updateJob(instanceID, StatusRunning, "waiting_cloud_init", 50, "Connecting via SSH, waiting for cloud-init...")

	configureFn := p.configureFunc
	if configureFn == nil {
		configureFn = openclaw.ConfigureVM
	}

	configResult, err := configureFn(ctx, openclaw.ConfigureOpts{
		IP:            result.PublicIP,
		PrivateKeyPEM: keyPair.PrivateKey,
		AnthropicKey:  p.config.AnthropicAPIKey,
		Logger:        p.logger,
	})
	if err != nil {
		// Store resource IDs in job before failing so cleanup can delete them.
		if job, ok := p.store.Get(instanceID); ok {
			job.ServerID = result.ServerID
			job.VolumeID = result.VolumeID
			job.SSHKeyID = result.SSHKeyID
			job.PublicIP = result.PublicIP
			p.store.Set(job)
		}
		p.failJob(ctx, instanceID, "configure OpenClaw", err)
		return
	}

	// Step 4: OpenClaw configured, preparing health verification.
	p.updateJob(instanceID, StatusRunning, "configuring_openclaw", 70, "OpenClaw gateway configured, verifying...")

	// Step 5: External health verification.
	p.updateJob(instanceID, StatusRunning, "verifying_health", 90, "Verifying OpenClaw is reachable...")

	verifyFn := p.verifyHealthFunc
	if verifyFn == nil {
		verifyFn = verifyExternalHealth
	}

	if err := verifyFn(ctx, result.PublicIP); err != nil {
		// Store resource IDs in job before failing so cleanup can delete them.
		if job, ok := p.store.Get(instanceID); ok {
			job.ServerID = result.ServerID
			job.VolumeID = result.VolumeID
			job.SSHKeyID = result.SSHKeyID
			job.PublicIP = result.PublicIP
			p.store.Set(job)
		}
		p.failJob(ctx, instanceID, "verify external health", err)
		return
	}

	// Step 5: Mark complete with all resource IDs and OpenClaw details.
	job, ok := p.store.Get(instanceID)
	if !ok {
		p.logger.Error("job disappeared from store during provisioning", "instance_id", instanceID)
		return
	}

	job.Status = StatusDone
	job.Step = "complete"
	job.Percent = 100
	job.Message = "Provisioning complete"
	job.ServerID = result.ServerID
	job.VolumeID = result.VolumeID
	job.SSHKeyID = result.SSHKeyID
	job.PublicIP = result.PublicIP
	job.SSHPrivateKey = keyPair.PrivateKey
	job.Token = configResult.Token
	job.DashboardURL = configResult.DashboardURL
	job.UpdatedAt = time.Now().UTC()
	p.store.Set(job)

	p.logger.Info("provisioning complete",
		"instance_id", instanceID,
		"server_id", result.ServerID,
		"volume_id", result.VolumeID,
		"public_ip", result.PublicIP,
		"dashboard_url", configResult.DashboardURL,
	)
}

// verifyExternalHealth performs an HTTP GET to the OpenClaw gateway on port
// 18789 from outside the VM. This verifies the gateway is reachable through
// the firewall and bound to the correct interface.
func verifyExternalHealth(ctx context.Context, publicIP string) error {
	client := &http.Client{Timeout: 10 * time.Second}

	const maxRetries = 5
	const retryDelay = 3 * time.Second
	url := fmt.Sprintf("http://%s:18789/", publicIP)

	var lastErr error
	for i := 0; i < maxRetries; i++ {
		if i > 0 {
			select {
			case <-time.After(retryDelay):
			case <-ctx.Done():
				return fmt.Errorf("external health check cancelled: %w", ctx.Err())
			}
		}

		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return fmt.Errorf("create request: %w", err)
		}

		resp, err := client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}
		resp.Body.Close()

		if resp.StatusCode == http.StatusOK {
			return nil
		}

		lastErr = fmt.Errorf("unexpected status %d", resp.StatusCode)
	}

	return fmt.Errorf("gateway not reachable at %s after %d attempts: %w", url, maxRetries, lastErr)
}

// StartDeprovision launches a goroutine to destroy all resources for the
// given instance. Returns an error if the job is not found in the store.
func (p *Provisioner) StartDeprovision(instanceID string) error {
	job, ok := p.store.Get(instanceID)
	if !ok {
		return fmt.Errorf("job not found for instance %s", instanceID)
	}

	job.Status = StatusDeprovisioning
	job.Step = "deprovisioning"
	job.Message = "Destroying resources..."
	job.UpdatedAt = time.Now().UTC()
	p.store.Set(job)

	go p.runDeprovision(job)
	return nil
}

// runDeprovision executes the deprovisioning sequence in a goroutine with
// panic recovery. On success it removes the job from the store.
func (p *Provisioner) runDeprovision(job *Job) {
	ctx, cancel := context.WithTimeout(context.Background(), deprovisionTimeout)
	defer cancel()

	defer func() {
		if r := recover(); r != nil {
			p.logger.Error("panic in deprovisioning goroutine",
				"instance_id", job.InstanceID,
				"panic", r,
			)
			j, ok := p.store.Get(job.InstanceID)
			if ok {
				j.Status = StatusError
				j.Error = fmt.Sprintf("internal error: deprovisioning panicked: %v", r)
				j.UpdatedAt = time.Now().UTC()
				p.store.Set(j)
			}
		}
	}()

	p.logger.Info("starting deprovisioning", "instance_id", job.InstanceID)

	err := p.provider.Delete(ctx, job.ServerID, job.VolumeID, job.SSHKeyID)
	if err != nil {
		p.logger.Error("deprovisioning failed",
			"instance_id", job.InstanceID,
			"error", err,
		)
		j, ok := p.store.Get(job.InstanceID)
		if ok {
			j.Status = StatusError
			j.Error = fmt.Sprintf("deprovisioning failed: %v", err)
			j.UpdatedAt = time.Now().UTC()
			p.store.Set(j)
		}
		return
	}

	p.store.Delete(job.InstanceID)

	p.logger.Info("deprovisioning complete", "instance_id", job.InstanceID)
}

// cleanup performs compensating transactions: deletes any partially created
// resources. Cleanup errors are logged but do not propagate -- the original
// provisioning error is what matters.
func (p *Provisioner) cleanup(ctx context.Context, job *Job) {
	if job.ServerID == "" && job.VolumeID == "" && job.SSHKeyID == "" {
		return
	}

	p.logger.Info("starting cleanup of partial resources", "instance_id", job.InstanceID)

	err := p.provider.Delete(ctx, job.ServerID, job.VolumeID, job.SSHKeyID)
	if err != nil {
		p.logger.Error("cleanup failed",
			"instance_id", job.InstanceID,
			"error", err,
		)
	} else {
		p.logger.Info("cleanup successful", "instance_id", job.InstanceID)
	}
}

// updateJob is a helper that updates a job's status, step, percent, and message.
func (p *Provisioner) updateJob(instanceID string, status JobStatus, step string, percent int, message string) {
	job, ok := p.store.Get(instanceID)
	if !ok {
		return
	}
	job.Status = status
	job.Step = step
	job.Percent = percent
	job.Message = message
	job.UpdatedAt = time.Now().UTC()
	p.store.Set(job)
}

// failJob marks a job as error and triggers cleanup of any partial resources.
func (p *Provisioner) failJob(ctx context.Context, instanceID string, action string, err error) {
	p.logger.Error("provisioning failed",
		"instance_id", instanceID,
		"action", action,
		"error", err,
	)

	job, ok := p.store.Get(instanceID)
	if !ok {
		return
	}

	job.Status = StatusError
	job.Error = fmt.Sprintf("%s: %v", action, err)
	job.UpdatedAt = time.Now().UTC()
	p.store.Set(job)

	p.cleanup(ctx, job)
}
