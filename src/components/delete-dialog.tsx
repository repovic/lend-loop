"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function DeleteDialog({
    target,
    onClose,
    onConfirm,
    successMessage = "Listing deleted.",
}: {
    target: { id: string; name: string } | null;
    onClose: () => void;
    onConfirm: (id: string) => Promise<unknown>;
    successMessage?: string;
}) {
    const [isDeleting, setIsDeleting] = useState(false);

    async function handleDelete() {
        if (!target) return;
        setIsDeleting(true);
        try {
            await onConfirm(target.id);
            onClose();
            toast.success(successMessage);
        } catch (error) {
            toast.error(
                error instanceof Error ? error.message : "Delete failed.",
            );
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <Dialog
            open={target !== null}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="shadow-none">
                <DialogHeader>
                    <DialogTitle>Delete Listing</DialogTitle>
                    <DialogDescription>
                        Are you sure you want to delete &ldquo;{target?.name}
                        &rdquo;? This action cannot be undone.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isDeleting}
                        onClick={handleDelete}
                    >
                        Delete
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
