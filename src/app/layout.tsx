import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";

const beVietnamPro = localFont({
  variable: "--font-be-vietnam-pro",
  src: [
    { path: "./fonts/BeVietnamPro-Regular.ttf", weight: "400" },
    { path: "./fonts/BeVietnamPro-Medium.ttf", weight: "500" },
    { path: "./fonts/BeVietnamPro-SemiBold.ttf", weight: "600" },
    { path: "./fonts/BeVietnamPro-Bold.ttf", weight: "700" },
  ],
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  themeColor: "#faf9f6",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_ORIGIN ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  ),
  title: "Chạm An Tâm — Cổng kiểm soát mở link an toàn cho người lớn tuổi",
  description:
    "Cổng kiểm soát mở link an toàn (Safe Gatekeeper) tích hợp Vùng Xanh tin cậy và Người đồng hành gia đình dành cho người lớn tuổi tại Việt Nam.",
  icons: {
    icon: [{ url: "/icon.png", type: "image/png", sizes: "192x192" }],
    shortcut: ["/icon.png"],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    title: "Chạm An Tâm — Cổng kiểm soát mở link an toàn",
    description:
      "Lá chắn kiểm tra đường link lạ từ Zalo, SMS và bảo vệ người lớn tuổi theo thời gian thực.",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "Logo Chạm An Tâm" }],
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Chạm An Tâm — Cổng kiểm soát mở link an toàn",
    description:
      "Lá chắn kiểm tra đường link lạ từ Zalo, SMS và bảo vệ người lớn tuổi theo thời gian thực.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}
