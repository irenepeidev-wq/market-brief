import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Market Brief — Financial News, One Clear View",
  description: "A live briefing of financial headlines from major publishers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
