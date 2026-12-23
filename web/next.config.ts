import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The homepage is a prebuilt static page in public/site. It is not a React page,
  // so the root layout (lock, footer, global styles) doesn't apply to it.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/site/index.html" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      // Every file here except index.html has a content hash in its name.
      { source: "/site/:file((?!index\\.html$).*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
