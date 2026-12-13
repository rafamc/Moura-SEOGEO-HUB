import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Managed Node.js (Hostinger hPanel / VPS) & Vercel compatible:
  // - Zero native SQLite bindings or local disk state
  // - Unoptimized images avoid native Sharp memory spikes on shared RAM plans
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
