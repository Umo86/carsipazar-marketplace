import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  trailingSlash: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
        ]
      }
    ];
  },
  reactStrictMode: true,
  logging: {
    fetches: {
      fullUrl: true
    }
  },
  images: {
    // No server-side optimisation: pictures are requested straight from their host.
    // The loader asks Pexels' CDN for the right width; other URLs are used as stored.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts'
  },
  typescript: {
    ignoreBuildErrors: true
  }
};

export default nextConfig;
