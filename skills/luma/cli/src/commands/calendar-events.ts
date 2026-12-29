import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import resolveUrl from "../operations/resolveUrl";
import listCalendarEvents from "../operations/listCalendarEvents";
import { eventOf, eventOut, orNotFound, slugOf } from "../lib/luma";

export default defineCommand({
  name: "calendar events",
  summary: "A Luma host calendar's events (a community, a venue, a company), upcoming soonest first or past latest first, 50 a page",
  args: z.object({
    id: z.string().min(1).describe("the calendar: its luma.com link (https://luma.com/design), its slug (design) or its id (cal-…), as event show gives it (calendar.id)"),
    past: z.boolean().default(false).describe("its past events, latest first, instead of the upcoming ones"),
    cursor: z.string().min(1).optional().describe("the next page: nextCursor from the call before, with the same other flags"),
  }),
  uses: [resolveUrl, listCalendarEvents],
  output: z.object({
    calendar: z.object({ id: z.string().min(1), slug: z.string().nullable() }),
    period: z.enum(["future", "past"]),
    events: z.array(eventOut),
    nextCursor: z.string().nullable(),
  }),
  run: async ({ id, past, cursor }, { call }) => {
    const slug = slugOf(id);
    let calendar = { id: slug, slug: null as string | null };
    if (!slug.startsWith("cal-")) {
      const r = await orNotFound(call(resolveUrl, { slug }), `Luma has no page "${slug}": copy the calendar's luma.com link, or give its cal- id.`);
      if (r.kind !== "calendar") inputFailure(`luma.com/${slug} is a ${r.kind} page, not a host calendar.`);
      calendar = { id: (r.data as { calendar: { api_id: string } }).calendar.api_id, slug };
    }
    const period = past ? "past" : "future";
    const r = await orNotFound(call(listCalendarEvents, { calendar: calendar.id, period, cursor }), `Luma has no calendar "${calendar.id}".`);
    return { calendar, period, events: r.entries.map(eventOf), nextCursor: r.has_more && r.next_cursor ? r.next_cursor : null };
  },
});
