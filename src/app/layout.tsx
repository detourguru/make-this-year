import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Make This Year — 사진 달력 만들기",
  description: "연도를 고르고 달마다 사진을 넣어 인쇄용 달력을 만드세요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body className="h-full overflow-hidden">{children}</body>
    </html>
  );
}
