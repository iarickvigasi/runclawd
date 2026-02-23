-- Migration: Add VPS pool table for pre-warmed VPS fleet management
-- Created: 2026-02-23

DO $$ BEGIN
  CREATE TYPE "vps_status" AS ENUM('provisioning', 'warming', 'available', 'assigned', 'unhealthy', 'deleting');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "vps_pool" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "server_id" text NOT NULL,
  "provider" text NOT NULL,
  "ipv4" text,
  "region" text NOT NULL,
  "status" "vps_status" DEFAULT 'provisioning' NOT NULL,
  "user_id" uuid REFERENCES "users"("id"),
  "snapshot_id" text NOT NULL,
  "job_id" text,
  "daemon_token" text NOT NULL UNIQUE,
  "last_heartbeat" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "assigned_at" timestamp
);
