// From captures/event-show/GET-event-get.shape.json: one event's page, by its slug or evt- id: the list's entry plus
// its text, categories, ticket types, registration questions and refund policy.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { entry } from "../lib/luma";

export default defineOperation({
  name: "GET /event/get",
  effect: "read",
  rest: { method: "GET", path: "/event/get", query: (v) => ({ event_api_id: v.event }) },
  variables: z.object({ event: z.string().min(1) }),
  response: entry.extend({
    // a rich-text document (ProseMirror): nodes with `text` or `content`
    description_mirror: z.unknown().nullish(),
    categories: z.array(z.object({ slug: z.string().nullish(), name: z.string() })).nullish(),
    sold_out: z.boolean().nullish(),
    has_available_ticket_types: z.boolean().nullish(),
    refund_policy: z.unknown().nullish(),
    locale: z.string().nullish(),
    ticket_types: z
      .array(
        z.object({
          api_id: z.string().nullish(),
          name: z.string().nullish(),
          description: z.string().nullish(),
          type: z.string().nullish(),
          cents: z.number().nullish(),
          min_cents: z.number().nullish(),
          currency: z.string().nullish(),
          is_flexible: z.boolean().nullish(),
          is_hidden: z.boolean().nullish(),
          is_disabled: z.boolean().nullish(),
          require_approval: z.boolean().nullish(),
          spots_remaining: z.number().nullish(),
          membership_restriction: z.unknown().nullish(),
        }),
      )
      .nullish(),
    registration_questions: z.array(z.object({ label: z.string().nullish(), question_type: z.string().nullish(), required: z.boolean().nullish() })).nullish(),
  }),
  needs: { event: { from: "GET /discover/get-paginated-events", pick: (r) => r.entries[0]?.event.url } },
});
