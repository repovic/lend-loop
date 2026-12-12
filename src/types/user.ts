import { Id } from "../../convex/_generated/dataModel";

export enum UserRole {
    USER = "user",
    ADMIN = "admin",
}

export interface User {
    _id: Id<"users">;
    clerkId: string;
    fullName: string;
    emailAddress: string;
    role: UserRole;
    isTrustedLender: boolean;
    createdAt: number;
}
