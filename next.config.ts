import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // 정해 두지 않은 값도 빌드할 때 빈 글자로 굳혀, 체험용 견본 자료가 실제 요람에 들어가지 않게 합니다
    NEXT_PUBLIC_YORAM_DEMO: process.env.NEXT_PUBLIC_YORAM_DEMO ?? "",
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/pdfjs/:path*.mjs",
        headers: [
          {
            key: "Content-Type",
            value: "text/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/pdfjs/(cmaps|standard_fonts)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
