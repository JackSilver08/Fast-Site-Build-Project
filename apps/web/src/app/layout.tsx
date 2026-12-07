import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JetB Studio — Tạo và chỉnh sửa website trực quan",
  description:
    "Tạo website nhanh từ ý tưởng và mẫu khởi đầu, chỉnh sửa trực quan với JetB Studio Visual Editor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[var(--jetb-bg)] text-[var(--jetb-text)] antialiased">
        {children}
      </body>
    </html>
  );
}
