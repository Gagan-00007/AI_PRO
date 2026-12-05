import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GROK // Monochrome AI",
  description:
    "Grok-inspired monochrome black & white AI chatbot with voice mode and Bring Your Own Key (BYOK).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full flex flex-col overflow-hidden selection:bg-white selection:text-black"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
