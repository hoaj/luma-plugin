// What Luma's lists and event pages share: one entry (an event with its host calendar, hosts, guests and ticket
// summary), and its mapping into the flat `Event` every command prints.
import { z } from "zod";
import { inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";

/** Entries Luma gives a page of a list (it accepts up to 50). */
export const PAGE_SIZE = 50;

const text = z.string().nullish();

const person = z.object({
  api_id: text,
  username: text,
  name: text,
  bio_short: text,
  avatar_url: text,
  is_verified: z.boolean().nullish(),
  website: text,
  instagram_handle: text,
  twitter_handle: text,
  linkedin_handle: text,
  youtube_handle: text,
  tiktok_handle: text,
});

export const calendar = z.object({
  api_id: z.string().min(1),
  slug: text,
  name: text,
  description_short: text,
  avatar_url: text,
  cover_image_url: text,
  is_personal: z.boolean().nullish(),
  is_verified: z.boolean().nullish(),
  timezone: text,
  website: text,
  instagram_handle: text,
  twitter_handle: text,
  linkedin_handle: text,
  youtube_handle: text,
  tiktok_handle: text,
});

const money = z.object({ cents: z.number().nullish(), currency: text });

export const entry = z.object({
  // a calendar's item (calev-…); a list of Luma's own events gives the event's id here too
  api_id: text,
  // "external": an event a host calendar links to on another site, with no Luma id, page or tickets
  platform: text,
  event: z.object({
    api_id: text,
    url: z.string().min(1),
    // an external event's host, as text, and its length (ISO 8601, P0Y0M0DT3H0M0S) where Luma has no end time
    host: text,
    duration_interval: text,
    name: z.string(),
    start_at: z.string().min(1),
    end_at: text,
    timezone: text,
    location_type: text,
    // public, or members-only: only the host calendar's members may register
    visibility: text,
    cover_url: text,
    geo_address_info: z
      .object({
        address: text,
        full_address: text,
        short_address: text,
        city: text,
        region: text,
        country: text,
        country_code: text,
        place_id: text,
      })
      .nullish(),
    coordinate: z.object({ latitude: z.number(), longitude: z.number() }).nullish(),
  }),
  calendar: calendar.nullish(),
  hosts: z.array(person).nullish(),
  featured_guests: z.array(person).nullish(),
  guest_count: z.number().nullish(),
  ticket_count: z.number().nullish(),
  ticket_info: z
    .object({
      is_free: z.boolean().nullish(),
      price: money.nullish(),
      max_price: money.nullish(),
      spots_remaining: z.number().nullish(),
      is_near_capacity: z.boolean().nullish(),
      require_approval: z.boolean().nullish(),
    })
    .nullish(),
  registration_availability: text,
  waitlist_active: z.boolean().nullish(),
});
export type Entry = z.infer<typeof entry>;

/** A page of a list: Luma's discover feed and a calendar's items answer alike. */
export const page = z.object({ entries: z.array(entry), has_more: z.boolean().nullish(), next_cursor: text });

const handle = (s: string | null | undefined) => (s && s.trim() !== "" ? s.trim() : null);

const socials = {
  website: z.string().nullable(),
  instagram: z.string().nullable(),
  twitter: z.string().nullable(),
  linkedin: z.string().nullable(),
  youtube: z.string().nullable(),
  tiktok: z.string().nullable(),
};
const socialsOf = (p: z.infer<typeof person> | z.infer<typeof calendar>) => ({
  website: handle(p.website),
  instagram: handle(p.instagram_handle),
  twitter: handle(p.twitter_handle),
  linkedin: handle(p.linkedin_handle),
  youtube: handle(p.youtube_handle),
  tiktok: handle(p.tiktok_handle),
});

export const personOut = z.object({
  id: z.string().nullable(),
  username: z.string().nullable(),
  name: z.string().nullable(),
  bio: z.string().nullable(),
  profileUrl: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  verified: z.boolean().nullable(),
  ...socials,
});
const personOf = (p: z.infer<typeof person>): z.infer<typeof personOut> => ({
  id: p.api_id ?? null,
  username: handle(p.username),
  name: handle(p.name),
  bio: handle(p.bio_short),
  profileUrl: handle(p.username) ? `https://luma.com/user/${p.username}` : null,
  avatarUrl: p.avatar_url ?? null,
  verified: p.is_verified ?? null,
  ...socialsOf(p),
});

export const calendarOut = z.object({
  id: z.string().min(1),
  slug: z.string().nullable(),
  name: z.string().nullable(),
  url: z.string().nullable(),
  personal: z.boolean().nullable(),
  verified: z.boolean().nullable(),
  ...socials,
});
export const calendarOf = (c: z.infer<typeof calendar>): z.infer<typeof calendarOut> => ({
  id: c.api_id,
  slug: handle(c.slug),
  name: handle(c.name),
  url: handle(c.slug) ? `https://luma.com/${c.slug}` : null,
  personal: c.is_personal ?? null,
  verified: c.is_verified ?? null,
  ...socialsOf(c),
});

/** `2026-12-29T12:00:00.000Z` in `Europe/Berlin` → `2026-12-29T13:00:00`; the UTC time without its zone when none is given. */
export function localTime(utc: string, zone: string | null | undefined): string {
  const d = new Date(utc);
  if (Number.isNaN(d.getTime())) return utc;
  if (!zone) return d.toISOString().slice(0, 19);
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
        .formatToParts(d)
        .map((p) => [p.type, p.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
  } catch {
    return d.toISOString().slice(0, 19);
  }
}

const units = (cents: number | null | undefined) => (typeof cents === "number" ? cents / 100 : null);

export const eventOut = z.object({
  id: z.string().min(1),
  slug: z.string().nullable(),
  external: z.boolean(),
  url: z.string().min(1),
  name: z.string(),
  start: z.string().min(1),
  end: z.string().nullable(),
  startUtc: z.string().min(1),
  endUtc: z.string().nullable(),
  timezone: z.string().nullable(),
  locationType: z.string().nullable(),
  visibility: z.string().nullable(),
  venue: z
    .object({
      name: z.string().nullable(),
      fullAddress: z.string().nullable(),
      shortAddress: z.string().nullable(),
      city: z.string().nullable(),
      region: z.string().nullable(),
      country: z.string().nullable(),
      countryCode: z.string().nullable(),
      latitude: z.number().nullable(),
      longitude: z.number().nullable(),
      googlePlaceId: z.string().nullable(),
    })
    .nullable(),
  calendar: calendarOut.nullable(),
  hosts: z.array(personOut),
  featuredGuests: z.array(personOut),
  isFree: z.boolean().nullable(),
  priceMin: z.number().nullable(),
  priceMax: z.number().nullable(),
  currency: z.string().nullable(),
  spotsRemaining: z.number().nullable(),
  nearCapacity: z.boolean().nullable(),
  requireApproval: z.boolean().nullable(),
  registration: z.string().nullable(),
  waitlist: z.boolean().nullable(),
  guestCount: z.number().nullable(),
  ticketCount: z.number().nullable(),
  coverUrl: z.string().nullable(),
});
export type Event = z.infer<typeof eventOut>;

/** The end of an event that gives a start and a length (P0Y0M0DT3H0M0S), as UTC ISO; null when it gives neither. */
export function endFrom(startUtc: string, duration: string | null | undefined): string | null {
  const m = duration?.match(/^P(?:\d+Y)?(?:\d+M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/);
  const start = new Date(startUtc).getTime();
  if (!m || Number.isNaN(start)) return null;
  const [d, h, min, sec] = m.slice(1).map((v) => Number(v ?? 0));
  const ms = (((d! * 24 + h!) * 60 + min!) * 60 + sec!) * 1000;
  return ms > 0 ? new Date(start + ms).toISOString() : null;
}

export function eventOf(x: Entry): Event {
  const e = x.event;
  const g = e.geo_address_info;
  const t = x.ticket_info;
  const min = units(t?.price?.cents);
  const external = x.platform === "external" || !e.api_id;
  const endUtc = e.end_at ?? endFrom(e.start_at, e.duration_interval);
  const hosts = (x.hosts ?? []).map(personOf);
  if (!hosts.length && handle(e.host)) hosts.push({ ...personOf({}), name: handle(e.host) });
  return {
    id: e.api_id ?? x.api_id ?? e.url,
    slug: external ? null : e.url,
    external,
    url: /^https?:\/\//.test(e.url) ? e.url : `https://luma.com/${e.url}`,
    name: e.name,
    start: localTime(e.start_at, e.timezone),
    end: endUtc ? localTime(endUtc, e.timezone) : null,
    startUtc: e.start_at,
    endUtc,
    timezone: e.timezone ?? null,
    locationType: e.location_type ?? null,
    visibility: e.visibility ?? null,
    venue:
      g || e.coordinate
        ? {
            name: handle(g?.address),
            fullAddress: handle(g?.full_address),
            shortAddress: handle(g?.short_address),
            city: handle(g?.city),
            region: handle(g?.region),
            country: handle(g?.country),
            countryCode: handle(g?.country_code),
            latitude: e.coordinate?.latitude ?? null,
            longitude: e.coordinate?.longitude ?? null,
            googlePlaceId: handle(g?.place_id),
          }
        : null,
    calendar: x.calendar ? calendarOf(x.calendar) : null,
    hosts,
    featuredGuests: (x.featured_guests ?? []).map(personOf),
    isFree: t?.is_free ?? null,
    priceMin: t?.is_free ? 0 : min,
    // a free event can sell dearer tickets beside its free one
    priceMax: units(t?.max_price?.cents) ?? (t?.is_free ? 0 : min),
    currency: (t?.price?.currency ?? t?.max_price?.currency)?.toUpperCase() ?? null,
    spotsRemaining: t?.spots_remaining ?? null,
    nearCapacity: t?.is_near_capacity ?? null,
    requireApproval: t?.require_approval ?? null,
    registration: x.registration_availability ?? null,
    waitlist: x.waitlist_active ?? null,
    guestCount: x.guest_count ?? null,
    ticketCount: x.ticket_count ?? null,
    coverUrl: e.cover_url ?? null,
  };
}

/** `https://luma.com/abc123?tk=x`, `lu.ma/abc123`, `luma.com/event/evt-…` or a bare slug or id → `abc123`. */
export function slugOf(input: string): string {
  const s = input.trim().replace(/^https?:\/\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  const parts = s.split("/");
  if (/^(www\.)?(lu\.ma|luma\.com)$/.test(parts[0] ?? "")) parts.shift();
  return parts[parts.length - 1] ?? s;
}

/** The plain text of a Luma rich-text document (ProseMirror JSON): paragraphs on their own lines. */
export function plainText(doc: unknown): string | null {
  const lines: string[] = [];
  const inline = (n: unknown): string => {
    if (!n || typeof n !== "object") return "";
    const o = n as { type?: string; text?: string; content?: unknown[] };
    if (typeof o.text === "string") return o.text;
    if (o.type === "hard_break") return "\n";
    return (o.content ?? []).map(inline).join("");
  };
  const block = (n: unknown): void => {
    if (!n || typeof n !== "object") return;
    const o = n as { type?: string; content?: unknown[] };
    if (o.type === "doc" || o.type === "bullet_list" || o.type === "ordered_list" || o.type === "blockquote") (o.content ?? []).forEach(block);
    else if (o.type === "list_item") lines.push("- " + (o.content ?? []).map(inline).join(" ").trim());
    else lines.push(inline(o));
  };
  block(doc);
  // Luma's editor leaves zero-width spaces and joiners at the start of lines
  const out = lines.join("\n").replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return out === "" ? null : out;
}

/** A host calendar's own page, as `/calendar/get` and `/url` (for a calendar's slug) give it. */
export const calendarPage = z.object({
  calendar,
  follower_count: z.number().nullish(),
  has_upcoming_events: z.boolean().nullish(),
  tags: z.array(z.object({ name: z.string() })).nullish(),
});

/** Runs a call whose 404 means the user's id or slug does not exist on Luma (exit 2), not that the site changed. */
export async function orNotFound<T>(p: Promise<T>, message: string): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure(message);
    throw e;
  }
}
