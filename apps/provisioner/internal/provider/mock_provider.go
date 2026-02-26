package provider

import (
	"context"
	"sync/atomic"
	"time"
)

// Compile-time interface check.
var _ Provider = (*MockProvider)(nil)

// MockProvider is a configurable mock implementation of Provider for testing.
// It tracks call counts and allows injecting custom behavior or failures.
type MockProvider struct {
	// ProvisionFunc overrides the default Provision behavior when set.
	ProvisionFunc func(ctx context.Context, opts ProvisionOpts) (*ProvisionResult, error)
	// DeleteFunc overrides the default Delete behavior when set.
	DeleteFunc func(ctx context.Context, serverID, volumeID, sshKeyID string) error
	// ProvisionDelay is the simulated provision time (default 100ms).
	ProvisionDelay time.Duration
	// ShouldFail makes Provision return an error when true.
	ShouldFail bool
	// FailAtStep simulates failure at a specific step (unused in basic mock).
	FailAtStep string

	// provisionCalls tracks Provision invocations (atomic for thread safety).
	provisionCalls atomic.Int64
	// deleteCalls tracks Delete invocations (atomic for thread safety).
	deleteCalls atomic.Int64
}

// NewMockProvider returns a MockProvider with sensible defaults:
// succeeds with a 100ms delay.
func NewMockProvider() *MockProvider {
	return &MockProvider{
		ProvisionDelay: 100 * time.Millisecond,
	}
}

// ProvisionCalls returns the number of times Provision was called.
func (m *MockProvider) ProvisionCalls() int {
	return int(m.provisionCalls.Load())
}

// DeleteCalls returns the number of times Delete was called.
func (m *MockProvider) DeleteCalls() int {
	return int(m.deleteCalls.Load())
}

// Provision creates fake resources or returns an error based on configuration.
func (m *MockProvider) Provision(ctx context.Context, opts ProvisionOpts) (*ProvisionResult, error) {
	m.provisionCalls.Add(1)

	if m.ShouldFail {
		return nil, &ProvisionError{Step: "provision", Err: "mock provider configured to fail"}
	}

	if m.ProvisionFunc != nil {
		return m.ProvisionFunc(ctx, opts)
	}

	// Simulate work.
	select {
	case <-time.After(m.ProvisionDelay):
	case <-ctx.Done():
		return nil, ctx.Err()
	}

	return &ProvisionResult{
		ServerID:  "srv-123",
		VolumeID:  "vol-456",
		SSHKeyID:  "key-789",
		PublicIP:   "1.2.3.4",
		CreatedAt: time.Now().UTC(),
	}, nil
}

// Delete records the call and delegates to DeleteFunc if set, otherwise returns nil.
func (m *MockProvider) Delete(ctx context.Context, serverID, volumeID, sshKeyID string) error {
	m.deleteCalls.Add(1)

	if m.DeleteFunc != nil {
		return m.DeleteFunc(ctx, serverID, volumeID, sshKeyID)
	}

	return nil
}

// GetStatus returns a running server status.
func (m *MockProvider) GetStatus(ctx context.Context, serverID string) (*ServerStatus, error) {
	return &ServerStatus{
		ServerID: serverID,
		State:    "running",
		PublicIP: "1.2.3.4",
	}, nil
}

// PowerOn is a no-op for tests.
func (m *MockProvider) PowerOn(ctx context.Context, serverID string) error {
	return nil
}

// PowerOff is a no-op for tests.
func (m *MockProvider) PowerOff(ctx context.Context, serverID string) error {
	return nil
}

// Reboot is a no-op for tests.
func (m *MockProvider) Reboot(ctx context.Context, serverID string) error {
	return nil
}

// ProvisionError is a simple error type for mock failures.
type ProvisionError struct {
	Step string
	Err  string
}

func (e *ProvisionError) Error() string {
	return e.Step + ": " + e.Err
}
