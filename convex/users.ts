import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { UserRole } from "../src/types/user";
import { requireAdmin } from "./lib/auth";

export const getMe = query({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) return null;

        return await ctx.db
            .query("users")
            .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
            .unique();
    },
});

export const sync = mutation({
    args: {
        displayName: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorized: sign in required.");
        }

        const emailAddress = identity.email ?? "";
        const jwtFullName = [identity.givenName, identity.familyName]
            .filter(Boolean)
            .join(" ")
            .trim();
        const jwtName =
            jwtFullName ||
            (identity.name && identity.name !== emailAddress
                ? identity.name.trim()
                : "");
        const clientName = (args.displayName ?? "")
            .replace(/[\r\n\t]/g, " ")
            .trim()
            .slice(0, 80);

        const fullName =
            jwtName ||
            clientName ||
            identity.nickname?.trim() ||
            emailAddress ||
            "Neighbor";

        const adminEmails = (process.env.ADMIN_EMAILS ?? "")
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);

        const shouldBeAdmin =
            emailAddress !== "" &&
            adminEmails.includes(emailAddress.toLowerCase());

        const existing = await ctx.db
            .query("users")
            .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
            .unique();

        if (existing) {
            const updates: Partial<typeof existing> = {};
            if (existing.fullName !== fullName) updates.fullName = fullName;
            if (emailAddress && existing.emailAddress !== emailAddress)
                updates.emailAddress = emailAddress;
            if (existing.isTrustedLender === undefined)
                updates.isTrustedLender = false;
            if (shouldBeAdmin && existing.role !== UserRole.ADMIN)
                updates.role = UserRole.ADMIN;
            if (Object.keys(updates).length > 0) {
                await ctx.db.patch(existing._id, updates);
            }
            return existing._id;
        }

        return await ctx.db.insert("users", {
            clerkId: identity.subject,
            fullName,
            emailAddress,
            role: shouldBeAdmin ? UserRole.ADMIN : UserRole.USER,
            isTrustedLender: false,
            createdAt: Date.now(),
        });
    },
});

export const update = mutation({
    args: {
        userId: v.id("users"),
        isTrustedLender: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const target = await ctx.db.get(args.userId);
        if (!target) {
            throw new Error("USER_NOT_FOUND");
        }
        const updates: { isTrustedLender?: boolean } = {};
        if (args.isTrustedLender !== undefined) {
            updates.isTrustedLender = args.isTrustedLender;
        }
        if (Object.keys(updates).length > 0) {
            await ctx.db.patch(args.userId, updates);
        }
    },
});

export const getAll = query({
    args: {},
    handler: async (ctx) => {
        await requireAdmin(ctx);
        const users = await ctx.db.query("users").collect();
        return users.map((u) => ({
            _id: u._id,
            fullName: u.fullName,
            emailAddress: u.emailAddress,
            role: u.role,
            isTrustedLender: u.isTrustedLender,
        }));
    },
});

/**
 * CLI-only helper for promoting a user to admin during local testing:
 * npx convex run users:promoteAdmin '{"emailAddress":"you@example.com"}'
 */
export const promoteAdmin = internalMutation({
    args: { emailAddress: v.string() },
    handler: async (ctx, args) => {
        const user = await ctx.db
            .query("users")
            .withIndex("by_emailAddress", (q) =>
                q.eq("emailAddress", args.emailAddress),
            )
            .unique();
        if (!user)
            throw new Error("User not found for email: " + args.emailAddress);
        await ctx.db.patch(user._id, { role: UserRole.ADMIN });
        return { promoted: user._id };
    },
});
