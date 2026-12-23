import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR } from "next/font/google";
import { CARD_THEME_INIT_SCRIPT, FontScaleProvider } from "@/design-system";
import { demo } from "@/lib/demo";
import { INSTALL_PROMPT_INIT_SCRIPT } from "@/lib/install-prompt";
import { YoramAuthProvider } from "@/modules/auth";
import "./globals.css";

// 한글은 글자 묶음별로 나뉘어 있어, 화면에 나온 글자가 든 묶음만 내려받습니다
const plexSansKr = IBM_Plex_Sans_KR({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  preload: false,
  display: "swap",
  variable: "--font-plex",
});

const APP_TITLE = demo
  ? "모바일 요람 체험하기"
  : process.env.NEXT_PUBLIC_CHURCH_NAME?.trim()
    ? `${process.env.NEXT_PUBLIC_CHURCH_NAME.trim()} 모바일 요람`
    : "모바일 교회 요람";

// 체험 모드가 아닌 요람에는 체험용 띠의 코드도 들어가지 않습니다
const DemoBar =
  process.env.NEXT_PUBLIC_YORAM_DEMO === "1"
    ? (require("@/modules/demo") as typeof import("@/modules/demo")).DemoBar
    : null;

export const metadata: Metadata = {
  title: APP_TITLE,
  description:
    "성도용 모바일 교회 요람 · 올 한해의 말씀 · 이번주 주보 · 성경읽기 체크",
  manifest: "/manifest.json",
  ...(demo && { robots: { index: false, follow: false } }),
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
  themeColor: "#0C3F3A",
};

const FONT_SCALE_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem('yoram-font-scale');document.documentElement.dataset.fontScale=(v==='large'?'large':'normal');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={plexSansKr.variable}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              FONT_SCALE_INIT_SCRIPT +
              CARD_THEME_INIT_SCRIPT +
              INSTALL_PROMPT_INIT_SCRIPT,
          }}
        />
      </head>
      <body>
        <FontScaleProvider>
          {DemoBar && <DemoBar />}
          <YoramAuthProvider>{children}</YoramAuthProvider>
        </FontScaleProvider>
      </body>
    </html>
  );
}
