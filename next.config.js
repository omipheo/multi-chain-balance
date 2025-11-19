/** @type {import('next').NextConfig} */

module.exports = {
  images: {
    domains: [
      'cdn.galaxy.eco',
      'cdn1.p12.games',
      'cdn.p12.games',
      'cdn.galxe.com',
      'cdn-2.galxe.com',
      'd257b89266utxb.cloudfront.net',
    ],
  },
  reactStrictMode: false,
  swcMinify: true, // Re-enabled - using WASM fallback if native binary fails
  compiler: {
    // Optional: Add if you want to disable SWC temporarily and use Babel instead
    // removePropertyQuotes: true,
    // styledComponents: true,
  },
  async headers() {
    return [
      {
        // Apply these headers to all routes in your application.
        source: '/:path*',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
    ];
  },
};
