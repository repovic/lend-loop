"use client";

import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { Bell, Check, RotateCcw, X } from "lucide-react";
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
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { AutomationBanner, StatusBadge } from "@/components/loan-helpers";
import { api } from "../../../../convex/_generated/api";

export function IncomingRequests() {
    const me = useQuery(api.users.getMe);
    const incomingRequests = useQuery(
        api.loans.getAll,
        me ? { lenderId: me._id } : "skip",
    );
    const respondToRequest = useMutation(api.loans.respondToRequest);
    const markReturned = useMutation(api.loans.markReturned);

    if (!me || incomingRequests === undefined) {
        return (
            <section className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
                <Skeleton className="h-7 w-40" />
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
            <h1 className="text-lg font-semibold">Incoming Requests</h1>

            {incomingRequests.length === 0 ? (
                <Empty className="border bg-card py-14">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <Bell />
                        </EmptyMedia>
                        <EmptyTitle>No incoming requests.</EmptyTitle>
                        <EmptyDescription>
                            Requests for your tools appear here.
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : (
                <div className="flex flex-col gap-3">
                    {incomingRequests.map((loan) => (
                        <Card key={loan._id} size="sm" className="min-w-0">
                            <CardHeader>
                                <div className="flex min-w-0 items-center gap-2">
                                    <CardTitle className="min-w-0 truncate">
                                        {loan.toolName}
                                    </CardTitle>
                                    <StatusBadge status={loan.status} />
                                </div>
                                <CardDescription className="min-w-0 truncate">
                                    {loan.startDate} to {loan.endDate}{" "}
                                    (Borrower: {loan.borrowerName})
                                </CardDescription>
                                <CardAction className="self-center">
                                    <div className="flex gap-2">
                                        {loan.status === "pending" && (
                                            <>
                                                <Button
                                                    size="sm"
                                                    onClick={async () => {
                                                        try {
                                                            await respondToRequest(
                                                                {
                                                                    loanId: loan._id,
                                                                    decision:
                                                                        "approved",
                                                                },
                                                            );
                                                            toast.success(
                                                                "Request approved.",
                                                            );
                                                        } catch (err) {
                                                            toast.error(
                                                                err instanceof
                                                                    Error
                                                                    ? err.message
                                                                    : "Failed to approve.",
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <Check data-icon="inline-start" />
                                                    Approve
                                                </Button>
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    onClick={async () => {
                                                        try {
                                                            await respondToRequest(
                                                                {
                                                                    loanId: loan._id,
                                                                    decision:
                                                                        "declined",
                                                                },
                                                            );
                                                            toast.success(
                                                                "Request declined.",
                                                            );
                                                        } catch (err) {
                                                            toast.error(
                                                                err instanceof
                                                                    Error
                                                                    ? err.message
                                                                    : "Failed to decline.",
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <X data-icon="inline-start" />
                                                    Decline
                                                </Button>
                                            </>
                                        )}
                                        {loan.status === "approved" && (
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
                                        )}
                                    </div>
                                </CardAction>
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
