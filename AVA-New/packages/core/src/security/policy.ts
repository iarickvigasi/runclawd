import type { SecurityPolicy } from "../types.js";

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  allowScripts: false,
  allowRemoteResources: false,
  trustedSources: [],
  maxResourceSizeMB: 20
};

export function resolveSecurityPolicy(
  policy?: Partial<SecurityPolicy>
): SecurityPolicy {
  return {
    ...DEFAULT_SECURITY_POLICY,
    ...policy,
    trustedSources: policy?.trustedSources ?? DEFAULT_SECURITY_POLICY.trustedSources
  };
}
