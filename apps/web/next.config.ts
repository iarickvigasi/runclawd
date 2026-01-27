import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@clawdbot/config', '@clawdbot/types'],
};

export default nextConfig;
