package hetzner

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"github.com/clawdbot/provisioner/internal/provider"
	"github.com/hetznercloud/hcloud-go/v2/hcloud"
	"github.com/hetznercloud/hcloud-go/v2/hcloud/exp/actionutil"
)

// HetznerProvider implements the provider.Provider interface using the
// Hetzner Cloud API via hcloud-go v2.
type HetznerProvider struct {
	client *hcloud.Client
}

// NewHetznerProvider creates a new HetznerProvider with the given API token.
func NewHetznerProvider(token string) *HetznerProvider {
	client := hcloud.NewClient(hcloud.WithToken(token))
	return &HetznerProvider{client: client}
}

// buildLabels returns the standard label set for all Hetzner resources.
// Every resource created by this provider is tagged with managed-by=clawdbot
// and instance-id=<id> for orphan reconciliation (PROV-06).
func buildLabels(instanceID string) map[string]string {
	return map[string]string{
		"managed-by":  "clawdbot",
		"instance-id": instanceID,
	}
}

// Provision creates a Hetzner SSH key, server, and volume for the given
// instance. All resources are tagged with consistent labels. The method
// blocks until all Hetzner actions complete.
func (h *HetznerProvider) Provision(ctx context.Context, opts provider.ProvisionOpts) (*provider.ProvisionResult, error) {
	labels := buildLabels(opts.InstanceID)

	// 1. Create SSH key on Hetzner.
	sshKeyResult, _, err := h.client.SSHKey.Create(ctx, hcloud.SSHKeyCreateOpts{
		Name:      fmt.Sprintf("clawdbot-%s", opts.InstanceID),
		PublicKey: opts.SSHPublicKey,
		Labels:    labels,
	})
	if err != nil {
		return nil, fmt.Errorf("create SSH key: %w", err)
	}

	// 2. Create server with the SSH key.
	startAfterCreate := true
	serverResult, _, err := h.client.Server.Create(ctx, hcloud.ServerCreateOpts{
		Name:             fmt.Sprintf("clawdbot-%s", opts.InstanceID),
		ServerType:       &hcloud.ServerType{Name: opts.ServerType},
		Image:            &hcloud.Image{Name: opts.Image},
		Location:         &hcloud.Location{Name: opts.Location},
		SSHKeys:          []*hcloud.SSHKey{{ID: sshKeyResult.ID}},
		UserData:         opts.UserData,
		StartAfterCreate: &startAfterCreate,
		Labels:           labels,
	})
	if err != nil {
		return nil, fmt.Errorf("create server: %w", err)
	}

	// CRITICAL: Wait for ALL server actions (Pitfall 1 from RESEARCH.md).
	err = h.client.Action.WaitFor(ctx, actionutil.AppendNext(serverResult.Action, serverResult.NextActions)...)
	if err != nil {
		return nil, fmt.Errorf("wait for server creation: %w", err)
	}

	// 3. Create volume attached to the server.
	automount := true
	format := "ext4"
	volumeResult, _, err := h.client.Volume.Create(ctx, hcloud.VolumeCreateOpts{
		Name:      fmt.Sprintf("clawdbot-data-%s", opts.InstanceID),
		Size:      opts.VolumeSize,
		Server:    serverResult.Server,
		Format:    &format,
		Automount: &automount,
		Labels:    labels,
	})
	if err != nil {
		return nil, fmt.Errorf("create volume: %w", err)
	}

	// Wait for volume actions (attach + format).
	allVolumeActions := append([]*hcloud.Action{volumeResult.Action}, volumeResult.NextActions...)
	err = h.client.Action.WaitFor(ctx, allVolumeActions...)
	if err != nil {
		return nil, fmt.Errorf("wait for volume creation: %w", err)
	}

	return &provider.ProvisionResult{
		ServerID:  strconv.FormatInt(serverResult.Server.ID, 10),
		VolumeID:  strconv.FormatInt(volumeResult.Volume.ID, 10),
		SSHKeyID:  strconv.FormatInt(sshKeyResult.ID, 10),
		PublicIP:  serverResult.Server.PublicNet.IPv4.IP.String(),
		CreatedAt: time.Now().UTC(),
	}, nil
}

