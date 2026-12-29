import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getEvent from "../operations/getEvent";
import { eventOf, eventOut, orNotFound, plainText, slugOf } from "../lib/luma";

const units = (cents: number | null | undefined) => (typeof cents === "number" ? cents / 100 : null);

export default defineCommand({
  name: "event show",
  summary: "One public Luma event with its text, categories, ticket types and prices, registration questions, hosts, featured guests and refund policy",
  args: z.object({
    id: z.string().min(1).describe("the event: its luma.com link (https://luma.com/abc123), its slug (abc123) or its id (evt-…), as event search lists it"),
  }),
  uses: [getEvent],
  output: eventOut.extend({
    description: z.string().nullable(),
    categories: z.array(z.string()),
    soldOut: z.boolean().nullable(),
    hasAvailableTickets: z.boolean().nullable(),
    ticketTypes: z.array(
      z.object({
        id: z.string().nullable(),
        name: z.string().nullable(),
        description: z.string().nullable(),
        price: z.number().nullable(),
        minPrice: z.number().nullable(),
        currency: z.string().nullable(),
        flexible: z.boolean().nullable(),
        requireApproval: z.boolean().nullable(),
        spotsRemaining: z.number().nullable(),
        available: z.boolean(),
        membersOnly: z.boolean(),
      }),
    ),
    registrationQuestions: z.array(z.object({ label: z.string().nullable(), type: z.string().nullable(), required: z.boolean().nullable() })),
    refundPolicy: z.string().nullable(),
    locale: z.string().nullable(),
  }),
  run: async ({ id }, { call }) => {
    const slug = slugOf(id);
    const r = await orNotFound(call(getEvent, { event: slug }), `Luma has no public event "${slug}": copy its luma.com link, or take an id from event search.`);
    const policy = r.refund_policy;
    return {
      ...eventOf(r),
      description: plainText(r.description_mirror),
      categories: (r.categories ?? []).map((c) => c.name),
      soldOut: r.sold_out ?? null,
      hasAvailableTickets: r.has_available_ticket_types ?? null,
      ticketTypes: (r.ticket_types ?? [])
        .filter((t) => !t.is_hidden)
        .map((t) => ({
          id: t.api_id ?? null,
          name: t.name ?? null,
          description: t.description?.trim() || null,
          price: t.type === "free" ? 0 : units(t.cents),
          minPrice: units(t.min_cents),
          currency: t.currency?.toUpperCase() ?? null,
          flexible: t.is_flexible ?? null,
          requireApproval: t.require_approval ?? null,
          spotsRemaining: t.spots_remaining ?? null,
          available: !t.is_disabled && t.spots_remaining !== 0,
          membersOnly: t.membership_restriction != null,
        })),
      registrationQuestions: (r.registration_questions ?? []).map((q) => ({ label: q.label ?? null, type: q.question_type ?? null, required: q.required ?? null })),
      refundPolicy: typeof policy === "string" ? policy : policy == null ? null : plainText(policy) ?? JSON.stringify(policy),
      locale: r.locale ?? null,
    };
  },
});
