"use client";

import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { formatEnumLabel } from "@/lib/utils";
import { ToolCategory } from "@/types";

export function Filters({
    isAuthenticated,
    searchQuery,
    onSearchChange,
    categoryFilter,
    onCategoryChange,
    availableOnly,
    onAvailableChange,
    onCreate,
}: {
    isAuthenticated: boolean;
    searchQuery: string;
    onSearchChange: (value: string) => void;
    categoryFilter: string;
    onCategoryChange: (value: string) => void;
    availableOnly: boolean;
    onAvailableChange: (value: boolean) => void;
    onCreate: () => void;
}) {
    return (
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search tools..."
                    className="h-10 bg-card pl-10 text-sm"
                />
            </div>

            <div
                className={
                    isAuthenticated
                        ? "grid grid-cols-2 gap-3 md:flex md:items-center"
                        : "flex items-center"
                }
            >
                <Select
                    value={categoryFilter}
                    onValueChange={(v) => v && onCategoryChange(v)}
                >
                    <SelectTrigger className="w-full cursor-pointer bg-card capitalize data-[size=default]:h-10 md:w-44">
                        <SelectValue>
                            {categoryFilter === "all"
                                ? "All Tools"
                                : formatEnumLabel(categoryFilter)}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectItem value="all">All Tools</SelectItem>
                            {Object.values(ToolCategory).map((c) => (
                                <SelectItem
                                    key={c}
                                    value={c}
                                    className="capitalize"
                                >
                                    {formatEnumLabel(c)}
                                </SelectItem>
                            ))}
                        </SelectGroup>
                    </SelectContent>
                </Select>

                {isAuthenticated && (
                    <Select
                        value={availableOnly ? "available" : "all"}
                        onValueChange={(v) =>
                            onAvailableChange(v === "available")
                        }
                    >
                        <SelectTrigger className="w-full cursor-pointer bg-card data-[size=default]:h-10 md:w-44">
                            <SelectValue>
                                {availableOnly
                                    ? "Available Now"
                                    : "All Statuses"}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="all">
                                    All Statuses
                                </SelectItem>
                                <SelectItem value="available">
                                    Available Now
                                </SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                )}
            </div>

            {isAuthenticated && (
                <Button onClick={onCreate} className="h-10 shrink-0 px-4">
                    <Plus data-icon="inline-start" />
                    Create Listing
                </Button>
            )}
        </div>
    );
}
