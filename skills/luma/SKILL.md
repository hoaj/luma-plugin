---
name: luma
description: "Use when the user asks for public events on Luma (luma.com, lu.ma): events in one of Luma's cities or near a point, in a category (tech, AI, arts, food, crypto, wellness…) or by search words, between dates; one event with its price, ticket types, hosts, featured guests and registration questions; or a host calendar's events (upcoming or past) and profile. Read only."
---
<!-- version: 0.1.0 -->

# luma

- `bin/luma` (`bin/luma.exe` on Windows) in this skill's folder is a CLI for https://api.luma.com; below, `luma` means that path. Every command prints exactly one JSON document on stdout; progress goes to stderr.
- Write commands (marked in the table) print a dry run without `--confirm`. Show the user the dry run and get an explicit yes before rerunning with `--confirm`.
- A Task that spans several logins or sites is never one command: chain commands from each CLI skill.
- Session, network and input failures are handled here. Only Drift, bugs (a bot block that keeps happening is one), and missing Tasks go to the `luma-feedback` skill.

## Commands

<!-- commands:start -->
| Command | Flags | Does |
|---|---|---|
| `luma calendar events` | `--id <id>` the calendar: its luma.com link (https://luma.com/design), its slug (design) or its id (cal-…), as event show gives it (calendar.id)<br>`[--past]` its past events, latest first, instead of the upcoming ones<br>`[--cursor <cursor>]` the next page: nextCursor from the call before, with the same other flags | A Luma host calendar's events (a community, a venue, a company), upcoming soonest first or past latest first, 50 a page |
| `luma calendar show` | `--id <id>` the calendar: its luma.com link (https://luma.com/design), its slug (design) or its id (cal-…), as event show gives it (calendar.id) | A Luma host calendar's profile: name, description, website and social handles, verified, followers, time zone and tags |
| `luma event search` | `[--city <city>]` one of Luma's cities, as its slug or name: berlin, nyc, sf, london, "New York", copenhagen<br>`[--near <near>]` a point as latitude,longitude, for a place Luma has no city page for, e.g. 56.157,10.211<br>`[--category <category>]` one of Luma's categories, as its slug or name: tech, ai, arts, food, climate, crypto, fitness, wellness, family, books, games, running<br>`[--keyword <keyword>]` search words, e.g. startup or yoga<br>`[--from <from>]` first day, YYYY-MM-DD, in the event's own time<br>`[--to <to>]` last day, YYYY-MM-DD, in the event's own time<br>`[--cursor <cursor>]` the next page: nextCursor from the call before, with the same other flags | Upcoming public events in one of Luma's cities or near a point, soonest first, 50 a page, optionally in one category, by search words or between dates |
| `luma event show` | `--id <id>` the event: its luma.com link (https://luma.com/abc123), its slug (abc123) or its id (evt-…), as event search lists it | One public Luma event with its text, categories, ticket types and prices, registration questions, hosts, featured guests and refund policy |
<!-- commands:end -->

Built-ins: `help` (commands, flags, exit codes as JSON; `<command> --help` prints one command's flags), `check [--op <name>] [--writes]`, `doctor`, `version`, and `login` when the site needs one. Global flags: `--account <id>`, `--confirm`.

Run the command the user's question needs. There is no setup step; recover only on failure.

## When it fails

A failure is `{"error": {"kind", "message", "next", ...}}` with a fixed exit code. Do what `next` says:

| Exit / case | kind | Do |
|---|---|---|
| `bin/luma` missing | | Run `bash <this skill's folder>/install.sh` once (Git Bash on Windows), then retry |
| 1 | bug | Tell the user and offer to file it with `luma-feedback`, passing the envelope. File only on a yes |
| 2 | input | Fix the flags (see `luma help`) |
| 2, error lists accounts | input | Ask the user which account, then pass `--account <id>` on this and later calls |
| 3 | drift | Stop. Offer to file it with `luma-feedback`, passing the envelope. File only on a yes |
| 4 | session | Run `luma login`; the user signs in in the Chrome window; rerun the command (only skills with `login` exit 4) |
| 5 | network | Tell the user the site isn't responding, and stop |
| 5, error has `blocked` | network | Tell the user the site refused the request as automated traffic, and stop; do not retry to find out. Ask the user whether it happens every time; if so, offer a bug report with `luma-feedback` (the site blocks the CLI). File only on a yes |
| 5, `blocked` is `sign-in-wall` | network | Tell the user the site showed its sign-in page instead, as it does to busy signed-out visitors, and stop; do not retry now or work around it. Try again in a few hours; offer a bug report only if it still happens after a day |
| The CLI can't do what the user asked | | Offer a feature request with `luma-feedback` |
| The user asks whether it works, or a failure looks odd | | Run `luma check` and report what it prints |

On Drift the site has changed away from what the CLI understands. Stop the task there. Answer only from what the CLI returns: never work around Drift with `curl`, raw API calls or the browser, because that answer would rest on a response nobody has checked.

## When NOT to use

- Anything behind a Luma sign-in: the user's own registrations, tickets, the guest list of an event they host, private or unlisted events.
- A person's own profile page (luma.com/user/…): hosts and featured guests come only with an event.
- Anything the Commands table does not list: offer a feature request instead of improvising, except what the lines at the end of this list name, which the user always does on the site.
- Bulk scraping or automated polling of the site.
- Search words give at most 50 events, with no further page; for more, search without them.
<!-- never:start -->
- Registering, buying a ticket, subscribing to a calendar or sending anything to a host is the user's own, on luma.com. The CLI never sends `POST /*`; the user does it on the site.
- Registering, buying a ticket, subscribing to a calendar or sending anything to a host is the user's own, on luma.com. The CLI never sends `PUT /*`; the user does it on the site.
- Registering, buying a ticket, subscribing to a calendar or sending anything to a host is the user's own, on luma.com. The CLI never sends `PATCH /*`; the user does it on the site.
- Registering, buying a ticket, subscribing to a calendar or sending anything to a host is the user's own, on luma.com. The CLI never sends `DELETE /*`; the user does it on the site.
<!-- never:end -->
