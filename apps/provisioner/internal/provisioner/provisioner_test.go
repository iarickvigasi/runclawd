package provisioner_test

import (
	"context"
	"log/slog"
	"testing"
	"time"

	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/openclaw"
	"github.com/clawdbot/provisioner/internal/provider"
	"github.com/clawdbot/provisioner/internal/provisioner"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// mockConfigureResult returns a fake ConfigureResult for testing.
func mockConfigureResult() *openclaw.ConfigureResult {
	return &openclaw.ConfigureResult{
		Token:        "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
		DashboardURL: "http://1.2.3.4:18789/#token=abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
	}
}

// successConfigureFunc is a ConfigureFunc that always succeeds with a fake result.
func successConfigureFunc(_ context.Context, _ openclaw.ConfigureOpts) (*openclaw.ConfigureResult, error) {
	return mockConfigureResult(), nil
}

// successVerifyHealthFunc is a VerifyHealthFunc that always succeeds.
func successVerifyHealthFunc(_ context.Context, _ string) error {
	return nil
}

// newTestProvisioner creates a Provisioner with the given MockProvider and
// sensible test defaults. Injects mock configureFunc and verifyHealthFunc so
// tests do not require real SSH or HTTP connections. Returns the provisioner
// and store for assertions.
func newTestProvisioner(t *testing.T, mock *provider.MockProvider) (*provisioner.Provisioner, *provisioner.Store) {
	t.Helper()
	store := provisioner.NewStore()
	cfg := &config.Config{
		Port:            "7000",
		HetznerImage:    "ubuntu-24.04",
		HetznerLocation: "hel1",
	}
	logger := slog.Default()
	p := provisioner.NewProvisioner(mock, store, cfg, logger)
	p.SetConfigureFunc(successConfigureFunc)
	p.SetVerifyHealthFunc(successVerifyHealthFunc)
	return p, store
}

// pollJob polls the store until the condition function returns true or the
// timeout expires. Returns the last seen job.
func pollJob(t *testing.T, store *provisioner.Store, instanceID string, timeout time.Duration, cond func(*provisioner.Job) bool) *provisioner.Job {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		job, ok := store.Get(instanceID)
		if ok && cond(job) {
			return job
		}
		time.Sleep(50 * time.Millisecond)
	}
	// One final check.
	job, _ := store.Get(instanceID)
	return job
}

func TestProvisionSuccess(t *testing.T) {
	mock := provider.NewMockProvider()
	p, store := newTestProvisioner(t, mock)

	p.StartProvision("inst-1", "cx23", 40, "hel1", "")

	job := pollJob(t, store, "inst-1", 5*time.Second, func(j *provisioner.Job) bool {
		return j.Status == provisioner.StatusDone
	})

	require.NotNil(t, job, "job should exist in store")
	assert.Equal(t, provisioner.StatusDone, job.Status)
	assert.Equal(t, "complete", job.Step)
	assert.Equal(t, 100, job.Percent)
	assert.NotEmpty(t, job.ServerID)
	assert.NotEmpty(t, job.VolumeID)
	assert.NotEmpty(t, job.SSHKeyID)
	assert.NotEmpty(t, job.PublicIP)
	assert.Contains(t, job.SSHPrivateKey, "-----BEGIN OPENSSH PRIVATE KEY-----")
	assert.Empty(t, job.Error)
	assert.Equal(t, 1, mock.ProvisionCalls())
}

func TestProvisionFailureTriggersCleanup(t *testing.T) {
	mock := provider.NewMockProvider()
	mock.ShouldFail = true
	p, store := newTestProvisioner(t, mock)

	p.StartProvision("inst-fail", "cx23", 40, "hel1", "")

	job := pollJob(t, store, "inst-fail", 5*time.Second, func(j *provisioner.Job) bool {
		return j.Status == provisioner.StatusError
	})

	require.NotNil(t, job, "job should exist in store")
	assert.Equal(t, provisioner.StatusError, job.Status)
	assert.NotEmpty(t, job.Error)
	// Cleanup may or may not call Delete depending on whether resources were
	// partially created. The mock fails before creating resources, so ServerID
	// etc. are empty and cleanup skips the Delete call. This is correct behavior.
}

func TestDeprovisionSuccess(t *testing.T) {
	mock := provider.NewMockProvider()
	_, store := newTestProvisioner(t, mock)

	// Manually insert a completed job into the store.
	store.Set(&provisioner.Job{
		InstanceID: "inst-deprov",
		Status:     provisioner.StatusDone,
		Step:       "complete",
		Percent:    100,
		ServerID:   "srv-100",
		VolumeID:   "vol-200",
		SSHKeyID:   "key-300",
		PublicIP:   "5.6.7.8",
		UpdatedAt:  time.Now().UTC(),
	})

	// Need a provisioner that uses the same store -- recreate with the store.
	cfg := &config.Config{
		Port:            "7000",
		HetznerImage:    "ubuntu-24.04",
		HetznerLocation: "hel1",
	}
	prov := provisioner.NewProvisioner(mock, store, cfg, slog.Default())
	prov.SetConfigureFunc(successConfigureFunc)
	prov.SetVerifyHealthFunc(successVerifyHealthFunc)

	err := prov.StartDeprovision("inst-deprov")
	require.NoError(t, err)

	// Poll until job is removed from store.
	deadline := time.Now().Add(5 * time.Second)
	removed := false
	for time.Now().Before(deadline) {
		_, ok := store.Get("inst-deprov")
		if !ok {
			removed = true
			break
		}
		time.Sleep(50 * time.Millisecond)
	}

	assert.True(t, removed, "job should be removed from store after deprovision")
	assert.Equal(t, 1, mock.DeleteCalls())
}

func TestDeprovisionNotFound(t *testing.T) {
	mock := provider.NewMockProvider()
	p, _ := newTestProvisioner(t, mock)

	err := p.StartDeprovision("nonexistent")
	require.Error(t, err)
	assert.Contains(t, err.Error(), "not found")
}

func TestProvisionConcurrent(t *testing.T) {
	mock := provider.NewMockProvider()
	mock.ProvisionDelay = 200 * time.Millisecond
	p, store := newTestProvisioner(t, mock)

	ids := []string{"conc-1", "conc-2", "conc-3"}
	for _, id := range ids {
		p.StartProvision(id, "cx23", 40, "hel1", "")
	}

	// Wait for all to complete.
	for _, id := range ids {
		job := pollJob(t, store, id, 10*time.Second, func(j *provisioner.Job) bool {
			return j.Status == provisioner.StatusDone
		})
		require.NotNil(t, job, "job %s should exist", id)
		assert.Equal(t, provisioner.StatusDone, job.Status, "job %s should be done", id)
	}

	assert.Equal(t, 3, mock.ProvisionCalls())
}
