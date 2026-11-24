import type { Metadata } from "next";
import { Amiri, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

// Amiri: authentic Arabic serif for headings (calm, not "AI-looking")
const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
});

// IBM Plex Sans Arabic: clean modern Arabic sans for body text & buttons
const ibm = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm",
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "حكومي - Hukoomi | خدمات حكومية لليمن",
  description: "البوابة اليمنية الرقمية للخدمات الحكومية: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، مخالفات مرور، سداد الضرائب.",
  keywords: ["حكومي", "Hukoomi", "اليمن", "خدمات حكومية", "جواز سفر", "بطاقة شخصية", "رخصة قيادة"],
  authors: [{ name: "فريق شغف" }],
  icons: {
    icon: "/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body
        className={`${amiri.variable} ${ibm.variable} antialiased bg-background text-foreground min-h-screen`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
