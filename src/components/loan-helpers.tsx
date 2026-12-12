"use client";

import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { AlertCircle, BadgeCheck, Bell } from "lucide-react";

export function formatRelative(ts: number): string {
    const diffMs = Date.now() - ts;
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function StatusBadge({ status }: { status: string }) {
    const variant =
        status === "approved"
            ? "default"
            : status === "declined"
              ? "destructive"
              : status === "pending"
                ? "secondary"
                : "outline";

    return (
        <Badge variant={variant} className="capitalize">
            {status}
        </Badge>
    );
}

export function TrustBadge({ trusted }: { trusted: boolean }) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={<span className="inline-flex cursor-help" />}
            >
                <Badge variant={trusted ? "secondary" : "outline"}>
                    {trusted ? (
                        <>
                            <BadgeCheck data-icon="inline-start" />
                            Trusted
                        </>
                    ) : (
                        <>
                            <AlertCircle data-icon="inline-start" />
                            Unverified
                        </>
                    )}
                </Badge>
            </TooltipTrigger>
            <TooltipContent className="text-center">
                {trusted
                    ? "Verified as a reliable neighborhood lender."
                    : "This lender has not been verified yet."}
            </TooltipContent>
        </Tooltip>
    );
}

export function AutomationBanner({
    events,
}: {
    events: Array<{
        _id: string;
        eventType: string;
        status: string;
        summary: string;
        createdAt: number;
    }>;
}) {
    if (!events.length) return null;
    const latest = events[0];
    return (
        <div className="flex w-fit flex-wrap items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
            <Bell className="size-3 shrink-0 text-primary" />
            <span>{latest.summary}</span>
            <span aria-hidden="true">-</span>
            <span className="shrink-0">{formatRelative(latest.createdAt)}</span>
        </div>
    );
}
