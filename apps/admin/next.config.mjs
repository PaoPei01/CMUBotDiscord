/** @type {import("next").NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { destination: "/faq", permanent: false, source: "/faqs" },
      { destination: "/logs", permanent: false, source: "/questions" },
      { destination: "/insights", permanent: false, source: "/analytics" }
    ];
  },
  transpilePackages: [
    "@campus-qa/ai",
    "@campus-qa/database",
    "@campus-qa/knowledge",
    "@campus-qa/shared"
  ],
  webpack(config) {
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ".js": [".ts", ".tsx", ".js"]
    };

    return config;
  }
};

export default nextConfig;
