import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { InitialUser, Providers } from "@/components/providers";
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
    title: "LendLoop — Neighborhood Tool Lending",
    description: "Borrow what you need. Lend what you don't.",
};

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const user = await currentUser();
    const initialUser: InitialUser | null = user
        ? {
              name:
                  user.fullName?.trim() ||
                  [user.firstName, user.lastName]
                      .filter(Boolean)
                      .join(" ")
                      .trim() ||
                  user.emailAddresses?.[0]?.emailAddress ||
                  "Neighbor",
          }
        : null;

    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body
                suppressHydrationWarning
                className="min-h-full flex flex-col bg-background text-foreground font-sans"
            >
                <Providers initialUser={initialUser}>
                    <Suspense fallback={null}>
                        <AppShell>{children}</AppShell>
                    </Suspense>
                </Providers>
            </body>
        </html>
    );
}
