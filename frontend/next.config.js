/** @type {import('next').NextConfig} */
const nextConfig = {
  // Mode standalone : requis par le Dockerfile frontend (server.js sans npm)
  output: 'standalone',
  // API backend injectée via variable d'environnement en build/runtime
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.BACKEND_URL ?? 'http://localhost:3001'}/api/:path*` }];
  },
};
module.exports = nextConfig;
