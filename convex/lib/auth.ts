import { UserRole } from "../../src/types/user";
import { Doc } from "../_generated/dataModel";
import { MutationCtx, QueryCtx } from "../_generated/server";

/**
 * Resolves the authenticated user from Convex's verified Clerk JWT identity.
 * Throws if unauthenticated or if the user record has not been synced yet.
 */
export async function requireUser(
    ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
        throw new Error("UNAUTHORIZED");
    }

    const user = await ctx.db
        .query("users")
        .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
        .unique();

    if (!user) {
        throw new Error("PROFILE_NOT_INITIALIZED");
    }

    return user;
}

/**
 * Enforces admin role on the server side (Convex function layer).
 */
export async function requireAdmin(
    ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
    const user = await requireUser(ctx);
    if (user.role !== UserRole.ADMIN) {
        throw new Error("FORBIDDEN");
    }
    return user;
}
