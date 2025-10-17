import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API 라우트 body 크기 제한 설정
  api: {
    bodyParser: {
      sizeLimit: '25mb', // 20MB 파일 + 여유
    },
  },

  // 이미지 최적화 설정 (필요시)
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'devbackfast.quantus.kr',
      },
    ],
  },
};

export default nextConfig;
