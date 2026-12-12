import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Чистая статика: `npm run build` → папка out/, без сервера. Данные читаются из public/data при сборке.
  output: "export",
  // /rep/R01 → out/rep/R01/index.html — работает на любом статическом хостинге.
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
