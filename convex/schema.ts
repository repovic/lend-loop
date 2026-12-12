import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const TOOL_CATEGORIES = [
    "power_tools",
    "garden",
    "kitchen",
    "camping",
    "automotive",
    "other",
] as const;

export const TOOL_CONDITIONS = ["new", "like_new", "good", "fair"] as const;

export default defineSchema({
    users: defineTable({
        clerkId: v.string(),
        fullName: v.string(),
        emailAddress: v.string(),
        isTrustedLender: v.boolean(),
        role: v.union(v.literal("user"), v.literal("admin")),
        createdAt: v.number(),
    })
        .index("by_clerkId", ["clerkId"])
        .index("by_emailAddress", ["emailAddress"]),

    tools: defineTable({
        name: v.string(),
        category: v.string(),
        condition: v.string(),
        description: v.string(),
        ownerId: v.id("users"),
        isAvailable: v.boolean(),
        createdAt: v.number(),
        updatedAt: v.number(),
    })
        .index("by_owner", ["ownerId"])
        .index("by_category", ["category"])
        .index("by_available", ["isAvailable"]),

    loans: defineTable({
        toolId: v.id("tools"),
        borrowerId: v.id("users"),
        lenderId: v.id("users"),
        startDate: v.string(), // YYYY-MM-DD
        endDate: v.string(), // YYYY-MM-DD
        status: v.union(
            v.literal("pending"),
            v.literal("approved"),
            v.literal("declined"),
            v.literal("returned"),
        ),
        lastReminderSentAt: v.optional(v.number()),
        reminderCount: v.optional(v.number()),
        createdAt: v.number(),
        updatedAt: v.number(),
    })
        .index("by_tool", ["toolId"])
        .index("by_borrower", ["borrowerId"])
        .index("by_lender", ["lenderId"])
        .index("by_status", ["status"]),

    // Stores idempotency keys & recent automation events for bonus UI visibility
    automationEvents: defineTable({
        loanId: v.id("loans"),
        eventType: v.string(), // "request_notification" | "overdue_reminder"
        idempotencyKey: v.string(),
        status: v.union(v.literal("sent"), v.literal("failed")),
        summary: v.string(),
        createdAt: v.number(),
    })
        .index("by_idempotencyKey", ["idempotencyKey"])
        .index("by_loan", ["loanId"]),
});
