package api_test

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/clawdbot/provisioner/internal/api"
	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/provider"
	"github.com/clawdbot/provisioner/internal/provisioner"
	"github.com/go-chi/chi/v5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const testAuthToken = "test-secret"

// setupRouter creates a full test stack: MockProvider -> Store -> Provisioner -> Handler -> Router.
func setupRouter(t *testing.T) (chi.Router, *provisioner.Provisioner, *provisioner.Store, *provider.MockProvider) {
	t.Helper()
	mock := provider.NewMockProvider()
	store := provisioner.NewStore()
	cfg := &config.Config{
		Port:            "7000",
		HetznerImage:    "ubuntu-24.04",
		HetznerLocation: "hel1",
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	prov := provisioner.NewProvisioner(mock, store, cfg, logger)
	h := api.NewHandler(prov, cfg, logger)
	r := api.NewRouter(h, testAuthToken)
	return r, prov, store, mock
}

// authReq adds the test Bearer token to a request.
func authReq(req *http.Request) *http.Request {
	req.Header.Set("Authorization", "Bearer "+testAuthToken)
	return req
}

func TestHealthEndpoint(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)

	var body map[string]string
	err := json.Unmarshal(w.Body.Bytes(), &body)
	require.NoError(t, err)
	assert.Equal(t, "ok", body["status"])
	assert.Equal(t, "0.1.0", body["version"])
}

func TestProvisionEndpoint_Success(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	payload := `{"instance_id":"test-1","server_type":"cx23","volume_size":40}`
	req := authReq(httptest.NewRequest(http.MethodPost, "/provision", bytes.NewBufferString(payload)))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusAccepted, w.Code)

	var body map[string]string
	err := json.Unmarshal(w.Body.Bytes(), &body)
	require.NoError(t, err)
	assert.Equal(t, "test-1", body["instance_id"])
	assert.Equal(t, "pending", body["status"])
}

func TestProvisionEndpoint_NoAuth(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	payload := `{"instance_id":"test-1","server_type":"cx23","volume_size":40}`
	req := httptest.NewRequest(http.MethodPost, "/provision", bytes.NewBufferString(payload))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestProvisionEndpoint_BadAuth(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	payload := `{"instance_id":"test-1","server_type":"cx23","volume_size":40}`
	req := httptest.NewRequest(http.MethodPost, "/provision", bytes.NewBufferString(payload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer wrong-token")
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestProvisionEndpoint_InvalidBody(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	tests := []struct {
		name    string
		body    string
		wantErr string
	}{
		{
			name:    "empty body",
			body:    "",
			wantErr: "invalid request body",
		},
		{
			name:    "missing instance_id",
			body:    `{"server_type":"cx23","volume_size":40}`,
			wantErr: "instance_id is required",
		},
		{
			name:    "missing server_type",
			body:    `{"instance_id":"test-1","volume_size":40}`,
			wantErr: "server_type is required",
		},
		{
			name:    "missing volume_size",
			body:    `{"instance_id":"test-1","server_type":"cx23"}`,
			wantErr: "volume_size must be greater than 0",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := authReq(httptest.NewRequest(http.MethodPost, "/provision", bytes.NewBufferString(tt.body)))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, http.StatusBadRequest, w.Code)

			var body map[string]string
			err := json.Unmarshal(w.Body.Bytes(), &body)
			require.NoError(t, err)
			assert.Contains(t, body["error"], tt.wantErr)
		})
	}
}

func TestGetStatusEndpoint_Found(t *testing.T) {
	router, _, store, _ := setupRouter(t)

	// Insert a job directly into the store.
	store.Set(&provisioner.Job{
		InstanceID: "status-1",
		Status:     provisioner.StatusRunning,
		Step:       "creating_resources",
		Percent:    30,
		Message:    "Creating Hetzner server and volume...",
		UpdatedAt:  time.Now().UTC(),
	})

	req := authReq(httptest.NewRequest(http.MethodGet, "/provision/status-1/status", nil))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)

	var body map[string]interface{}
	err := json.Unmarshal(w.Body.Bytes(), &body)
	require.NoError(t, err)
	assert.Equal(t, "status-1", body["instance_id"])
	assert.Equal(t, "running", body["status"])
}

func TestGetStatusEndpoint_NotFound(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	req := authReq(httptest.NewRequest(http.MethodGet, "/provision/nonexistent/status", nil))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func TestDeprovisionEndpoint(t *testing.T) {
	router, _, store, _ := setupRouter(t)

	// Insert a completed job for deprovisioning.
	store.Set(&provisioner.Job{
		InstanceID: "deprov-1",
		Status:     provisioner.StatusDone,
		Step:       "complete",
		Percent:    100,
		ServerID:   "srv-100",
		VolumeID:   "vol-200",
		SSHKeyID:   "key-300",
		UpdatedAt:  time.Now().UTC(),
	})

	req := authReq(httptest.NewRequest(http.MethodDelete, "/provision/deprov-1", nil))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusAccepted, w.Code)

	var body map[string]string
	err := json.Unmarshal(w.Body.Bytes(), &body)
	require.NoError(t, err)
	assert.Equal(t, "deprov-1", body["instance_id"])
	assert.Equal(t, "deprovisioning", body["status"])
}

func TestDeprovisionEndpoint_NotFound(t *testing.T) {
	router, _, _, _ := setupRouter(t)

	req := authReq(httptest.NewRequest(http.MethodDelete, "/provision/nonexistent", nil))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}
