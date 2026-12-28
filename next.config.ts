import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  experimental: { inlineCss: true },
  async headers() {
    return ["/img/:path*", "/ring/:path*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }));
  },
};

export default config;
