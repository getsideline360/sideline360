import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sm/api-client", "@sm/contracts", "@sm/theme", "@sm/domain"],
  poweredByHeader: false,
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
