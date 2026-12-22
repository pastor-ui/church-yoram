import type { Metadata, Viewport } from "next";
import { FontScaleProvider } from "@/design-system";
import { YoramAuthProvider } from "@/modules/auth";
import "./globals.css";

const APP_TITLE =
  process.env.NEXT_PUBLIC_CHURCH_NAME?.trim()
    ? `${process.env.NEXT_PUBLIC_CHURCH_NAME.trim()} 모바일 요람`
    : "모바일 교회 요람";

export const metadata: Metadata = {
  title: APP_TITLE,
  description:
    "성도용 모바일 교회 요람 · 올 한해의 말씀 · 이번주 주보 · 성경읽기 체크",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_TITLE,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F766E",
};

const FONT_SCALE_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem('yoram-font-scale');document.documentElement.dataset.fontScale=(v==='large'?'large':'normal');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: FONT_SCALE_INIT_SCRIPT }}
        />
      </head>
      <body>
        <FontScaleProvider>
          <YoramAuthProvider>{children}</YoramAuthProvider>
        </FontScaleProvider>
      </body>
    </html>
  );
}
