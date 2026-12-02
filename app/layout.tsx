import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Libre_Baskerville } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ui/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const libreBaskerville = Libre_Baskerville({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#1D1C1A" },
  ],
};

export const metadata: Metadata = {
  title: "Prism Health Assessments",
  description: "Trace health symptoms to root causes through energy metabolism, gut health, and stress cascades",
  metadataBase: new URL("https://prism-quiz.vercel.app"),
  openGraph: {
    title: "Prism Health Assessments",
    description: "Trace health symptoms to root causes through energy metabolism, gut health, and stress cascades",
    url: "https://prism-quiz.vercel.app",
    siteName: "Prism Health",
    images: [
      {
        url: "/25.png",
        width: 1000,
        height: 1000,
        alt: "Prism Health Assessments",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Prism Health Assessments",
    description: "Trace health symptoms to root causes through energy metabolism, gut health, and stress cascades",
    images: ["/25.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables live on <html>: Tailwind resolves --font-sans there, so
    // setting them on <body> left the page on the system font.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${libreBaskerville.variable}`}
    >
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
