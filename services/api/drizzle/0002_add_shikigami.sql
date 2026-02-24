-- Migration: Add shikigami and onboarding_queue tables
-- Created: 2026-02-24

CREATE TABLE IF NOT EXISTS "shikigami" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid REFERENCES "users"("id") NOT NULL,
  "name" text NOT NULL,
  "subdomain" text NOT NULL UNIQUE,
  "vps_id" uuid REFERENCES "vps_pool"("id"),
  "status" text DEFAULT 'provisioning' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "onboarding_queue" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid REFERENCES "users"("id") NOT NULL,
  "shikigami_id" uuid REFERENCES "shikigami"("id") NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "notified_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
