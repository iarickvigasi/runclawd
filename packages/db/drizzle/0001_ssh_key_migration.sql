ALTER TABLE "instances" DROP COLUMN IF EXISTS "tailscale_ip";
ALTER TABLE "instances" ADD COLUMN IF NOT EXISTS "ssh_private_key" text;
