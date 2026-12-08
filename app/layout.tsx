import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resume Shapeshifter",
  description:
    "Truthful, JD-targeted resume rewrites with match scoring, gap analysis, and a side-by-side PDF proof artifact.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
