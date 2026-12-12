"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { addDays, format, startOfToday } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

const borrowSchema = z
    .object({
        startDate: z.date(),
        endDate: z.date(),
    })
    .refine((data) => data.endDate >= data.startDate, {
        message: "Return date must be on or after start date.",
        path: ["endDate"],
    });

type BorrowFormValues = z.infer<typeof borrowSchema>;

function DatePickerInput({
    value,
    onChange,
    minDate,
}: {
    value: Date | undefined;
    onChange: (date: Date) => void;
    minDate?: Date;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        className={cn(
                            "w-full justify-start text-left font-normal",
                            !value && "text-muted-foreground",
                        )}
                    />
                }
            >
                <CalendarIcon data-icon="inline-start" />
                {value ? format(value, "PPP") : <span>Pick a date</span>}
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 shadow-none" align="start">
                <Calendar
                    mode="single"
                    selected={value}
                    defaultMonth={value}
                    disabled={minDate ? { before: minDate } : undefined}
                    onSelect={(date) => {
                        if (!date) return;
                        onChange(date);
                        setOpen(false);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

export function BorrowDialog({
    toolId,
    onClose,
}: {
    toolId: Id<"tools"> | null;
    onClose: () => void;
}) {
    const router = useRouter();
    const createRequest = useMutation(api.loans.createRequest);

    const form = useForm<BorrowFormValues>({
        resolver: zodResolver(borrowSchema),
        defaultValues: {
            startDate: startOfToday(),
            endDate: addDays(startOfToday(), 3),
        },
    });

    const startDate = useWatch({
        control: form.control,
        name: "startDate",
    });

    function handleClose() {
        form.reset({
            startDate: startOfToday(),
            endDate: addDays(startOfToday(), 3),
        });
        onClose();
    }

    async function onSubmit(data: BorrowFormValues) {
        if (!toolId) return;
        try {
            await createRequest({
                toolId,
                startDate: format(data.startDate, "yyyy-MM-dd"),
                endDate: format(data.endDate, "yyyy-MM-dd"),
            });
            handleClose();
            toast.success("Borrow request sent.");
            router.push("/requests");
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Failed to submit request.",
            );
        }
    }

    return (
        <Dialog
            open={toolId !== null}
            onOpenChange={(open) => {
                if (!open) handleClose();
            }}
        >
            <DialogContent className="shadow-none">
                <Form {...form}>
                    <form
                        onSubmit={form.handleSubmit(onSubmit)}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>Request to Borrow</DialogTitle>
                            <DialogDescription>
                                Select the dates you need this tool.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col gap-4">
                            <FormField
                                control={form.control}
                                name="startDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Start Date</FormLabel>
                                        <FormControl>
                                            <DatePickerInput
                                                value={field.value}
                                                minDate={startOfToday()}
                                                onChange={(date) => {
                                                    field.onChange(date);
                                                    if (
                                                        form.getValues(
                                                            "endDate",
                                                        ) < date
                                                    ) {
                                                        form.setValue(
                                                            "endDate",
                                                            addDays(date, 1),
                                                        );
                                                    }
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="endDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Return By</FormLabel>
                                        <FormControl>
                                            <DatePickerInput
                                                value={field.value}
                                                minDate={startDate}
                                                onChange={field.onChange}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.formState.isSubmitting}
                            >
                                Send Request
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
