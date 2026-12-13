import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Music Playlist Management System",
  description: "Full-stack Next.js Music Playlist Manager",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