// Delete removes a server, its attached volume, and its SSH key from Hetzner.
// It detaches the volume before deleting it (Pitfall 4). Not-found errors are
// handled gracefully since resources may have already been cleaned up.
func (h *HetznerProvider) Delete(ctx context.Context, serverID, volumeID, sshKeyID string) error {
	srvID, _ := strconv.ParseInt(serverID, 10, 64)
	volID, _ := strconv.ParseInt(volumeID, 10, 64)
	keyID, _ := strconv.ParseInt(sshKeyID, 10, 64)

	// 1. Detach volume (must be done before deletion).
	if volID > 0 {
		action, _, err := h.client.Volume.Detach(ctx, &hcloud.Volume{ID: volID})
		if err != nil && !hcloud.IsError(err, hcloud.ErrorCodeNotFound) {
			return fmt.Errorf("detach volume: %w", err)
		}
		if action != nil {
			_ = h.client.Action.WaitFor(ctx, action)
		}

		// 2. Delete volume.
		_, err = h.client.Volume.Delete(ctx, &hcloud.Volume{ID: volID})
		if err != nil && !hcloud.IsError(err, hcloud.ErrorCodeNotFound) {
			return fmt.Errorf("delete volume: %w", err)
		}
	}

	// 3. Delete server.
	if srvID > 0 {
		_, _, err := h.client.Server.DeleteWithResult(ctx, &hcloud.Server{ID: srvID})
		if err != nil && !hcloud.IsError(err, hcloud.ErrorCodeNotFound) {
			return fmt.Errorf("delete server: %w", err)
		}
	}

	// 4. Delete SSH key.
	if keyID > 0 {
		_, err := h.client.SSHKey.Delete(ctx, &hcloud.SSHKey{ID: keyID})
		if err != nil && !hcloud.IsError(err, hcloud.ErrorCodeNotFound) {
			return fmt.Errorf("delete SSH key: %w", err)
		}
	}

	return nil
}

// GetStatus returns the current status and public IP of a Hetzner server.
func (h *HetznerProvider) GetStatus(ctx context.Context, serverID string) (*provider.ServerStatus, error) {
	id, err := strconv.ParseInt(serverID, 10, 64)
	if err != nil {
		return nil, fmt.Errorf("parse server ID: %w", err)
	}

	server, _, err := h.client.Server.GetByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("get server: %w", err)
	}
	if server == nil {
		return nil, fmt.Errorf("server %s not found", serverID)
	}

	return &provider.ServerStatus{
		ServerID: serverID,
		State:    string(server.Status),
		PublicIP: server.PublicNet.IPv4.IP.String(),
	}, nil
}

// PowerOn starts a Hetzner server and waits for the action to complete.
func (h *HetznerProvider) PowerOn(ctx context.Context, serverID string) error {
	id, err := strconv.ParseInt(serverID, 10, 64)
	if err != nil {
		return fmt.Errorf("parse server ID: %w", err)
	}

	action, _, err := h.client.Server.Poweron(ctx, &hcloud.Server{ID: id})
	if err != nil {
		return fmt.Errorf("power on server: %w", err)
	}

	return h.client.Action.WaitFor(ctx, action)
}

// PowerOff stops a Hetzner server and waits for the action to complete.
func (h *HetznerProvider) PowerOff(ctx context.Context, serverID string) error {
	id, err := strconv.ParseInt(serverID, 10, 64)
	if err != nil {
		return fmt.Errorf("parse server ID: %w", err)
	}

	action, _, err := h.client.Server.Poweroff(ctx, &hcloud.Server{ID: id})
	if err != nil {
		return fmt.Errorf("power off server: %w", err)
	}

	return h.client.Action.WaitFor(ctx, action)
}

// Reboot restarts a Hetzner server and waits for the action to complete.
func (h *HetznerProvider) Reboot(ctx context.Context, serverID string) error {
	id, err := strconv.ParseInt(serverID, 10, 64)
	if err != nil {
		return fmt.Errorf("parse server ID: %w", err)
	}

	action, _, err := h.client.Server.Reboot(ctx, &hcloud.Server{ID: id})
	if err != nil {
		return fmt.Errorf("reboot server: %w", err)
	}

	return h.client.Action.WaitFor(ctx, action)
}
