import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { signPayload } from "./lib/hmac";

/**
 * Sends a minimized, HMAC-signed webhook payload to n8n when a loan request
 * is created or changes status. Records outcome in automationEvents.
 */
export const sendRequestNotification = internalAction({
    args: {
        loanId: v.id("loans"),
        eventType: v.string(),
        status: v.string(),
        toolName: v.string(),
        recipientName: v.string(),
        recipientEmail: v.string(),
        actorName: v.string(),
        startDate: v.string(),
        endDate: v.string(),
        idempotencyKey: v.string(),
    },
    handler: async (ctx, args) => {
        const webhookUrl = process.env.N8N_WEBHOOK_URL;
        const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

        if (!webhookUrl || !webhookSecret) {
            await ctx.runMutation(
                internal.loans.recordNotificationEventInternal,
                {
                    loanId: args.loanId,
                    eventType: args.eventType,
                    idempotencyKey: args.idempotencyKey,
                    status: "failed",
                    summary:
                        "n8n webhook not configured (missing N8N_WEBHOOK_URL/SECRET).",
                },
            );
            return;
        }

        // Data minimization: send only fields required to compose the notification.
        const body = JSON.stringify({
            eventType: args.eventType,
            loanId: args.loanId,
            status: args.status,
            toolName: args.toolName,
            recipientName: args.recipientName,
            recipientEmail: args.recipientEmail,
            actorName: args.actorName,
            startDate: args.startDate,
            endDate: args.endDate,
            idempotencyKey: args.idempotencyKey,
        });

        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = await signPayload(webhookSecret, timestamp, body);

        try {
            const res = await fetch(webhookUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-LendLoop-Timestamp": timestamp,
                    "X-LendLoop-Signature": signature,
                },
                body,
            });

            if (!res.ok) {
                throw new Error(`n8n responded with HTTP ${res.status}`);
            }

            await ctx.runMutation(
                internal.loans.recordNotificationEventInternal,
                {
                    loanId: args.loanId,
                    eventType: args.eventType,
                    idempotencyKey: args.idempotencyKey,
                    status: "sent",
                    summary: `Notification sent (${args.status}).`,
                },
            );
        } catch (err) {
            await ctx.runMutation(
                internal.loans.recordNotificationEventInternal,
                {
                    loanId: args.loanId,
                    eventType: args.eventType,
                    idempotencyKey: args.idempotencyKey,
                    status: "failed",
                    summary:
                        err instanceof Error
                            ? `Webhook failed: ${err.message}.`
                            : "Webhook failed.",
                },
            );
        }
    },
});
