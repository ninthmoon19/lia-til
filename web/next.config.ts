import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The homepage is a prebuilt static page in public/site. It is not a React page,
  // so the root layout (lock, footer, global styles) doesn't apply to it.
  // Keep private navigation on the same host as the GitHub session.
  async redirects() {
    return ["lia-til.com", "www.lia-til.com"].map(host => ({
      source: "/private/:path*",
      has: [{ type: "host" as const, value: host.replaceAll(".", "[.]") }],
      destination: "https://lia-til.vercel.app/private/:path*",
      permanent: false,
    }));
  },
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
