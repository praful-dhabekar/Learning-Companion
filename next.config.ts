import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for Docker / Cloud Run — produces a minimal standalone server bundle
  output: "standalone",
};

export default nextConfig;
