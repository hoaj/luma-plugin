// The shared mapping of a Luma entry, and the commands' own logic, from minimal answers (no request reaches Luma).
import { describe, expect, test } from "bun:test";
import type { CommandCtx } from "../src/runtime/command";
import { Failure } from "../src/runtime/envelope";
import { endFrom, eventOf, localTime, page as listPage, plainText, slugOf, type Entry } from "../src/lib/luma";
import eventSearch from "../src/commands/event-search";
import eventShow from "../src/commands/event-show";
import calendarEvents from "../src/commands/calendar-events";
import calendarShow from "../src/commands/calendar-show";

const entry = (over: Partial<Entry["event"]> = {}, rest: Partial<Entry> = {}): Entry => ({
  event: { api_id: "evt-1", url: "abc123", name: "E", start_at: "2027-01-03T17:00:00.000Z", end_at: "2027-01-03T19:00:00.000Z", timezone: "Europe/Berlin", ...over },
  ...rest,
});
const boot = {
  places: [{ place: { api_id: "discplace-1", slug: "nyc", name: "New York", coordinate: { latitude: 40.7, longitude: -73.9 } } }],
  categories: [{ category: { api_id: "cat-tech", slug: "tech", name: "Tech" } }],
};
type Sent = { op: string; vars: Record<string, unknown> };
const ctx = (answers: Record<string, unknown>, sent: Sent[] = []): CommandCtx => ({
  call: (async (op: { name: string }, vars: Record<string, unknown>) => {
    sent.push({ op: op.name, vars });
    const a = answers[op.name];
    if (a instanceof Error) throw a;
    return a;
  }) as CommandCtx["call"],
  session: { ids: {} },
  note: () => {},
});
const notFound = (op: string) => new Failure("drift", "404", { fingerprint: `luma:luma:${op}:http::404` } as never);
const failureOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return e as Failure;
  }
  throw new Error("did not fail");
};

describe("helpers", () => {
  test("localTime turns UTC into the event's own clock", () => {
    expect(localTime("2026-12-29T12:00:00.000Z", "Europe/Berlin")).toBe("2026-12-29T13:00:00");
    expect(localTime("2027-07-01T12:00:00.000Z", "America/New_York")).toBe("2027-07-01T08:00:00");
    expect(localTime("2027-07-01T12:00:00.000Z", null)).toBe("2027-07-01T12:00:00");
  });
  test("slugOf reads links, short links, ids and slugs", () => {
    expect(slugOf("https://luma.com/abc123?tk=x")).toBe("abc123");
    expect(slugOf("lu.ma/abc123/")).toBe("abc123");
    expect(slugOf("https://www.luma.com/design")).toBe("design");
    expect(slugOf("evt-XYZ")).toBe("evt-XYZ");
  });
  test("plainText reads a rich-text document", () => {
    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hi " }, { type: "text", text: "all" }] }, { type: "bullet_list", content: [{ type: "list_item", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] }] }] };
    expect(plainText(doc)).toBe("Hi all\n- one");
    expect(plainText({ type: "doc", content: [] })).toBeNull();
    expect(plainText({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "\u200bJoin us" }] }] })).toBe("Join us");
  });
});

describe("eventOf", () => {
  test("prices in whole units, a free event at 0, empty handles as null", () => {
    const paid = eventOf(entry({}, { ticket_info: { is_free: false, price: { cents: 2500, currency: "eur" }, max_price: { cents: 3500, currency: "eur" } } }));
    expect(paid).toMatchObject({ priceMin: 25, priceMax: 35, currency: "EUR", isFree: false, start: "2027-01-03T18:00:00", url: "https://luma.com/abc123" });
    expect(eventOf(entry({}, { ticket_info: { is_free: true, price: null } }))).toMatchObject({ priceMin: 0, priceMax: 0, currency: null });
    expect(eventOf(entry({}, { ticket_info: { is_free: true, price: null, max_price: { cents: 30000, currency: "dkk" } } }))).toMatchObject({ priceMin: 0, priceMax: 300, currency: "DKK", isFree: true });
    expect(eventOf(entry({ visibility: "members-only" }, {})).visibility).toBe("members-only");
    const h = eventOf(entry({}, { hosts: [{ username: "jo", name: "Jo", youtube_handle: "", website: null }] })).hosts[0]!;
    expect(h).toMatchObject({ username: "jo", profileUrl: "https://luma.com/user/jo", youtube: null });
  });
  test("an event a calendar links to on another site: no Luma id, its own link, end from its length, host as a name", () => {
    const raw = { api_id: "calev-9", platform: "external", event: { name: "Gala", url: "https://www.example.com/events/gala?utm_source=x", start_at: "2026-03-06T02:00:00.000Z", timezone: "America/Los_Angeles", host: "Example ", duration_interval: "P0Y0M0DT3H0M0S", coordinate: null, geo_address_info: { address: "Revealed to RSVPs" } } };
    expect(listPage.safeParse({ entries: [raw], has_more: false }).success).toBe(true);
    const e = eventOf(raw as Entry);
    expect(e).toMatchObject({ id: "calev-9", slug: null, external: true, url: "https://www.example.com/events/gala?utm_source=x", endUtc: "2026-03-06T05:00:00.000Z", end: "2026-03-05T21:00:00" });
    expect(e.hosts.map((h) => h.name)).toEqual(["Example"]);
    expect(endFrom("2026-03-06T02:00:00.000Z", "P0Y0M1DT0H30M0S")).toBe("2026-03-07T02:30:00.000Z");
    expect(endFrom("2026-03-06T02:00:00.000Z", null)).toBeNull();
  });
  test("an online event has no venue", () => {
    expect(eventOf(entry({ location_type: "online" })).venue).toBeNull();
  });
});

