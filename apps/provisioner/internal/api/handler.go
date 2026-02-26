package api

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"time"

	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/provider"
	"github.com/clawdbot/provisioner/internal/provisioner"
	"github.com/go-chi/chi/v5"
)

// Handler holds dependencies for HTTP handlers.
type Handler struct {
	store    *provisioner.Store
	provider provider.Provider // can be nil; wired in Plan 02
	config   *config.Config
	logger   *slog.Logger
}

// NewHandler creates a new Handler with the given dependencies.
func NewHandler(store *provisioner.Store, prov provider.Provider, cfg *config.Config, logger *slog.Logger) *Handler {
	return &Handler{
		store:    store,
		provider: prov,
		config:   cfg,
		logger:   logger,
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

// Provision handles POST /provision. It creates a pending job in the store
// and, if a provider is available, launches a goroutine to perform the
// actual provisioning (wired in Plan 02).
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

	job := &provisioner.Job{
		InstanceID: req.InstanceID,
		Status:     provisioner.StatusPending,
		Step:       "",
		Percent:    0,
		Message:    "provisioning queued",
		UpdatedAt:  time.Now().UTC(),
	}
	h.store.Set(job)

	h.logger.Info("provision job created",
		"instance_id", req.InstanceID,
		"server_type", req.ServerType,
		"region", region,
		"volume_size", req.VolumeSize,
	)

	if h.provider != nil {
		go func() {
			defer func() {
				if rec := recover(); rec != nil {
					h.logger.Error("panic in provisioning goroutine",
						"instance_id", req.InstanceID,
						"panic", rec,
					)
					j, ok := h.store.Get(req.InstanceID)
					if ok {
						j.Status = provisioner.StatusError
						j.Error = "internal error: provisioning panicked"
						j.UpdatedAt = time.Now().UTC()
						h.store.Set(j)
					}
				}
			}()
			// Actual provisioning logic will be wired in Plan 02.
			_ = region
		}()
	}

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

// Deprovision handles DELETE /provision/{instanceID}. It updates the job
// status to deprovisioning and, if a provider is available, launches a
// goroutine to perform the actual cleanup (wired in Plan 03).
func (h *Handler) Deprovision(w http.ResponseWriter, r *http.Request) {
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

	job.Status = provisioner.StatusDeprovisioning
	job.Message = "deprovisioning started"
	job.UpdatedAt = time.Now().UTC()
	h.store.Set(job)

	h.logger.Info("deprovision job started", "instance_id", instanceID)

	if h.provider != nil {
		go func() {
			defer func() {
				if rec := recover(); rec != nil {
					h.logger.Error("panic in deprovisioning goroutine",
						"instance_id", instanceID,
						"panic", rec,
					)
					j, ok := h.store.Get(instanceID)
					if ok {
						j.Status = provisioner.StatusError
						j.Error = "internal error: deprovisioning panicked"
						j.UpdatedAt = time.Now().UTC()
						h.store.Set(j)
					}
				}
			}()
			// Actual deprovisioning logic will be wired in Plan 03.
		}()
	}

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
