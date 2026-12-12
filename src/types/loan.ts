import { Id } from "../../convex/_generated/dataModel";

export enum LoanStatus {
    PENDING = "pending",
    APPROVED = "approved",
    DECLINED = "declined",
    RETURNED = "returned",
}

export interface Loan {
    _id: Id<"loans">;
    toolId: Id<"tools">;
    borrowerId: Id<"users">;
    lenderId: Id<"users">;
    startDate: string;
    endDate: string;
    status: LoanStatus;
    lastReminderSentAt?: number;
    reminderCount?: number;
    createdAt: number;
    updatedAt: number;
}
