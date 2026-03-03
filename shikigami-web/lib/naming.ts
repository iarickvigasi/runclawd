import { randomBytes } from "crypto";

export function sanitizeDeploymentName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/--+/g, "-")
    .replace(/^-+|-+$/g, "");

  return cleaned.slice(0, 50) || "agent";
}

export function generateExposureHost(deploymentName: string, rootDomain: string): string {
  const base = sanitizeDeploymentName(deploymentName);
  const suffix = randomBytes(3).toString("hex");
  return `${base}-${suffix}.${rootDomain}`;
}
