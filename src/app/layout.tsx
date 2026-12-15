import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UNWRITTEN BATTLE | Free Fire & BGMI Esports Tournament Platform",
  description:
    "Official UNWRITTEN BATTLE esports platform for Free Fire and BGMI tournaments — featuring Player, Organizer, and Owner control panels.",
  icons: {
    icon: "/logo.webp",
    apple: "/logo.webp",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#06060b] text-[#f4f4f8] selection:bg-purple-600/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
