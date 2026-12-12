import { Id } from "../../convex/_generated/dataModel";

export enum AutomationEventType {
    REQUEST_NOTIFICATION = "request_notification",
    OVERDUE_REMINDER = "overdue_reminder",
}

export enum AutomationEventStatus {
    SENT = "sent",
    FAILED = "failed",
}

export interface AutomationEvent {
    _id: Id<"automationEvents">;
    loanId: Id<"loans">;
    eventType: AutomationEventType;
    idempotencyKey: string;
    status: AutomationEventStatus;
    summary: string;
    createdAt: number;
}
