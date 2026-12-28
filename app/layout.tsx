import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Only the capitals, and the three letters written by hand: see scripts/fonts/subset.py
const serif = localFont({ src: "./fonts/playfair-caps.woff2", weight: "400", display: "swap", variable: "--font-serif" });
const script = localFont({ src: "./fonts/mea-culpa.woff2", weight: "400", display: "swap", variable: "--font-script" });
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-manrope" });

const title = "ALBA VERELLE, a gold ring cut for the light";
const description =
  "One gold ring with one emerald-cut stone. A concept project by Sans Brothers: scroll from the stone to the hand, then pick your gold.";

export const metadata: Metadata = {
  metadataBase: new URL("https://alba-verelle-sans-brothers.vercel.app"),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "ALBA VERELLE", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#E4E7EA" };

/**
 * Turns the stacked page into the scroll journey before the first paint.
 * If the journey script never starts, the page goes back to stacked sections.
 */
const boot = `(function(d){var c=d.documentElement.classList;c.add("motion");addEventListener("load",function(){setTimeout(function(){c.contains("ready")||c.remove("motion")},8000)})})(document)`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${script.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
