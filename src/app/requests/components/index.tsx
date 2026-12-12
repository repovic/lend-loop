"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { toast } from "sonner";
import { Calendar, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { AutomationBanner, StatusBadge } from "@/components/loan-helpers";
import { api } from "../../../../convex/_generated/api";

export function MyRequests() {
    const me = useQuery(api.users.getMe);
    const myRequests = useQuery(
        api.loans.getAll,
        me ? { borrowerId: me._id } : "skip",
    );
    const markReturned = useMutation(api.loans.markReturned);

    if (!me || myRequests === undefined) {
        return (
            <section className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
                <Skeleton className="h-7 w-32" />
                <div className="flex flex-col gap-3">
                    <Skeleton className="h-18.5 w-full rounded-xl" />
                    <Skeleton className="h-18.5 w-full rounded-xl" />
                    <Skeleton className="h-18.5 w-full rounded-xl" />
                </div>
            </section>
        );
    }

    return (
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
            <h1 className="text-lg font-semibold">My Requests</h1>

            {myRequests.length === 0 ? (
                <Empty className="border bg-card py-14">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <Calendar />
                        </EmptyMedia>
                        <EmptyTitle>No borrow requests.</EmptyTitle>
                        <EmptyDescription>
                            Request a tool from the Browse page.
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        <Button nativeButton={false} render={<Link href="/" />}>
                            <Search data-icon="inline-start" />
                            Browse Tools
                        </Button>
                    </EmptyContent>
                </Empty>
            ) : (
                <div className="flex flex-col gap-3">
                    {myRequests.map((loan) => (
                        <Card key={loan._id} size="sm" className="min-w-0">
                            <CardHeader>
                                <div className="flex min-w-0 items-center gap-2">
                                    <CardTitle className="min-w-0 truncate">
                                        {loan.toolName}
                                    </CardTitle>
                                    <StatusBadge status={loan.status} />
                                </div>
                                <CardDescription className="min-w-0 truncate">
                                    {loan.startDate} to {loan.endDate} (Lender:{" "}
                                    {loan.lenderName})
                                </CardDescription>
                                {loan.status === "approved" && (
                                    <CardAction className="self-center">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={async () => {
                                                try {
                                                    await markReturned({
                                                        loanId: loan._id,
                                                    });
                                                    toast.success(
                                                        "Loan marked as returned.",
                                                    );
                                                } catch (err) {
                                                    toast.error(
                                                        err instanceof Error
                                                            ? err.message
                                                            : "Failed to mark returned.",
                                                    );
                                                }
                                            }}
                                        >
                                            <RotateCcw data-icon="inline-start" />
                                            Mark Returned
                                        </Button>
                                    </CardAction>
                                )}
                            </CardHeader>
                            {loan.recentAutomation.length > 0 && (
                                <CardContent>
                                    <AutomationBanner
                                        events={loan.recentAutomation}
                                    />
                                </CardContent>
                            )}
                        </Card>
                    ))}
                </div>
            )}
        </section>
    );
}
