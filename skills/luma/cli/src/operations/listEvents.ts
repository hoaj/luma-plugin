// From captures/event-search/GET-discover-get-paginated-events.shape.json: Luma's discover feed of events near a
// point, soonest first, 50 a page; optionally one category, or matching search words.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { PAGE_SIZE, page } from "../lib/luma";

export default defineOperation({
  name: "GET /discover/get-paginated-events",
  effect: "read",
  rest: {
    method: "GET",
    path: "/discover/get-paginated-events",
    query: (v) => ({
      latitude: v.latitude,
      longitude: v.longitude,
      discover_category_api_id: v.category,
      query: v.query,
      pagination_limit: String(PAGE_SIZE),
      pagination_cursor: v.cursor,
    }),
  },
  variables: z.object({
    latitude: z.string().min(1),
    longitude: z.string().min(1),
    category: z.string().min(1).optional(),
    query: z.string().min(1).optional(),
    cursor: z.string().min(1).optional(),
  }),
  response: page,
  // Berlin: a city with events every day.
  needs: { latitude: { value: "52.52" }, longitude: { value: "13.405" } },
});
