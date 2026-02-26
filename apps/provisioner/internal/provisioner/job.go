package provisioner

import "time"

// JobStatus represents the current state of a provisioning job.
type JobStatus string

const (
	StatusPending        JobStatus = "pending"
	StatusRunning        JobStatus = "running"
	StatusDone           JobStatus = "done"
	StatusError          JobStatus = "error"
	StatusDeprovisioning JobStatus = "deprovisioning"
)

// Job tracks the state and progress of a provisioning or deprovisioning operation.
type Job struct {
	InstanceID    string    `json:"instance_id"`
	Status        JobStatus `json:"status"`
	Step          string    `json:"step"`                        // e.g. creating_ssh_key, creating_server, creating_volume, complete
	Percent       int       `json:"percent"`
	Message       string    `json:"message"`
	ServerID      string    `json:"server_id,omitempty"`
	VolumeID      string    `json:"volume_id,omitempty"`
	SSHKeyID      string    `json:"ssh_key_id,omitempty"`
	PublicIP      string    `json:"public_ip,omitempty"`
	SSHPrivateKey string    `json:"ssh_private_key,omitempty"` // PEM format, returned to caller
	Token         string    `json:"token,omitempty"`           // OpenClaw auth token (returned to Fastify in Phase 3)
	DashboardURL  string    `json:"dashboard_url,omitempty"`   // Full URL: http://<ip>:18789/#token=<token>
	Error         string    `json:"error,omitempty"`
	UpdatedAt     time.Time `json:"updated_at"`
}