describe("event search", () => {
  test("a city by name and a category by slug become a point and an id", async () => {
    const sent: Sent[] = [];
    const r = (await eventSearch.run({ city: "new york", category: "TECH" }, ctx({ "GET /discover/bootstrap-page": boot, "GET /discover/get-paginated-events": { entries: [entry()], has_more: true, next_cursor: "c1" } }, sent))) as Record<string, unknown>;
    expect(sent[1]!.vars).toMatchObject({ latitude: "40.7", longitude: "-73.9", category: "cat-tech" });
    expect(r).toMatchObject({ near: "40.7,-73.9", category: "tech", nextCursor: "c1" });
    expect(eventSearch.output!.safeParse(r).success).toBe(true);
  });
  test("--near needs no bootstrap call", async () => {
    const sent: Sent[] = [];
    await eventSearch.run({ near: "56.15,10.21" }, ctx({ "GET /discover/get-paginated-events": { entries: [], has_more: false } }, sent));
    expect(sent.map((s) => s.op)).toEqual(["GET /discover/get-paginated-events"]);
  });
  test("--from and --to keep the days between, and a page past --to has no next page", async () => {
    const entries = ["2027-01-01T12:00:00.000Z", "2027-01-03T12:00:00.000Z", "2027-01-09T12:00:00.000Z"].map((s, i) => entry({ api_id: `evt-${i}`, start_at: s, end_at: null }));
    const r = (await eventSearch.run({ near: "1,2", from: "2027-01-02", to: "2027-01-05" }, ctx({ "GET /discover/get-paginated-events": { entries, has_more: true, next_cursor: "c" } }))) as { events: { id: string }[]; nextCursor: unknown };
    expect(r.events.map((e) => e.id)).toEqual(["evt-1"]);
    expect(r.nextCursor).toBeNull();
  });
  test("an unknown city, an unknown category, or neither --city nor --near is the user's input", async () => {
    expect((await failureOf(eventSearch.run({ city: "Atlantis" }, ctx({ "GET /discover/bootstrap-page": boot })))).kind).toBe("input");
    expect((await failureOf(eventSearch.run({ near: "1,2", category: "pets" }, ctx({ "GET /discover/bootstrap-page": boot })))).kind).toBe("input");
    expect((await failureOf(eventSearch.run({}, ctx({})))).kind).toBe("input");
  });
});

describe("event show", () => {
  test("ticket types without hidden ones, prices in units, an unknown event is input", async () => {
    const page = { ...entry(), ticket_types: [{ name: "A", cents: 1500, currency: "usd", type: "fiat-price" }, { name: "Secret", is_hidden: true }, { name: "Free", type: "free", spots_remaining: 0 }], registration_questions: [{ label: "Why?", question_type: "text", required: true }], categories: [{ name: "Tech" }] };
    const r = (await eventShow.run({ id: "https://luma.com/abc123" }, ctx({ "GET /event/get": page }))) as Record<string, any>;
    expect(r.ticketTypes.map((t: { name: string; price: number; available: boolean }) => [t.name, t.price, t.available])).toEqual([["A", 15, true], ["Free", 0, false]]);
    expect(r.registrationQuestions).toEqual([{ label: "Why?", type: "text", required: true }]);
    expect(eventShow.output!.safeParse(r).success).toBe(true);
    expect((await failureOf(eventShow.run({ id: "nope" }, ctx({ "GET /event/get": notFound("GET /event/get") })))).kind).toBe("input");
  });
});

describe("calendars", () => {
  const cal = { kind: "calendar", data: { calendar: { api_id: "cal-1", slug: "design", name: "Design Buddies", description_short: " Hi " }, follower_count: 9, tags: [{ name: "SF" }] } };
  test("a slug is looked up once; a cal- id goes straight to the list", async () => {
    const sent: Sent[] = [];
    const r = (await calendarEvents.run({ id: "luma.com/design", past: true }, ctx({ "GET /url": cal, "GET /calendar/get-items": { entries: [entry()], has_more: false } }, sent))) as Record<string, unknown>;
    expect(sent.map((s) => s.op)).toEqual(["GET /url", "GET /calendar/get-items"]);
    expect(sent[1]!.vars).toMatchObject({ calendar: "cal-1", period: "past" });
    expect(r).toMatchObject({ calendar: { id: "cal-1", slug: "design" }, nextCursor: null });
    const direct: Sent[] = [];
    await calendarEvents.run({ id: "cal-1", past: false }, ctx({ "GET /calendar/get-items": { entries: [] } }, direct));
    expect(direct.map((s) => s.op)).toEqual(["GET /calendar/get-items"]);
  });
  test("a city page is not a calendar", async () => {
    expect((await failureOf(calendarShow.run({ id: "berlin" }, ctx({ "GET /url": { kind: "discover-place", data: {} } })))).kind).toBe("input");
  });
  test("calendar show by slug and by id", async () => {
    const r = (await calendarShow.run({ id: "design" }, ctx({ "GET /url": cal }))) as Record<string, unknown>;
    expect(r).toMatchObject({ id: "cal-1", name: "Design Buddies", description: "Hi", followers: 9, tags: ["SF"], url: "https://luma.com/design" });
    expect(calendarShow.output!.safeParse(r).success).toBe(true);
    const byId = (await calendarShow.run({ id: "cal-1" }, ctx({ "GET /calendar/get": cal.data }))) as Record<string, unknown>;
    expect(byId).toMatchObject({ id: "cal-1", followers: 9 });
  });
});
