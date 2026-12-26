import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Labo",
  description: "클로드 코드 도구를 직접 써보고 결과를 기록하는 곳",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
