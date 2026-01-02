import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/static/uploads/**",
      },
    ],
  },
    async rewrites() {
  return [
    // 🔥 API CLIENT (AUTH + DATA)
    {
      source: "/static/:path*",
      destination: `${process.env.API_URL}/static/:path*`,
    },
  ];
}

};

export default nextConfig;