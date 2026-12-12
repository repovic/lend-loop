"use client";

import { SignInButton } from "@clerk/nextjs";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

export function Greeting({ userName }: { userName?: string }) {
    return (
        <Card>
            <CardHeader className="gap-1.5">
                <p className="min-w-0 truncate text-sm font-medium text-primary">
                    {userName
                        ? `Welcome back, ${userName}`
                        : "Welcome to LendLoop"}
                </p>
                <CardTitle className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Borrow what you need. Lend what you don&apos;t.
                </CardTitle>
                <CardDescription className="max-w-xl text-sm sm:text-base">
                    {userName
                        ? "Browse tools shared by neighbors nearby or list your own gear."
                        : "Browse tools shared by neighbors nearby. Sign in to request a borrow or list your own gear."}
                </CardDescription>
            </CardHeader>
            {!userName && (
                <div className="px-4">
                    <SignInButton mode="modal">
                        <Button size="lg">
                            Sign In to Lend or Borrow
                            <ArrowRight data-icon="inline-end" />
                        </Button>
                    </SignInButton>
                </div>
            )}
        </Card>
    );
}
