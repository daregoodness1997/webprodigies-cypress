/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: true,
  },
  images: {
    domains: ['fmliqecnrxgzwvucipeu.supabase.co'],
  },
  webpack: (config) => {
    // PDF.js optionally requires the native `canvas` package for Node
    // rendering; the browser reader never uses it.
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    return config;
  },
};

module.exports = nextConfig;
