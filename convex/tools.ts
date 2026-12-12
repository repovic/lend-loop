import { v } from "convex/values";
import { UserRole } from "../src/types/user";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";

/**
 * Unified tool listing:
 * - Unauthenticated callers receive available tools with minimized fields only
 *   (name, category, trustedLender) — never owner details, descriptions, or conditions.
 * - Authenticated users receive full tool details with category, availability,
 *   owner, and search filters.
 */
export const getAll = query({
    args: {
        category: v.optional(v.string()),
        availableOnly: v.optional(v.boolean()),
        ownerId: v.optional(v.string()),
        search: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        const currentUser = identity
            ? await ctx.db
                  .query("users")
                  .withIndex("by_clerkId", (q) =>
                      q.eq("clerkId", identity.subject),
                  )
                  .unique()
            : null;

        const tools =
            args.category && args.category !== "all"
                ? await ctx.db
                      .query("tools")
                      .withIndex("by_category", (q) =>
                          q.eq("category", args.category!),
                      )
                      .order("desc")
                      .collect()
                : await ctx.db.query("tools").order("desc").collect();

        const search = args.search?.trim().toLowerCase() ?? "";

        if (!currentUser) {
            const availableTools = tools.filter((t) => {
                if (!t.isAvailable) return false;
                if (search && !t.name.toLowerCase().includes(search)) {
                    return false;
                }
                return true;
            });

            const ownerIds = [...new Set(availableTools.map((t) => t.ownerId))];
            const owners = await Promise.all(
                ownerIds.map((id) => ctx.db.get(id)),
            );
            const trustedMap = new Map(
                owners.filter(Boolean).map((u) => [u!._id, u!.isTrustedLender]),
            );

            return availableTools.map((t) => ({
                _id: t._id,
                name: t.name,
                category: t.category,
                isTrustedLender: trustedMap.get(t.ownerId) ?? false,
                isAvailable: true as const,
                isOwn: false as const,
            }));
        }

        const filtered = tools.filter((t) => {
            if (args.ownerId) {
                if (args.ownerId === "mine" && t.ownerId !== currentUser._id) {
                    return false;
                }
                if (args.ownerId !== "mine" && t.ownerId !== args.ownerId) {
                    return false;
                }
            }
            if (args.availableOnly && !t.isAvailable) {
                return false;
            }
            if (
                search &&
                !t.name.toLowerCase().includes(search) &&
                !t.description.toLowerCase().includes(search)
            ) {
                return false;
            }
            return true;
        });

        const ownerIds = [...new Set(filtered.map((t) => t.ownerId))];
        const owners = await Promise.all(ownerIds.map((id) => ctx.db.get(id)));
        const ownerMap = new Map(
            owners.filter(Boolean).map((u) => [u!._id, u!]),
        );

        return filtered.map((t) => {
            const owner = ownerMap.get(t.ownerId);
            return {
                _id: t._id,
                name: t.name,
                category: t.category,
                condition: t.condition,
                description: t.description,
                isAvailable: t.isAvailable,
                ownerId: t.ownerId,
                ownerName: owner?.fullName ?? "Neighbor",
                isTrustedLender: owner?.isTrustedLender ?? false,
                isOwn: t.ownerId === currentUser._id,
                createdAt: t.createdAt,
            };
        });
    },
});

export const getById = query({
    args: {
        toolId: v.id("tools"),
    },
    handler: async (ctx, args) => {
        const currentUser = await requireUser(ctx);
        const tool = await ctx.db.get(args.toolId);
        if (!tool) return null;

        const owner = await ctx.db.get(tool.ownerId);
        return {
            _id: tool._id,
            name: tool.name,
            category: tool.category,
            condition: tool.condition,
            description: tool.description,
            isAvailable: tool.isAvailable,
            ownerId: tool.ownerId,
            ownerName: owner?.fullName ?? "Neighbor",
            isTrustedLender: owner?.isTrustedLender ?? false,
            isOwn: tool.ownerId === currentUser._id,
            createdAt: tool.createdAt,
        };
    },
});

export const create = mutation({
    args: {
        name: v.string(),
        category: v.string(),
        condition: v.string(),
        description: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);

        const name = args.name.trim();
        const description = args.description.trim();
        if (!name || name.length > 100) {
            throw new Error("Tool name must be between 1 and 100 characters.");
        }
        if (!description || description.length > 500) {
            throw new Error(
                "Description must be between 1 and 500 characters.",
            );
        }

        const now = Date.now();
        return await ctx.db.insert("tools", {
            name,
            category: args.category.trim().toLowerCase(),
            condition: args.condition.trim().toLowerCase(),
            description,
            ownerId: user._id,
            isAvailable: true,
            createdAt: now,
            updatedAt: now,
        });
    },
});

export const update = mutation({
    args: {
        toolId: v.id("tools"),
        name: v.string(),
        category: v.string(),
        condition: v.string(),
        description: v.string(),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const tool = await ctx.db.get(args.toolId);
        if (!tool) throw new Error("Tool not found.");

        if (tool.ownerId !== user._id) {
            throw new Error("FORBIDDEN");
        }

        await ctx.db.patch(args.toolId, {
            name: args.name.trim(),
            category: args.category.trim().toLowerCase(),
            condition: args.condition.trim().toLowerCase(),
            description: args.description.trim(),
            updatedAt: Date.now(),
        });
    },
});

export const remove = mutation({
    args: {
        toolId: v.id("tools"),
    },
    handler: async (ctx, args) => {
        const user = await requireUser(ctx);
        const tool = await ctx.db.get(args.toolId);
        if (!tool) throw new Error("Tool not found.");

        if (tool.ownerId !== user._id && user.role !== UserRole.ADMIN) {
            throw new Error("FORBIDDEN");
        }

        const activeLoans = await ctx.db
            .query("loans")
            .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
            .filter((q) => q.eq(q.field("status"), "approved"))
            .collect();

        if (activeLoans.length > 0) {
            throw new Error(
                "Cannot delete a tool while it has an active approved loan.",
            );
        }

        await ctx.db.delete(args.toolId);
    },
});
