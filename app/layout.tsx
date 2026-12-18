import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { Toaster } from "sonner";
import { StoreProvider } from "@/lib/store/provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AgentFlow AI",
    template: "%s · AgentFlow AI",
  },
  description:
    "Enterprise AI agents, visual workflow automation, and human-in-the-loop approvals.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 selection:bg-zinc-900 selection:text-white"
      >
        <Suspense fallback={null}>
          <StoreProvider>
            {children}
            <Toaster position="bottom-right" richColors closeButton />
          </StoreProvider>
        </Suspense>
      </body>
    </html>
  );
}
