import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";

const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  weight: ["400", "500", "700", "900"],
  preload: false,
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "리허설 AI · 떨리는 면접, 실전 전에 열 번 먼저",
    template: "%s · 리허설 AI",
  },
  description:
    "친절·보통·압박 3가지 가상 면접관과 텍스트로 면접을 연습하고, 강점·고칠 점·모범 답변이 담긴 피드백 리포트를 받아 보세요.",
  openGraph: {
    title: "리허설 AI · 떨리는 면접, 실전 전에 열 번 먼저",
    description: "가상 면접관과 새벽 2시에도, 부끄럽지 않게 연습하는 곳",
    locale: "ko_KR",
    type: "website",
    siteName: "리허설 AI",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${notoKr.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
