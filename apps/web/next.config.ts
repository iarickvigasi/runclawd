import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@clawdbot/config', '@clawdbot/types'],
};

export default nextConfig;
