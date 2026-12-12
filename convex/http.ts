import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { verifySignature } from "./lib/hmac";
import { Id } from "./_generated/dataModel";

const http = httpRouter();

/**
 * Signed GET endpoint for n8n daily overdue reminder workflow.
 * Verifies HMAC-SHA256 over `${timestamp}.${queryString}` (or empty string).
 */
http.route({
    path: "/api/n8n/overdue-loans",
    method: "GET",
    handler: httpAction(async (ctx, request) => {
        const secret = process.env.N8N_WEBHOOK_SECRET ?? "";
        const timestamp = request.headers.get("X-LendLoop-Timestamp");
        const signature = request.headers.get("X-LendLoop-Signature");

        const url = new URL(request.url);
        const todayIso =
            url.searchParams.get("date") ??
            new Date().toISOString().slice(0, 10);

        const payloadToVerify = `GET:/api/n8n/overdue-loans:${todayIso}`;
        const valid = await verifySignature(
            secret,
            timestamp,
            signature,
            payloadToVerify,
        );

        if (!valid) {
            return new Response(
                JSON.stringify({ error: "Invalid signature" }),
                {
                    status: 401,
                    headers: { "Content-Type": "application/json" },
                },
            );
        }

        const loans = await ctx.runQuery(
            internal.loans.getOverdueLoansInternal,
            {
                todayIso,
            },
        );

        return new Response(JSON.stringify({ date: todayIso, loans }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }),
});

/**
 * Signed, idempotent POST write-back endpoint called by n8n after sending a reminder.
 */
http.route({
    path: "/api/n8n/overdue-reminder-ack",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
        const secret = process.env.N8N_WEBHOOK_SECRET ?? "";
        const timestamp = request.headers.get("X-LendLoop-Timestamp");
        const signature = request.headers.get("X-LendLoop-Signature");
        const rawBody = await request.text();

        const valid = await verifySignature(
            secret,
            timestamp,
            signature,
            rawBody,
        );
        if (!valid) {
            return new Response(
                JSON.stringify({ error: "Invalid signature" }),
                {
                    status: 401,
                    headers: { "Content-Type": "application/json" },
                },
            );
        }

        let parsed: {
            loanId: string;
            idempotencyKey: string;
            status?: "sent" | "failed";
            summary?: string;
        };
        try {
            parsed = JSON.parse(rawBody);
        } catch {
            return new Response(
                JSON.stringify({ error: "Invalid JSON body" }),
                {
                    status: 400,
                    headers: { "Content-Type": "application/json" },
                },
            );
        }

        if (!parsed.loanId || !parsed.idempotencyKey) {
            return new Response(
                JSON.stringify({
                    error: "loanId and idempotencyKey are required",
                }),
                {
                    status: 400,
                    headers: { "Content-Type": "application/json" },
                },
            );
        }

        const result = await ctx.runMutation(
            internal.loans.recordReminderInternal,
            {
                loanId: parsed.loanId as Id<"loans">,
                idempotencyKey: parsed.idempotencyKey,
                status: parsed.status === "failed" ? "failed" : "sent",
                summary: parsed.summary ?? "Overdue reminder sent.",
            },
        );

        return new Response(JSON.stringify({ ok: true, ...result }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }),
});

export default http;
