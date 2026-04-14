import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TEENZ Admin Panel",
  description: "TEENZ 플랫폼 관리자 대시보드",
  keywords: ["TEENZ", "Admin", "Dashboard", "Management"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
