import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GROK // Swiss Minimalist AI",
  description:
    "Swiss International Style monochrome AI chatbot with voice mode and Bring Your Own Key (BYOK).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="light h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full flex flex-col overflow-hidden selection:bg-black selection:text-white dark:selection:bg-white dark:selection:text-black"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
