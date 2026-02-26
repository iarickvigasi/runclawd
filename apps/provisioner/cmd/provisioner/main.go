package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/clawdbot/provisioner/internal/api"
	"github.com/clawdbot/provisioner/internal/config"
	"github.com/clawdbot/provisioner/internal/provider/hetzner"
	"github.com/clawdbot/provisioner/internal/provisioner"
)

func main() {
	// Load configuration from environment variables.
	cfg, err := config.Load()
	if err != nil {
		slog.Error("failed to load config", "error", err)
		os.Exit(1)
	}

	// Configure structured logging.
	var level slog.Level
	switch cfg.LogLevel {
	case "debug":
		level = slog.LevelDebug
	case "warn":
		level = slog.LevelWarn
	case "error":
		level = slog.LevelError
	default:
		level = slog.LevelInfo
	}
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: level}))
	slog.SetDefault(logger)

	// Initialize dependencies.
	hetznerProvider := hetzner.NewHetznerProvider(cfg.HetznerAPIToken)
	logger.Info("using Hetzner provider")

	store := provisioner.NewStore()
	prov := provisioner.NewProvisioner(hetznerProvider, store, cfg, logger)
	handler := api.NewHandler(prov, cfg, logger)
	router := api.NewRouter(handler, cfg.InternalAuthToken)

	// Start HTTP server.
	srv := &http.Server{
		Addr:    ":" + cfg.Port,
		Handler: router,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		logger.Info("provisioner service started", "port", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			logger.Error("server error", "error", err)
			os.Exit(1)
		}
	}()

	// Wait for shutdown signal.
	<-ctx.Done()
	logger.Info("shutting down...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown error", "error", err)
	}

	logger.Info("provisioner service stopped")
}
