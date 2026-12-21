import type { NextConfig } from 'next';

// The Seller Hub can be developed locally before its first deployment. On
// Vercel, leave /seller unrouted until its public deployment URL is configured.
const vendorDashboardUrl =
  process.env.VENDOR_DASHBOARD_URL ?? (process.env.VERCEL ? undefined : 'http://127.0.0.1:3001');
const vendorBasePath =
  vendorDashboardUrl && /\/seller\/?$/.test(vendorDashboardUrl) ? '' : '/seller';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return vendorDashboardUrl
      ? [
          {
            source: '/seller/:path*',
            destination: `${vendorDashboardUrl}${vendorBasePath}/:path*`,
          },
        ]
      : [];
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
