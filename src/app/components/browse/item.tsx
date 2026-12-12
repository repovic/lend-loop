"use client";

import { SignInButton } from "@clerk/nextjs";
import { Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { TrustBadge } from "@/components/loan-helpers";
import { formatEnumLabel } from "@/lib/utils";
import { BrowseToolItem, DeleteTarget } from "@/types";
import { Id } from "../../../../convex/_generated/dataModel";

export function ToolItemCard({
    tool,
    isAuthenticated,
    onUpdate,
    onDelete,
    onBorrow,
}: {
    tool: BrowseToolItem;
    isAuthenticated: boolean;
    onUpdate: (id: Id<"tools">) => void;
    onDelete: (target: DeleteTarget) => void;
    onBorrow: (id: Id<"tools">) => void;
}) {
    return (
        <Card className="min-w-0 justify-between">
            <CardHeader>
                <CardTitle className="min-w-0 truncate">{tool.name}</CardTitle>
                <CardDescription className="min-w-0 truncate capitalize">
                    {formatEnumLabel(tool.category)},{" "}
                    {isAuthenticated ? (
                        formatEnumLabel(tool.condition ?? "")
                    ) : (
                        <span
                            aria-hidden="true"
                            className="select-none blur-xs"
                        >
                            good
                        </span>
                    )}
                </CardDescription>
                <CardAction>
                    <Badge variant={tool.isAvailable ? "default" : "secondary"}>
                        {tool.isAvailable ? "Available" : "On Loan"}
                    </Badge>
                </CardAction>
            </CardHeader>

            <CardContent className="min-w-0">
                {isAuthenticated ? (
                    <p className="line-clamp-2 wrap-anywhere text-sm text-muted-foreground">
                        {tool.description}
                    </p>
                ) : (
                    <p
                        aria-hidden="true"
                        className="line-clamp-2 wrap-anywhere select-none text-sm text-muted-foreground blur-xs"
                    >
                        Sign in to view tool description and availability
                        details.
                    </p>
                )}
            </CardContent>

            <CardFooter className="justify-between gap-2 border-t py-3">
                <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                    {isAuthenticated ? (
                        <span className="max-w-36 truncate">
                            {tool.ownerName}
                        </span>
                    ) : (
                        <span
                            aria-hidden="true"
                            className="select-none blur-xs"
                        >
                            Neighbor
                        </span>
                    )}
                    <TrustBadge trusted={tool.isTrustedLender} />
                </div>

                {!isAuthenticated ? (
                    <SignInButton mode="modal">
                        <Button size="sm" className="shrink-0">
                            Request to Borrow
                        </Button>
                    </SignInButton>
                ) : tool.isOwn ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onUpdate(tool._id)}
                        >
                            <Pencil data-icon="inline-start" />
                            Update
                        </Button>
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label="Delete"
                            onClick={() =>
                                onDelete({ id: tool._id, name: tool.name })
                            }
                        >
                            <Trash2 />
                        </Button>
                    </div>
                ) : tool.isAvailable ? (
                    <Button
                        size="sm"
                        className="shrink-0"
                        onClick={() => onBorrow(tool._id)}
                    >
                        Request to Borrow
                    </Button>
                ) : null}
            </CardFooter>
        </Card>
    );
}
