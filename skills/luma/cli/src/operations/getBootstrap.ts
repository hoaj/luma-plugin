// From captures/event-search/GET-discover-bootstrap-page.shape.json: Luma's discover page, with the cities it has a page
// for (slug, name, coordinate) and its categories (slug, name). `event search` reads its city and category from it.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";

export default defineOperation({
  name: "GET /discover/bootstrap-page",
  effect: "read",
  rest: { method: "GET", path: "/discover/bootstrap-page", query: () => ({}) },
  variables: z.object({}),
  response: z.object({
    places: z.array(
      z.object({
        place: z.object({
          api_id: z.string().min(1),
          slug: z.string().min(1),
          name: z.string().min(1),
          coordinate: z.object({ latitude: z.number(), longitude: z.number() }),
          timezone: z.string().nullish(),
          geo_continent: z.string().nullish(),
        }),
        event_count: z.number().nullish(),
      }),
    ),
    categories: z.array(z.object({ category: z.object({ api_id: z.string().min(1), slug: z.string().min(1), name: z.string().min(1) }) })),
  }),
  needs: {},
});
