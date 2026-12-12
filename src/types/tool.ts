import { Id } from "../../convex/_generated/dataModel";

export enum ToolCategory {
    POWER_TOOLS = "power_tools",
    GARDEN = "garden",
    KITCHEN = "kitchen",
    CAMPING = "camping",
    AUTOMOTIVE = "automotive",
    OTHER = "other",
}

export enum ToolCondition {
    NEW = "new",
    LIKE_NEW = "like_new",
    GOOD = "good",
    FAIR = "fair",
}

export interface Tool {
    _id: Id<"tools">;
    name: string;
    category: ToolCategory;
    condition: ToolCondition;
    description: string;
    ownerId: Id<"users">;
    isAvailable: boolean;
    createdAt: number;
    updatedAt: number;
}

export interface BrowseToolItem {
    _id: Id<"tools">;
    name: string;
    category: ToolCategory;
    condition?: ToolCondition;
    description?: string;
    ownerName?: string;
    isTrustedLender: boolean;
    isAvailable: boolean;
    isOwn: boolean;
}

export interface DeleteTarget {
    id: Id<"tools">;
    name: string;
}
