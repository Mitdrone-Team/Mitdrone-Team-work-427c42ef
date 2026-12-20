import type { NextConfig } from 'next';

const vendorDashboardUrl = process.env.VENDOR_DASHBOARD_URL ?? 'http://127.0.0.1:3001';
const vendorBasePath = /\/seller\/?$/.test(vendorDashboardUrl) ? '' : '/seller';

if (process.env.VERCEL && !process.env.VENDOR_DASHBOARD_URL) {
  throw new Error(
    'VENDOR_DASHBOARD_URL must be set on Vercel (origin, or origin + /seller). ' +
      'The /seller rewrite targets the Seller Hub deployment.',
  );
}

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [
      {
        source: '/seller/:path*',
        destination: `${vendorDashboardUrl}${vendorBasePath}/:path*`,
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
