import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { SITE_URL } from "../lib/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "CutCost: cut your LLM bill, keep your quality",
  description:
    "A free savings check for teams building AI tools. See which cheaper models, caching and batch pricing you're missing.",
  openGraph: {
    title: "CutCost: cut your LLM bill, keep your quality",
    description: "See which cheaper models, caching and batch pricing you're missing. Free, no login.",
    siteName: "CutCost",
    type: "website",
    url: "/",
  },
  twitter: { card: "summary", title: "CutCost: cut your LLM bill, keep your quality" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
