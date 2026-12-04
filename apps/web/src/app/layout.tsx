import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Website Builder — Build Fast. Edit Freely. Own Your Code.",
  description:
    "Tạo website bằng AI, chỉnh sửa trực quan với Puck Visual Editor và tải mã nguồn HTML/CSS/JS độc lập.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
