package provider

import (
	"context"
	"time"
)

// ProvisionOpts contains the parameters for provisioning a new server.
// ID fields are strings to keep the interface cloud-agnostic; implementations
// convert to their native ID types internally.
type ProvisionOpts struct {
	InstanceID   string
	ServerType   string            // e.g. "cx23", "cx33", "cx43"
	Image        string            // e.g. "ubuntu-24.04"
	Location     string            // e.g. "hel1"
	SSHPublicKey string            // OpenSSH authorized_keys format
	UserData     string            // cloud-init script
	Labels       map[string]string // e.g. {"managed-by": "clawdbot", "instance-id": "<uuid>"}
	VolumeSize   int               // size in GB
}

// ProvisionResult contains the IDs and metadata returned after a successful provision.
type ProvisionResult struct {
	ServerID  string
	VolumeID  string
	SSHKeyID  string
	PublicIP  string
	CreatedAt time.Time
}

// ServerStatus represents the current state of a server.
type ServerStatus struct {
	ServerID string
	State    string // e.g. "running", "off", "initializing"
	PublicIP string
}

// Provider abstracts cloud operations so the provisioner can work with any
// cloud provider. The sole implementation in Phase 1 is Hetzner.
type Provider interface {
	Provision(ctx context.Context, opts ProvisionOpts) (*ProvisionResult, error)
	Delete(ctx context.Context, serverID, volumeID, sshKeyID string) error
	GetStatus(ctx context.Context, serverID string) (*ServerStatus, error)
	PowerOn(ctx context.Context, serverID string) error
	PowerOff(ctx context.Context, serverID string) error
	Reboot(ctx context.Context, serverID string) error
}
