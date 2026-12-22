import type { NextConfig } from 'next';

// Local Seller Hub routes live under /seller; the Vercel deployment is served at root.
const vendorDashboardUrl =
  process.env.VENDOR_DASHBOARD_URL ??
  (process.env.VERCEL
    ? 'https://mitdrone-team-work-427c42ef-seven.vercel.app'
    : 'http://127.0.0.1:3001/seller');
const vendorDashboardBase = vendorDashboardUrl.replace(/\/+$/, '');

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [
      {
        source: '/seller/:path*',
        destination: `${vendorDashboardBase}/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.r2.dev',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.mitdrone.example',
        pathname: '/**',
      },
    ],
  },
  // Workspace packages ship TypeScript source.
  transpilePackages: [
    '@mitdrone/ui',
    '@mitdrone/sdk',
    '@mitdrone/auth',
    '@mitdrone/types',
    '@mitdrone/utils',
    '@mitdrone/mocks',
    '@mitdrone/data',
  ],
  // MSW's Node server must not be bundled.
  serverExternalPackages: ['msw'],
  experimental: { optimizePackageImports: ['lucide-react'] },
};

export default config;
