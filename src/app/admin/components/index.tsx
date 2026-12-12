"use client";

import { DeleteDialog } from "@/components/delete-dialog";
import { AutomationBanner, StatusBadge } from "@/components/loan-helpers";
import { BadgeCheck, Calendar, Wrench } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { formatEnumLabel } from "@/lib/utils";
import { DeleteTarget, UserRole } from "@/types";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export function Admin() {
    const router = useRouter();
    const me = useQuery(api.users.getMe);
    const allTools = useQuery(
        api.tools.getAll,
        me?.role === UserRole.ADMIN ? {} : "skip",
    );
    const adminLoans = useQuery(
        api.loans.getAll,
        me?.role === UserRole.ADMIN ? {} : "skip",
    );
    const adminUsers = useQuery(
        api.users.getAll,
        me?.role === UserRole.ADMIN ? {} : "skip",
    );

    const removeTool = useMutation(api.tools.remove);
    const updateUser = useMutation(api.users.update);

    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

    useEffect(() => {
        if (me && me.role !== UserRole.ADMIN) {
            router.replace("/");
        }
    }, [me, router]);

    if (!me || me.role !== UserRole.ADMIN) {
        return (
            <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
                {[0, 1, 2].map((section) => (
                    <div key={section} className="flex flex-col gap-3">
                        <Skeleton className="h-5 w-24" />
                        <div className="flex flex-col gap-2">
                            <Skeleton className="h-17.5 w-full rounded-xl" />
                            <Skeleton className="h-17.5 w-full rounded-xl" />
                        </div>
                    </div>
                ))}
            </section>
        );
    }

    return (
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">Lenders</h2>
                <div className="flex flex-col gap-2">
                    {adminUsers?.map((u) => (
                        <Card key={u._id} size="sm" className="min-w-0">
                            <CardHeader>
                                <CardTitle className="min-w-0 truncate">
                                    {u.fullName}
                                </CardTitle>
                                <CardDescription className="min-w-0 truncate">
                                    {u.emailAddress} (
                                    <span className="capitalize">{u.role}</span>
                                    )
                                </CardDescription>
                                <CardAction className="self-center">
                                    <Button
                                        variant={
                                            u.isTrustedLender
                                                ? "default"
                                                : "outline"
                                        }
                                        size="sm"
                                        onClick={async () => {
                                            try {
                                                await updateUser({
                                                    userId: u._id,
                                                    isTrustedLender:
                                                        !u.isTrustedLender,
                                                });
                                                toast.success(
                                                    !u.isTrustedLender
                                                        ? `${u.fullName} marked as Trusted.`
                                                        : `${u.fullName} unmarked as Trusted.`,
                                                );
                                            } catch (err) {
                                                toast.error(
                                                    err instanceof Error
                                                        ? err.message
                                                        : "Failed to update lender.",
                                                );
                                            }
                                        }}
                                    >
                                        <BadgeCheck data-icon="inline-start" />
                                        {u.isTrustedLender
                                            ? "Trusted"
                                            : "Mark Trusted"}
                                    </Button>
                                </CardAction>
                            </CardHeader>
                        </Card>
                    ))}
                </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">All Listings</h2>
                {allTools === undefined ? (
                    <div className="flex flex-col gap-2">
                        <Skeleton className="h-17.5 w-full rounded-xl" />
                        <Skeleton className="h-17.5 w-full rounded-xl" />
                    </div>
                ) : allTools.length === 0 ? (
                    <Empty className="border bg-card py-12">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Wrench />
                            </EmptyMedia>
                            <EmptyTitle>No listings found.</EmptyTitle>
                            <EmptyDescription>
                                Tools listed by neighbors will appear here.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="flex flex-col gap-2">
                        {allTools.map((tool) => (
                            <Card key={tool._id} size="sm" className="min-w-0">
                                <CardHeader>
                                    <CardTitle className="min-w-0 truncate">
                                        {tool.name}
                                    </CardTitle>
                                    <CardDescription className="min-w-0 truncate">
                                        Owner:{" "}
                                        {"ownerName" in tool
                                            ? tool.ownerName
                                            : "Neighbor"}{" "}
                                        (
                                        <span className="capitalize">
                                            {formatEnumLabel(tool.category)}
                                        </span>
                                        )
                                    </CardDescription>
                                    <CardAction className="self-center">
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() =>
                                                setDeleteTarget({
                                                    id: tool._id,
                                                    name: tool.name,
                                                })
                                            }
                                        >
                                            Remove
                                        </Button>
                                    </CardAction>
                                </CardHeader>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold">All Loans</h2>
                {adminLoans === undefined ? (
                    <div className="flex flex-col gap-2">
                        <Skeleton className="h-17.5 w-full rounded-xl" />
                        <Skeleton className="h-17.5 w-full rounded-xl" />
                    </div>
                ) : adminLoans.length === 0 ? (
                    <Empty className="border bg-card py-12">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Calendar />
                            </EmptyMedia>
                            <EmptyTitle>No loans yet.</EmptyTitle>
                            <EmptyDescription>
                                Borrow requests and active loans will appear
                                here.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="flex flex-col gap-2">
                        {adminLoans.map((loan) => (
                            <Card key={loan._id} size="sm" className="min-w-0">
                                <CardHeader>
                                    <CardTitle className="min-w-0 truncate">
                                        {loan.toolName}
                                    </CardTitle>
                                    <CardDescription className="min-w-0 truncate">
                                        {loan.borrowerName} from{" "}
                                        {loan.lenderName} ({loan.startDate} to{" "}
                                        {loan.endDate})
                                    </CardDescription>
                                    <CardAction>
                                        <StatusBadge status={loan.status} />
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
            </div>

            <DeleteDialog
                target={deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={(id) => removeTool({ toolId: id as Id<"tools"> })}
                successMessage="Listing removed."
            />
        </section>
    );
}
