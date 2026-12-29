import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import resolveUrl from "../operations/resolveUrl";
import getCalendar from "../operations/getCalendar";
import { calendarOf, calendarOut, calendarPage, orNotFound, slugOf } from "../lib/luma";

export default defineCommand({
  name: "calendar show",
  summary: "A Luma host calendar's profile: name, description, website and social handles, verified, followers, time zone and tags",
  args: z.object({
    id: z.string().min(1).describe("the calendar: its luma.com link (https://luma.com/design), its slug (design) or its id (cal-…), as event show gives it (calendar.id)"),
  }),
  uses: [resolveUrl, getCalendar],
  output: calendarOut.extend({
    description: z.string().nullable(),
    avatarUrl: z.string().nullable(),
    coverUrl: z.string().nullable(),
    timezone: z.string().nullable(),
    followers: z.number().nullable(),
    hasUpcomingEvents: z.boolean().nullable(),
    tags: z.array(z.string()),
  }),
  run: async ({ id }, { call }) => {
    const slug = slugOf(id);
    let page: z.infer<typeof calendarPage>;
    if (slug.startsWith("cal-")) page = await orNotFound(call(getCalendar, { calendar: slug }), `Luma has no calendar "${slug}".`);
    else {
      const r = await orNotFound(call(resolveUrl, { slug }), `Luma has no page "${slug}": copy the calendar's luma.com link, or give its cal- id.`);
      if (r.kind !== "calendar") inputFailure(`luma.com/${slug} is a ${r.kind} page, not a host calendar.`);
      page = r.data as z.infer<typeof calendarPage>;
    }
    const c = page.calendar;
    return {
      ...calendarOf(c),
      description: c.description_short?.trim() || null,
      avatarUrl: c.avatar_url ?? null,
      coverUrl: c.cover_image_url ?? null,
      timezone: c.timezone ?? null,
      followers: page.follower_count ?? null,
      hasUpcomingEvents: page.has_upcoming_events ?? null,
      tags: (page.tags ?? []).map((t) => t.name),
    };
  },
});
