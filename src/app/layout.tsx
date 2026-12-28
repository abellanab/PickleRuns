import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Providers } from "@/lib/query/query-client";
import { FeedbackDialog } from "@/components/ui/feedback-dialog";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  weight: ["400", "600", "700", "800", "900"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-barlow-condensed",
});

const barlow = Barlow({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-barlow",
});

const TITLE = "PickleRuns: run your pickleball open play";
const DESCRIPTION =
  "Share a code, let players join the queue from their phones, fill the courts and keep score live. Free, no download.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "PickleRuns",
  openGraph: {
    type: "website",
    siteName: "PickleRuns",
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
  themeColor: "#16181a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`scroll-smooth ${barlowCondensed.variable} ${barlow.variable}`}>
      <body>
        <Providers>
          {children}
          <FeedbackDialog />
        </Providers>
      </body>
    </html>
  );
}
