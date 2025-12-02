import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TinaCMS v4 Playground",
  description: "Development environment for TinaCMS v4",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
