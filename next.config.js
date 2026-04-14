/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: [],
  },
  // 마켓 편집 등 Server Action에 이미지/대용량 폼이 포함될 수 있음 (기본 1MB 초과 시 413)
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

module.exports = nextConfig;

