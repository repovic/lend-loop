"use client";

import { ClerkProvider, useAuth, useUser } from "@clerk/nextjs";
import { ConvexReactClient, useConvexAuth, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { ReactNode, createContext, useContext, useEffect, useRef } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { api } from "../../convex/_generated/api";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
if (!convexUrl) {
    throw new Error("Missing NEXT_PUBLIC_CONVEX_URL environment variable.");
}
const convex = new ConvexReactClient(convexUrl);

function UserSync() {
    const { isAuthenticated, isLoading } = useConvexAuth();
    const { user, isLoaded } = useUser();
    const syncUser = useMutation(api.users.sync);
    const syncedNameRef = useRef<string | null>(null);

    const clerkName =
        user?.fullName?.trim() ||
        [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
        undefined;

    useEffect(() => {
        if (isLoading || !isLoaded) return;
        if (!isAuthenticated) {
            syncedNameRef.current = null;
            return;
        }
        const key = clerkName ?? "__no_name__";
        if (syncedNameRef.current !== key) {
            syncedNameRef.current = key;
            syncUser({ displayName: clerkName }).catch(() => {
                syncedNameRef.current = null;
            });
        }
    }, [isAuthenticated, isLoading, isLoaded, clerkName, syncUser]);

    return null;
}

export interface InitialUser {
    name: string;
}

const InitialUserContext = createContext<InitialUser | null>(null);

export function useInitialUser() {
    return useContext(InitialUserContext);
}

export function Providers({
    children,
    initialUser,
}: {
    children: ReactNode;
    initialUser: InitialUser | null;
}) {
    return (
        <InitialUserContext.Provider value={initialUser}>
            <NuqsAdapter>
                <ClerkProvider>
                    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
                        <TooltipProvider>
                            <UserSync />
                            {children}
                            <Toaster richColors position="bottom-right" />
                        </TooltipProvider>
                    </ConvexProviderWithClerk>
                </ClerkProvider>
            </NuqsAdapter>
        </InitialUserContext.Provider>
    );
}
