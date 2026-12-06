import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GROK // Neubrutalist AI",
  description:
    "Neubrutalist AI chatbot with bold borders, voice mode, and Bring Your Own Key (BYOK).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="light h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="min-h-full flex flex-col overflow-hidden selection:bg-[#FFEB3B] selection:text-black"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
