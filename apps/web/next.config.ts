import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@decanty/core", "@decanty/editor-runtime"],
};

export default nextConfig;
