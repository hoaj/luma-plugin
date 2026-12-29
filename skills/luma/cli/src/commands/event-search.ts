import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getBootstrap from "../operations/getBootstrap";
import listEvents from "../operations/listEvents";
import { eventOf, eventOut } from "../lib/luma";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a date as YYYY-MM-DD");
const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

export default defineCommand({
  name: "event search",
  summary: "Upcoming public events in one of Luma's cities or near a point, soonest first, 50 a page, optionally in one category, by search words or between dates",
  args: z.object({
    city: z.string().min(1).optional().describe("one of Luma's cities, as its slug or name: berlin, nyc, sf, london, \"New York\", copenhagen"),
    near: z
      .string()
      .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, "latitude,longitude, e.g. 55.676,12.568")
      .optional()
      .describe("a point as latitude,longitude, for a place Luma has no city page for, e.g. 56.157,10.211"),
    category: z.string().min(1).optional().describe("one of Luma's categories, as its slug or name: tech, ai, arts, food, climate, crypto, fitness, wellness, family, books, games, running"),
    keyword: z.string().min(1).optional().describe("search words, e.g. startup or yoga"),
    from: date.optional().describe("first day, YYYY-MM-DD, in the event's own time"),
    to: date.optional().describe("last day, YYYY-MM-DD, in the event's own time"),
    cursor: z.string().min(1).optional().describe("the next page: nextCursor from the call before, with the same other flags"),
  }),
  uses: [getBootstrap, listEvents],
  output: z.object({
    place: z.object({ slug: z.string().min(1), name: z.string().min(1), latitude: z.number(), longitude: z.number() }).nullable(),
    near: z.string().min(1),
    category: z.string().nullable(),
    events: z.array(eventOut),
    nextCursor: z.string().nullable(),
  }),
  run: async ({ city, near, category, keyword, from, to, cursor }, { call }) => {
    if (!city === !near) inputFailure("Give --city or --near, one of them.");
    if (from && to && from > to) inputFailure("--from is after --to.");
    const boot = city || category ? await call(getBootstrap, {}) : null;
    let place = null;
    if (city) {
      const want = fold(city);
      const p = boot!.places.find((x) => fold(x.place.slug) === want || fold(x.place.name) === want)?.place;
      if (!p) inputFailure(`Luma has no city page for "${city}": give --near latitude,longitude instead, or one of: ${boot!.places.map((x) => x.place.slug).join(", ")}.`);
      place = { slug: p.slug, name: p.name, latitude: p.coordinate.latitude, longitude: p.coordinate.longitude };
    }
    let categoryId: string | undefined;
    let categorySlug: string | null = null;
    if (category) {
      const want = fold(category);
      const c = boot!.categories.find((x) => fold(x.category.slug) === want || fold(x.category.name) === want)?.category;
      if (!c) inputFailure(`Luma has no category "${category}": give one of ${boot!.categories.map((x) => x.category.slug).join(", ")}.`);
      categoryId = c.api_id;
      categorySlug = c.slug;
    }
    const [latitude, longitude] = near ? near.split(",") : [String(place!.latitude), String(place!.longitude)];
    const r = await call(listEvents, { latitude: latitude!, longitude: longitude!, category: categoryId, query: keyword, cursor });
    const all = r.entries.map(eventOf);
    const day = (e: { start: string }) => e.start.slice(0, 10);
    // The feed is soonest first, so once a page passes --to the rest are later still.
    const past = to !== undefined && all.length > 0 && day(all[all.length - 1]!) > to;
    return {
      place,
      near: `${latitude},${longitude}`,
      category: categorySlug,
      events: all.filter((e) => (!from || day(e) >= from) && (!to || day(e) <= to)),
      nextCursor: r.has_more && r.next_cursor && !past ? r.next_cursor : null,
    };
  },
});
