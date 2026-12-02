import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  trailingSlash: false,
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
