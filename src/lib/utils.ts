export { cn } from "cn";

export function formatEnumLabel(value: string): string {
    return value.replace(/_/g, " ");
}
