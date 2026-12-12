"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { parseAsBoolean, useQueryState } from "nuqs";
import { Plus, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import { DeleteDialog } from "@/components/delete-dialog";
import { useInitialUser } from "@/components/providers";
import { BorrowDialog } from "@/app/components/browse/borrow-dialog";
import { Filters } from "@/app/components/browse/filters";
import { Greeting } from "@/app/components/browse/greeting";
import { ToolItemCard } from "@/app/components/browse/item";
import { ListingSheet } from "@/app/components/browse/listing-sheet";
import { BrowseGridSkeleton } from "@/app/components/browse/skeleton";
import {
    BrowseToolItem,
    DeleteTarget,
    ToolCategory,
    ToolCondition,
} from "@/types";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export function Browse() {
    const initialUser = useInitialUser();
    const { isAuthenticated, isLoading } = useConvexAuth();
    const signedIn = isLoading ? Boolean(initialUser) : isAuthenticated;
    const me = useQuery(api.users.getMe, isAuthenticated ? {} : "skip");

    const [userId, setUserId] = useQueryState("userId");
    const [categoryFilter, setCategoryFilter] = useQueryState("category", {
        defaultValue: "all",
    });
    const [availableOnly, setAvailableOnly] = useQueryState(
        "available",
        parseAsBoolean.withDefault(false),
    );
    const [searchQuery, setSearchQuery] = useQueryState("q", {
        defaultValue: "",
    });
    const [, setAction] = useQueryState("action");
    const [, setListingId] = useQueryState("listingId");

    const [borrowToolId, setBorrowToolId] = useState<Id<"tools"> | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

    const tools = useQuery(
        api.tools.getAll,
        isLoading || (isAuthenticated && !me)
            ? "skip"
            : {
                  category: categoryFilter,
                  availableOnly: isAuthenticated ? availableOnly : undefined,
                  ownerId: isAuthenticated ? (userId ?? undefined) : undefined,
                  search: searchQuery || undefined,
              },
    );
    const removeTool = useMutation(api.tools.remove);

    const items: BrowseToolItem[] | undefined = useMemo(() => {
        if (!tools) return undefined;
        return tools.map((t) => ({
            _id: t._id,
            name: t.name,
            category: t.category as ToolCategory,
            condition:
                "condition" in t ? (t.condition as ToolCondition) : undefined,
            description: "description" in t ? t.description : undefined,
            ownerName: "ownerName" in t ? t.ownerName : undefined,
            isTrustedLender: t.isTrustedLender,
            isAvailable: t.isAvailable,
            isOwn: t.isOwn,
        }));
    }, [tools]);

    const hasActiveFilters =
        categoryFilter !== "all" ||
        (signedIn && availableOnly) ||
        searchQuery.trim() !== "" ||
        Boolean(signedIn && userId);

    function clearFilters() {
        void setCategoryFilter("all");
        void setAvailableOnly(false);
        void setSearchQuery("");
        void setUserId(null);
    }

    function handleCreate() {
        void setListingId(null);
        void setAction("create");
    }

    function handleUpdate(toolId: Id<"tools">) {
        void setListingId(toolId);
        void setAction("update");
    }

    return (
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
            {!(signedIn && userId) && (
                <Greeting
                    userName={
                        signedIn
                            ? (me?.fullName ?? initialUser?.name)
                            : undefined
                    }
                />
            )}

            <Filters
                isAuthenticated={signedIn}
                searchQuery={searchQuery}
                onSearchChange={(v) => void setSearchQuery(v)}
                categoryFilter={categoryFilter}
                onCategoryChange={(v) => void setCategoryFilter(v)}
                availableOnly={availableOnly}
                onAvailableChange={(v) => void setAvailableOnly(v)}
                onCreate={handleCreate}
            />

            {signedIn && userId && (
                <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5 text-sm">
                    <span className="text-muted-foreground">
                        Showing your listings only.
                    </span>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void setUserId(null)}
                    >
                        Show All Tools
                    </Button>
                </div>
            )}

            {items === undefined ? (
                <BrowseGridSkeleton count={6} />
            ) : items.length === 0 ? (
                <Empty className="border bg-card py-16">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <Wrench />
                        </EmptyMedia>
                        <EmptyTitle>No tools found.</EmptyTitle>
                        <EmptyDescription>
                            {signedIn
                                ? "Try another category or create a new listing."
                                : "Try another category or sign in to create a listing."}
                        </EmptyDescription>
                    </EmptyHeader>
                    {(hasActiveFilters || signedIn) && (
                        <EmptyContent className="flex-row justify-center gap-2">
                            {hasActiveFilters && (
                                <Button
                                    variant="outline"
                                    onClick={clearFilters}
                                >
                                    Clear Filters
                                </Button>
                            )}
                            {signedIn && (
                                <Button onClick={handleCreate}>
                                    <Plus data-icon="inline-start" />
                                    Create Listing
                                </Button>
                            )}
                        </EmptyContent>
                    )}
                </Empty>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((tool) => (
                        <ToolItemCard
                            key={tool._id}
                            tool={tool}
                            isAuthenticated={signedIn}
                            onUpdate={handleUpdate}
                            onDelete={setDeleteTarget}
                            onBorrow={setBorrowToolId}
                        />
                    ))}
                </div>
            )}

            {signedIn && (
                <>
                    <BorrowDialog
                        toolId={borrowToolId}
                        onClose={() => setBorrowToolId(null)}
                    />
                    <DeleteDialog
                        target={deleteTarget}
                        onClose={() => setDeleteTarget(null)}
                        onConfirm={(id) =>
                            removeTool({ toolId: id as Id<"tools"> })
                        }
                    />
                    <ListingSheet tools={items} />
                </>
            )}
        </section>
    );
}
