// From captures/calendar-show/GET-url.shape.json: what a luma.com address is (an event, a host calendar, a city page,
// a category), as the site asks when it opens one; for a calendar, its page.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { calendarPage } from "../lib/luma";

export default defineOperation({
  name: "GET /url",
  effect: "read",
  rest: { method: "GET", path: "/url", query: (v) => ({ url: v.slug }) },
  variables: z.object({ slug: z.string().min(1) }),
  // A calendar's page is read in full; any other kind (an event, a city, a category, what Luma adds later) only by name.
  response: z.union([
    z.object({ kind: z.literal("calendar"), data: calendarPage }),
    z.object({ kind: z.string().min(1).refine((k) => k !== "calendar"), data: z.unknown() }),
  ]),
  needs: { slug: { value: "design" } },
});
