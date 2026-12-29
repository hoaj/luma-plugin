// From captures/calendar-show-id/GET-calendar-get.shape.json: a host calendar's page by its cal- id, as Luma's
// embedded calendar asks for it.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { calendarPage } from "../lib/luma";

export default defineOperation({
  name: "GET /calendar/get",
  effect: "read",
  rest: { method: "GET", path: "/calendar/get", query: (v) => ({ api_id: v.calendar }) },
  variables: z.object({ calendar: z.string().min(1) }),
  response: calendarPage,
  needs: { calendar: { value: "cal-HImlOWziQ7yD36i" } },
});
