import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "พี่ทุยตุ้ย — เพื่อนร่วมเรียนภาษาจีน",
  description: "ควายขี้ลืมที่ชวนหลานสอนคำภาษาจีนให้ ผ่านไมโครโฟนในเบราว์เซอร์",
};

export const viewport: Viewport = {
  themeColor: "#ffd76b",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={notoThai.variable}>
      <body>{children}</body>
    </html>
  );
}
