import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import AddToHomescreen from "./components/AddToHomescreen";
import Header from "./components/Header";
import Footer from "./components/Footer";
import DeferredGlobalWidgets from "./components/DeferredGlobalWidgets";
import EnquiryModal from "./components/EnquiryModal";
import ClarityScript from "./components/ClarityScript";
import AppwriteTracking from "./components/AppwriteTracking";
import AppwriteSetup from "./components/AppwriteSetup";
import PageTracker from "./components/PageTracker";
import FloatingMobileNav from "./components/FloatingMobileNav";
import ScrollToTop from "./components/ScrollToTop";
import Toaster from "./components/ui/Toaster";
import { CompareProvider } from "./context/CompareContext";
import { FeedbackProvider } from "./context/FeedbackContext";
import { LocationProvider } from "./context/LocationContext";
import { ShortlistProvider } from "./context/ShortlistContext";
import CompareWidget from "./components/CompareWidget";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const body = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "only light", // the site is light-only — never follows the device theme
  themeColor: "#f6f9f4",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.evplse.com"),
  title: {
    default: "EVPLSE | Drive Electric. Buy Smart.",
    template: "%s",
  },
  description: "Buy, rent, sell and service EV & Hybrid vehicles in one place. Your largestEV marketplace in India.",
  keywords: "EV, Hybrid, Buy EV, Rent EV, Sell EV, Electric Vehicles India",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "https://www.evplse.com/feed",
    },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`} style={{ colorScheme: "only light" }}>
      <head>
        <Script src="https://www.googletagmanager.com/gtm.js?id=GTM-5GGT76LP" strategy="lazyOnload" />
        <Script src="https://www.googletagmanager.com/gtm.js?id=GTM-5SRW277B" strategy="lazyOnload" />
        <Script id="gtm-init" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        <meta name="google-adsense-account" content="ca-pub-4463436920905079" />
        <link rel="alternate" type="application/rss+xml" title="EVPLSE Articles & News" href="https://www.evplse.com/feed" />
        <Script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4463436920905079" strategy="lazyOnload" crossOrigin="anonymous" />
        <Script src="https://t.contentsquare.net/uxa/11fb40d69f477.js" strategy="lazyOnload" />
        <Script src="https://news.google.com/swg/js/v1/swg-basic.js" strategy="lazyOnload" />
        <Script id="swg-basic-init" strategy="lazyOnload">
          {`
            (self.SWG_BASIC = self.SWG_BASIC || []).push( basicSubscriptions => {
              basicSubscriptions.init({
                type: "NewsArticle",
                isPartOfType: ["Product"],
                isPartOfProductId: "CAowurzHDA:openaccess",
                clientOptions: { theme: "light", lang: "en" },
              });
            });
          `}
        </Script>
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-5GGT76LP" height="0" width="0" style={{display:"none",visibility:"hidden"}}></iframe></noscript>
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-5SRW277B" height="0" width="0" style={{display:"none",visibility:"hidden"}}></iframe></noscript>
        <ClarityScript />
        <AppwriteSetup />
        <AppwriteTracking />
        <PageTracker />
        <FeedbackProvider>
          <CompareProvider>
            <ShortlistProvider>
              <LocationProvider>
                <Header />
                <SpeedInsights />
                <Analytics />
                <main id="main" className="relative flex-grow">
                  {children}
                </main>
                <Footer />
                <CompareWidget />
                <EnquiryModal />
                <AddToHomescreen />
                <FloatingMobileNav />
                <DeferredGlobalWidgets />
                <ScrollToTop />
                <Toaster />
              </LocationProvider>
            </ShortlistProvider>
          </CompareProvider>
        </FeedbackProvider>
      </body>
    </html>
  );
}
