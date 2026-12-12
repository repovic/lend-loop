"use client";

import {
    ClerkLoaded,
    ClerkLoading,
    SignInButton,
    UserButton,
} from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { Bell, Calendar, FolderKanban, Search, Shield } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useInitialUser } from "@/components/providers";
import { Browse } from "@/app/components/browse";
import { cn } from "@/lib/utils";
import { api } from "../../convex/_generated/api";

function AuthenticatedShell({
    children,
    isAuthenticated,
}: {
    children: ReactNode;
    isAuthenticated: boolean;
}) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const userIdParam = searchParams.get("userId");

    const me = useQuery(api.users.getMe, isAuthenticated ? {} : "skip");
    const incomingRequests = useQuery(
        api.loans.getAll,
        me ? { lenderId: me._id } : "skip",
    );
    const pendingCount =
        incomingRequests?.filter((r) => r.status === "pending").length ?? 0;

    const navItems = [
        {
            href: "/",
            label: "Browse",
            mobileLabel: "Browse",
            icon: Search,
            active: pathname === "/" && !userIdParam,
        },
        {
            href: `/?userId=${me?._id ?? "mine"}`,
            label: "My Listings",
            mobileLabel: "Listings",
            icon: FolderKanban,
            active: pathname === "/" && Boolean(userIdParam),
        },
        {
            href: "/requests",
            label: "My Requests",
            mobileLabel: "Requests",
            icon: Calendar,
            active: pathname === "/requests",
        },
        {
            href: "/incoming",
            label: pendingCount > 0 ? `Incoming (${pendingCount})` : "Incoming",
            mobileLabel:
                pendingCount > 0 ? `Incoming (${pendingCount})` : "Incoming",
            icon: Bell,
            active: pathname === "/incoming",
        },
        ...(me?.role === "admin"
            ? [
                  {
                      href: "/admin",
                      label: "Admin",
                      mobileLabel: "Admin",
                      icon: Shield,
                      active: pathname === "/admin",
                  },
              ]
            : []),
    ];

    return (
        <>
            <header className="sticky top-0 z-40 border-b border-border bg-card">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-6 lg:gap-8">
                        <Link
                            href="/"
                            className="text-base font-semibold tracking-tight"
                        >
                            LendLoop
                        </Link>

                        <nav className="hidden items-center gap-1 md:flex">
                            {navItems.map((item) => (
                                <Button
                                    key={item.href}
                                    variant={
                                        item.active ? "secondary" : "ghost"
                                    }
                                    nativeButton={false}
                                    render={<Link href={item.href} />}
                                >
                                    {item.label}
                                </Button>
                            ))}
                        </nav>
                    </div>

                    <ClerkLoading>
                        <Skeleton className="size-8 rounded-full" />
                    </ClerkLoading>
                    <ClerkLoaded>
                        <UserButton />
                    </ClerkLoaded>
                </div>
            </header>

            <main className="flex-1">{children}</main>

            <footer className="border-t border-border bg-card pb-16 md:pb-0">
                <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
                    <span>&copy; {new Date().getFullYear()} LendLoop</span>
                </div>
            </footer>

            <nav
                aria-label="Mobile navigation"
                className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden"
            >
                <div
                    className={cn(
                        "grid h-16",
                        navItems.length === 5 ? "grid-cols-5" : "grid-cols-4",
                    )}
                >
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                                    item.active
                                        ? "text-primary"
                                        : "text-muted-foreground hover:text-foreground",
                                )}
                            >
                                <Icon className="size-4" />
                                <span className="truncate">
                                    {item.mobileLabel}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </>
    );
}

function UnauthenticatedShell() {
    const publicLinks = [
        { label: "My Listings", mobileLabel: "Listings", icon: FolderKanban },
        { label: "My Requests", mobileLabel: "Requests", icon: Calendar },
        { label: "Incoming", mobileLabel: "Incoming", icon: Bell },
    ];

    return (
        <>
            <header className="sticky top-0 z-40 border-b border-border bg-card">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-6 lg:gap-8">
                        <Link
                            href="/"
                            className="text-base font-semibold tracking-tight"
                        >
                            LendLoop
                        </Link>

                        <nav className="hidden items-center gap-1 md:flex">
                            <Button
                                variant="secondary"
                                nativeButton={false}
                                render={<Link href="/" />}
                            >
                                Browse
                            </Button>
                            {publicLinks.map((item) => (
                                <SignInButton key={item.label} mode="modal">
                                    <Button variant="ghost">
                                        {item.label}
                                    </Button>
                                </SignInButton>
                            ))}
                        </nav>
                    </div>

                    <SignInButton mode="modal">
                        <Button variant="outline">Sign In</Button>
                    </SignInButton>
                </div>
            </header>

            <main className="flex-1">
                <Browse />
            </main>

            <footer className="border-t border-border bg-card pb-16 md:pb-0">
                <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
                    <span>&copy; {new Date().getFullYear()} LendLoop</span>
                </div>
            </footer>

            <nav
                aria-label="Mobile navigation"
                className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden"
            >
                <div className="grid h-16 grid-cols-4">
                    <Link
                        href="/"
                        className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-primary"
                    >
                        <Search className="size-4" />
                        <span>Browse</span>
                    </Link>
                    {publicLinks.map((item) => {
                        const Icon = item.icon;
                        return (
                            <SignInButton key={item.label} mode="modal">
                                <button
                                    type="button"
                                    className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                                >
                                    <Icon className="size-4" />
                                    <span className="truncate">
                                        {item.mobileLabel}
                                    </span>
                                </button>
                            </SignInButton>
                        );
                    })}
                </div>
            </nav>
        </>
    );
}

export function AppShell({ children }: { children: ReactNode }) {
    const initialUser = useInitialUser();
    const { isAuthenticated, isLoading } = useConvexAuth();
    const signedIn = isLoading ? Boolean(initialUser) : isAuthenticated;

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            {signedIn ? (
                <AuthenticatedShell isAuthenticated={isAuthenticated}>
                    {children}
                </AuthenticatedShell>
            ) : (
                <UnauthenticatedShell />
            )}
        </div>
    );
}
