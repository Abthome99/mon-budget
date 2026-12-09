/** @type {import('next').NextConfig} */
const nextConfig = {
  // Mode standalone : utilisé par le service systemd mon-budget-frontend (server.js, node direct, sans npm start)
  output: 'standalone',
  // API backend injectée via variable d'environnement en build/runtime
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.BACKEND_URL ?? 'http://localhost:3001'}/api/:path*` }];
  },
};
module.exports = nextConfig;
