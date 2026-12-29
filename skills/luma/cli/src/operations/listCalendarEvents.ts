// From captures/calendar-events/GET-calendar-get-items.shape.json: a host calendar's events, upcoming (soonest first)
// or past (latest first), 50 a page.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { PAGE_SIZE, page } from "../lib/luma";

export default defineOperation({
  name: "GET /calendar/get-items",
  effect: "read",
  rest: {
    method: "GET",
    path: "/calendar/get-items",
    query: (v) => ({ calendar_api_id: v.calendar, period: v.period, pagination_limit: String(PAGE_SIZE), pagination_cursor: v.cursor }),
  },
  variables: z.object({ calendar: z.string().min(1), period: z.enum(["future", "past"]), cursor: z.string().min(1).optional() }),
  response: page,
  // Design Buddies, a large public calendar with events every week.
  needs: { calendar: { value: "cal-HImlOWziQ7yD36i" }, period: { value: "future" } },
});
