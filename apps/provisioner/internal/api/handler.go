package api

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/provisioner"
	"github.com/go-chi/chi/v5"
)

// Handler holds dependencies for HTTP handlers.
type Handler struct {
	provisioner *provisioner.Provisioner
	store       *provisioner.Store
	config      *config.Config
	logger      *slog.Logger
}

// NewHandler creates a new Handler with the given dependencies.
// The store is used for read-only status queries; the provisioner owns
// all job lifecycle operations.
func NewHandler(p *provisioner.Provisioner, cfg *config.Config, logger *slog.Logger) *Handler {
	return &Handler{
		provisioner: p,
		store:       p.Store(),
		config:      cfg,
		logger:      logger,
	}
}

// provisionRequest is the JSON body for POST /provision.
type provisionRequest struct {
	InstanceID string `json:"instance_id"`
	ServerType string `json:"server_type"`
	Region     string `json:"region"`
	VolumeSize int    `json:"volume_size"`
	UserData   string `json:"user_data"`
}

// Provision handles POST /provision. It delegates to the Provisioner which
// creates a pending job and launches async provisioning in a goroutine.
func (h *Handler) Provision(w http.ResponseWriter, r *http.Request) {
	var req provisionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.InstanceID == "" {
		respondError(w, http.StatusBadRequest, "instance_id is required")
		return
	}
	if req.ServerType == "" {
		respondError(w, http.StatusBadRequest, "server_type is required")
		return
	}
	if req.VolumeSize <= 0 {
		respondError(w, http.StatusBadRequest, "volume_size must be greater than 0")
		return
	}

	region := req.Region
	if region == "" {
		region = h.config.HetznerLocation
	}

	h.provisioner.StartProvision(req.InstanceID, req.ServerType, req.VolumeSize, region, req.UserData)

	h.logger.Info("provision job created",
		"instance_id", req.InstanceID,
		"server_type", req.ServerType,
		"region", region,
		"volume_size", req.VolumeSize,
	)

	respondJSON(w, http.StatusAccepted, map[string]string{
		"instance_id": req.InstanceID,
		"status":      string(provisioner.StatusPending),
	})
}

// GetStatus handles GET /provision/{instanceID}/status. It returns the
// current state of the provisioning job from the in-memory store.
func (h *Handler) GetStatus(w http.ResponseWriter, r *http.Request) {
	instanceID := chi.URLParam(r, "instanceID")
	if instanceID == "" {
		respondError(w, http.StatusBadRequest, "instance_id is required")
		return
	}

	job, ok := h.store.Get(instanceID)
	if !ok {
		respondError(w, http.StatusNotFound, "job not found")
		return
	}

	respondJSON(w, http.StatusOK, job)
}

// Deprovision handles DELETE /provision/{instanceID}. It delegates to the
// Provisioner which updates the job and launches async deprovisioning.
func (h *Handler) Deprovision(w http.ResponseWriter, r *http.Request) {
	instanceID := chi.URLParam(r, "instanceID")
	if instanceID == "" {
		respondError(w, http.StatusBadRequest, "instance_id is required")
		return
	}

	err := h.provisioner.StartDeprovision(instanceID)
	if err != nil {
		respondError(w, http.StatusNotFound, "job not found")
		return
	}

	h.logger.Info("deprovision job started", "instance_id", instanceID)

	respondJSON(w, http.StatusAccepted, map[string]string{
		"instance_id": instanceID,
		"status":      string(provisioner.StatusDeprovisioning),
	})
}

// Health handles GET /health. Returns a simple status response.
func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"version": "0.1.0",
	})
}
