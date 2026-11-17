import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "حكومي - Hukoomi | خدمات حكومية لليمن",
  description: "تطبيق الخدمات الحكومية اليمنية: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، مخالفات مرور. مع المساعد الذكي حكومي.",
  keywords: ["حكومي", "Hukoomi", "اليمن", "خدمات حكومية", "جواز سفر", "بطاقة شخصية", "رخصة قيادة"],
  authors: [{ name: "Hukoomi" }],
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
        className={`${cairo.variable} font-cairo antialiased bg-background text-foreground min-h-screen`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
