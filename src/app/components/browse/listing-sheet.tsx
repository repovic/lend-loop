"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { X } from "lucide-react";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useQueryState } from "nuqs";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatEnumLabel } from "@/lib/utils";
import { BrowseToolItem, ToolCategory, ToolCondition } from "@/types";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

const listingSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Tool name must be at least 2 characters.")
        .max(100, "Tool name must be 100 characters or less."),
    category: z.enum(ToolCategory),
    condition: z.enum(ToolCondition),
    description: z
        .string()
        .trim()
        .min(5, "Description must be at least 5 characters.")
        .max(500, "Description must be 500 characters or less."),
});

type ListingFormValues = z.infer<typeof listingSchema>;

const DEFAULT_VALUES: ListingFormValues = {
    name: "",
    category: ToolCategory.POWER_TOOLS,
    condition: ToolCondition.GOOD,
    description: "",
};

export function ListingSheet({
    tools,
}: {
    tools:
        | Pick<
              BrowseToolItem,
              "_id" | "name" | "category" | "condition" | "description"
          >[]
        | undefined;
}) {
    const [action, setAction] = useQueryState("action");
    const [listingId, setListingId] = useQueryState("listingId");

    const createTool = useMutation(api.tools.create);
    const updateTool = useMutation(api.tools.update);

    const isOpen = action === "create" || action === "update";

    const values = useMemo<ListingFormValues>(() => {
        const categories = Object.values(ToolCategory);
        const conditions = Object.values(ToolCondition);

        if (action === "update" && listingId && tools) {
            const target = tools.find((t) => t._id === listingId);
            if (target) {
                const category = categories.includes(
                    target.category as ToolCategory,
                )
                    ? (target.category as ToolCategory)
                    : ToolCategory.POWER_TOOLS;
                const condition = conditions.includes(
                    target.condition as ToolCondition,
                )
                    ? (target.condition as ToolCondition)
                    : ToolCondition.GOOD;
                return {
                    name: target.name,
                    category,
                    condition,
                    description: target.description ?? "",
                };
            }
        }
        return DEFAULT_VALUES;
    }, [action, listingId, tools]);

    const form = useForm<ListingFormValues>({
        resolver: zodResolver(listingSchema),
        values,
    });

    function closeSheet() {
        form.reset(DEFAULT_VALUES);
        void setAction(null);
        void setListingId(null);
    }

    async function onSubmit(data: ListingFormValues) {
        try {
            if (action === "update" && listingId) {
                await updateTool({
                    toolId: listingId as Id<"tools">,
                    ...data,
                });
                toast.success("Listing updated.");
            } else {
                await createTool(data);
                toast.success("Listing published.");
            }
            closeSheet();
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Failed to save listing.",
            );
        }
    }

    return (
        <Sheet
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) closeSheet();
            }}
        >
            <SheetContent
                showCloseButton={false}
                className="shadow-none sm:max-w-md"
            >
                <Form {...form}>
                    <form
                        onSubmit={form.handleSubmit(onSubmit)}
                        className="flex h-full flex-col justify-between gap-6"
                    >
                        <div className="flex flex-col gap-6">
                            <SheetHeader className="flex flex-row items-start justify-between gap-4 bg-primary p-4 text-primary-foreground">
                                <div className="flex flex-col gap-1">
                                    <SheetTitle className="text-primary-foreground">
                                        {action === "update"
                                            ? "Update Listing"
                                            : "Create Listing"}
                                    </SheetTitle>
                                    <SheetDescription className="text-primary-foreground/80">
                                        {action === "update"
                                            ? "Update your tool details below."
                                            : "Share a tool you rarely use with neighbors nearby."}
                                    </SheetDescription>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={closeSheet}
                                    aria-label="Close"
                                    className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
                                >
                                    <X />
                                </Button>
                            </SheetHeader>

                            <div className="flex flex-col gap-5 px-4">
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Tool Name</FormLabel>
                                            <FormControl>
                                                <Input
                                                    placeholder="DeWalt Cordless Drill"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <div className="grid grid-cols-2 gap-3">
                                    <FormField
                                        control={form.control}
                                        name="category"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Category</FormLabel>
                                                <Select
                                                    value={field.value}
                                                    onValueChange={
                                                        field.onChange
                                                    }
                                                >
                                                    <FormControl>
                                                        <SelectTrigger className="w-full capitalize">
                                                            <SelectValue>
                                                                {formatEnumLabel(
                                                                    field.value,
                                                                )}
                                                            </SelectValue>
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            {Object.values(
                                                                ToolCategory,
                                                            ).map((c) => (
                                                                <SelectItem
                                                                    key={c}
                                                                    value={c}
                                                                    className="capitalize"
                                                                >
                                                                    {formatEnumLabel(
                                                                        c,
                                                                    )}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control}
                                        name="condition"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Condition</FormLabel>
                                                <Select
                                                    value={field.value}
                                                    onValueChange={
                                                        field.onChange
                                                    }
                                                >
                                                    <FormControl>
                                                        <SelectTrigger className="w-full capitalize">
                                                            <SelectValue>
                                                                {formatEnumLabel(
                                                                    field.value,
                                                                )}
                                                            </SelectValue>
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            {Object.values(
                                                                ToolCondition,
                                                            ).map((c) => (
                                                                <SelectItem
                                                                    key={c}
                                                                    value={c}
                                                                    className="capitalize"
                                                                >
                                                                    {formatEnumLabel(
                                                                        c,
                                                                    )}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                <FormField
                                    control={form.control}
                                    name="description"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Description</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    rows={4}
                                                    placeholder="Includes battery and charger..."
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </div>

                        <SheetFooter className="flex-row justify-end gap-2 border-t px-4 py-3">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={closeSheet}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.formState.isSubmitting}
                            >
                                {action === "update"
                                    ? "Save Changes"
                                    : "Publish Listing"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}
