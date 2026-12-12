import { v } from "convex/values";
import {
    internalMutation,
    internalQuery,
    mutation,
    MutationCtx,
    query,
    QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { UserRole } from "../src/types/user";
import { Doc } from "./_generated/dataModel";
import { requireUser } from "./lib/auth";

function isValidIsoDate(s: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

async function enrichLoans(ctx: QueryCtx | MutationCtx, loans: Doc<"loans">[]) {
    const toolIds = [...new Set(loans.map((l) => l.toolId))];
    const userIds = [
        ...new Set(loans.flatMap((l) => [l.borrowerId, l.lenderId])),
    ];

    const [tools, users, eventsList] = await Promise.all([
        Promise.all(toolIds.map((id) => ctx.db.get(id))),
        Promise.all(userIds.map((id) => ctx.db.get(id))),
        Promise.all(
            loans.map((l) =>
                ctx.db
                    .query("automationEvents")
                    .withIndex("by_loan", (q) => q.eq("loanId", l._id))
                    .order("desc")
                    .take(3),
            ),
        ),
    ]);

    const toolMap = new Map(tools.filter(Boolean).map((t) => [t!._id, t!]));
    const userMap = new Map(users.filter(Boolean).map((u) => [u!._id, u!]));

    return loans.map((l, idx) => {
        const tool = toolMap.get(l.toolId);
        const borrower = userMap.get(l.borrowerId);
        const lender = userMap.get(l.lenderId);
        return {
            ...l,
            toolName: tool?.name ?? "(Removed Tool)",
            toolCategory: tool?.category ?? "",
            borrowerName: borrower?.fullName ?? "Neighbor",
            lenderName: lender?.fullName ?? "Neighbor",
            lenderTrusted: lender?.isTrustedLender ?? false,
            recentAutomation: eventsList[idx].map((ev) => ({
                _id: ev._id,
                eventType: ev.eventType,
                status: ev.status,
                summary: ev.summary,
                createdAt: ev.createdAt,
            })),
        };
    });
}

export const createRequest = mutation({
    args: {
        toolId: v.id("tools"),
        startDate: v.string(),
        endDate: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const tool = await ctx.db.get(args.toolId);
        if (!tool) throw new Error("Tool not found.");
        if (!tool.isAvailable) {
            throw new Error("This tool is currently on loan and unavailable.");
        }
        if (tool.ownerId === user._id) {
            throw new Error("You cannot request to borrow your own tool.");
        }
        if (!isValidIsoDate(args.startDate) || !isValidIsoDate(args.endDate)) {
            throw new Error("Invalid date format. Expected YYYY-MM-DD.");
        }
        if (args.endDate < args.startDate) {
            throw new Error("End date must be on or after start date.");
        }

        const now = Date.now();
        const loanId = await ctx.db.insert("loans", {
            toolId: tool._id,
            borrowerId: user._id,
            lenderId: tool.ownerId,
            startDate: args.startDate,
            endDate: args.endDate,
            status: "pending",
            reminderCount: 0,
            createdAt: now,
            updatedAt: now,
        });

        const lender = await ctx.db.get(tool.ownerId);
        await ctx.scheduler.runAfter(
            0,
            internal.notifications.sendRequestNotification,
            {
                loanId,
                eventType: "request_created",
                status: "pending",
                toolName: tool.name,
                recipientName: lender?.fullName ?? "Neighbor",
                recipientEmail: lender?.emailAddress ?? "",
                actorName: user.fullName,
                startDate: args.startDate,
                endDate: args.endDate,
                idempotencyKey: `request_created:${loanId}`,
            },
        );

        return loanId;
    },
});

export const respondToRequest = mutation({
    args: {
        loanId: v.id("loans"),
        decision: v.union(v.literal("approved"), v.literal("declined")),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const loan = await ctx.db.get(args.loanId);
        if (!loan) throw new Error("Loan request not found.");

        if (loan.lenderId !== user._id) {
            throw new Error("FORBIDDEN");
        }
        if (loan.status !== "pending") {
            throw new Error(
                "Only pending requests can be approved or declined.",
            );
        }

        const tool = await ctx.db.get(loan.toolId);
        if (!tool) throw new Error("Tool not found.");

        if (args.decision === "approved") {
            if (!tool.isAvailable) {
                throw new Error("Tool is already loaned out.");
            }
            await ctx.db.patch(tool._id, {
                isAvailable: false,
                updatedAt: Date.now(),
            });
        }

        await ctx.db.patch(loan._id, {
            status: args.decision,
            updatedAt: Date.now(),
        });

        const borrower = await ctx.db.get(loan.borrowerId);
        await ctx.scheduler.runAfter(
            0,
            internal.notifications.sendRequestNotification,
            {
                loanId: loan._id,
                eventType: `request_${args.decision}`,
                status: args.decision,
                toolName: tool.name,
                recipientName: borrower?.fullName ?? "Neighbor",
                recipientEmail: borrower?.emailAddress ?? "",
                actorName: user.fullName,
                startDate: loan.startDate,
                endDate: loan.endDate,
                idempotencyKey: `request_${args.decision}:${loan._id}`,
            },
        );
    },
});

export const markReturned = mutation({
    args: {
        loanId: v.id("loans"),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const loan = await ctx.db.get(args.loanId);
        if (!loan) throw new Error("Loan not found.");

        if (loan.lenderId !== user._id && loan.borrowerId !== user._id) {
            throw new Error("FORBIDDEN");
        }
        if (loan.status !== "approved") {
            throw new Error(
                "Only approved active loans can be marked as returned.",
            );
        }

        const tool = await ctx.db.get(loan.toolId);
        if (tool) {
            await ctx.db.patch(tool._id, {
                isAvailable: true,
                updatedAt: Date.now(),
            });
        }

        await ctx.db.patch(loan._id, {
            status: "returned",
            updatedAt: Date.now(),
        });

        const counterpartyId =
            user._id === loan.lenderId ? loan.borrowerId : loan.lenderId;
        const counterparty = await ctx.db.get(counterpartyId);

        await ctx.scheduler.runAfter(
            0,
            internal.notifications.sendRequestNotification,
            {
                loanId: loan._id,
                eventType: "loan_returned",
                status: "returned",
                toolName: tool?.name ?? "Tool",
                recipientName: counterparty?.fullName ?? "Neighbor",
                recipientEmail: counterparty?.emailAddress ?? "",
                actorName: user.fullName,
                startDate: loan.startDate,
                endDate: loan.endDate,
                idempotencyKey: `loan_returned:${loan._id}`,
            },
        );
    },
});

export const getAll = query({
    args: {
        borrowerId: v.optional(v.id("users")),
        lenderId: v.optional(v.id("users")),
    },
    handler: async (ctx, args) => {
        const currentUser = await requireUser(ctx);
        const isAdmin = currentUser.role === UserRole.ADMIN;

        if (!args.borrowerId && !args.lenderId) {
            if (!isAdmin) {
                throw new Error("FORBIDDEN");
            }
            const loans = await ctx.db.query("loans").order("desc").collect();
            return await enrichLoans(ctx, loans);
        }

        if (
            (args.borrowerId && args.borrowerId !== currentUser._id) ||
            (args.lenderId && args.lenderId !== currentUser._id)
        ) {
            if (!isAdmin) {
                throw new Error("FORBIDDEN");
            }
        }

        if (args.lenderId) {
            const loans = await ctx.db
                .query("loans")
                .withIndex("by_lender", (q) => q.eq("lenderId", args.lenderId!))
                .order("desc")
                .collect();
            const filtered = args.borrowerId
                ? loans.filter((l) => l.borrowerId === args.borrowerId)
                : loans;
            return await enrichLoans(ctx, filtered);
        }

        const loans = await ctx.db
            .query("loans")
            .withIndex("by_borrower", (q) =>
                q.eq("borrowerId", args.borrowerId!),
            )
            .order("desc")
            .collect();
        return await enrichLoans(ctx, loans);
    },
});

/**
 * Internal query used by the signed n8n HTTP endpoint to fetch overdue approved loans.
 * Returns minimized fields only (no clerkId, no internal user metadata).
 */
export const getOverdueLoansInternal = internalQuery({
    args: {
        todayIso: v.string(),
    },
    handler: async (ctx, args) => {
        const approvedLoans = await ctx.db
            .query("loans")
            .withIndex("by_status", (q) => q.eq("status", "approved"))
            .collect();

        const overdue = approvedLoans.filter((l) => l.endDate < args.todayIso);

        const results = await Promise.all(
            overdue.map(async (loan) => {
                const [tool, borrower] = await Promise.all([
                    ctx.db.get(loan.toolId),
                    ctx.db.get(loan.borrowerId),
                ]);

                const idempotencyKey = `overdue_reminder:${loan._id}:${args.todayIso}`;
                const alreadySentToday = await ctx.db
                    .query("automationEvents")
                    .withIndex("by_idempotencyKey", (q) =>
                        q.eq("idempotencyKey", idempotencyKey),
                    )
                    .unique();

                if (alreadySentToday) return null;

                return {
                    loanId: loan._id,
                    toolName: tool?.name ?? "Tool",
                    dueDate: loan.endDate,
                    borrowerName: borrower?.fullName ?? "Neighbor",
                    borrowerEmail: borrower?.emailAddress ?? "",
                    idempotencyKey,
                };
            }),
        );

        return results.filter(Boolean);
    },
});

/**
 * Idempotent write-back called by n8n after sending an overdue reminder.
 * Retries with the same idempotencyKey are safely deduplicated.
 */
export const recordReminderInternal = internalMutation({
    args: {
        loanId: v.id("loans"),
        idempotencyKey: v.string(),
        status: v.union(v.literal("sent"), v.literal("failed")),
        summary: v.string(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("automationEvents")
            .withIndex("by_idempotencyKey", (q) =>
                q.eq("idempotencyKey", args.idempotencyKey),
            )
            .unique();

        if (existing) {
            return { duplicate: true, eventId: existing._id };
        }

        const loan = await ctx.db.get(args.loanId);
        if (!loan) {
            throw new Error("Loan not found for reminder write-back.");
        }

        const now = Date.now();
        const eventId = await ctx.db.insert("automationEvents", {
            loanId: args.loanId,
            eventType: "overdue_reminder",
            idempotencyKey: args.idempotencyKey,
            status: args.status,
            summary: args.summary,
            createdAt: now,
        });

        if (args.status === "sent") {
            await ctx.db.patch(args.loanId, {
                lastReminderSentAt: now,
                reminderCount: (loan.reminderCount ?? 0) + 1,
                updatedAt: now,
            });
        }

        return { duplicate: false, eventId };
    },
});

export const recordNotificationEventInternal = internalMutation({
    args: {
        loanId: v.id("loans"),
        eventType: v.string(),
        idempotencyKey: v.string(),
        status: v.union(v.literal("sent"), v.literal("failed")),
        summary: v.string(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("automationEvents")
            .withIndex("by_idempotencyKey", (q) =>
                q.eq("idempotencyKey", args.idempotencyKey),
            )
            .unique();

        if (existing) return existing._id;

        return await ctx.db.insert("automationEvents", {
            loanId: args.loanId,
            eventType: args.eventType,
            idempotencyKey: args.idempotencyKey,
            status: args.status,
            summary: args.summary,
            createdAt: Date.now(),
        });
    },
});
