# SpillSauce: Architecture

How the pieces fit together, as built on 2026-12-29. For product goals and future features,
see [PLAN.md](PLAN.md). For running it locally, see [app/README.md](app/README.md). For going live,
see [SETUP.md](SETUP.md).

## 1. The short version

The system has two parts: a phone app and a Supabase project. There is no custom server between them.

The app talks directly to Supabase, so **the security rules live in the database**. The app's
own checks make it pleasant to use, but the database must stay safe even if someone skips the app
and calls the API themselves.

```mermaid
flowchart LR
  subgraph Phone["Phone app (Expo / React Native)"]
    Screens["Screens<br/>src/app/"]
    Auth["Sign-in state<br/>src/auth.tsx"]
    Data["Data layer + cache<br/>src/api.ts, TanStack Query"]
    Client["Supabase client<br/>src/supabase.ts"]
    Local[("AsyncStorage<br/>session, recipe drafts")]
    Screens --> Auth
    Screens --> Data
    Screens -- "sign-in, sign-out" --> Client
    Auth --> Client
    Data --> Client
    Client --> Local
    Screens -- "drafts" --> Local
  end

  subgraph Supabase
    AuthS["Auth<br/>email codes"]
    API["Data API"]
    Store["Storage<br/>photos bucket"]
    DB[("Postgres<br/>tables, access rules, triggers")]
    AuthS --> DB
    API --> DB
    Store --> DB
  end

  Client --> AuthS
  Client --> API
  Client --> Store
  AuthS --> Mail["Email<br/>Mailpit locally, SMTP service when live"]
```

### What exists today

| Piece | Status |
|---|---|
| App: accounts, recipes, requests, votes, "I made this", saves, reporting, blocking | Built, run locally in the iPhone simulator |
| Database, access rules, photo storage | Built, running locally in Docker |
| Live Supabase project | Database and access rules applied; sign-in waits on an email service |
| TestFlight / App Store / Google Play builds | Configured, not built |
| Video, push notifications, Apple/Google sign-in, comments, follows, events, sponsors, membership, website | Planned only |

The play button in the feed is a stand-in for video. It steps through the recipe text while the
picture moves.

## 2. Repository map

| Path | Purpose |
|---|---|
| `app/src/app/` | Screens. Each file is a route (Expo Router) |
| `app/src/api.ts` | Reads, writes, photo upload, post menu, account deletion |
| `app/src/auth.tsx` | Who is signed in, and the `gate` that asks people to sign in |
| `app/src/supabase.ts` | The one Supabase client, session storage and refresh |
| `app/src/logic.ts` | Pure functions: ingredient parsing, quantity scaling |
| `app/src/ui.tsx` | Colors, type styles, shared components |
| `app/src/art.ts` | Illustrations for sample dishes |
| `app/tests/` | Logic tests and backend security tests |
| `app/app.json`, `app/eas.json` | App identity and permissions; cloud build settings |
| `supabase/migrations/` | Database structure and rules. **The source of truth for the backend** |
| `supabase/seed.sql` | Made-up sample content, local only |
| `supabase/config.jsonc`, `supabase/templates/` | Local Supabase settings; sign-in email |
| `supabase/live/` | The few settings meant for the live project |
| `prototype/index.html` | Early clickable mockup. Not connected to the app or backend |

## 3. The app

### Screens

| Route | File | What it does |
|---|---|---|
| `/` | `(tabs)/index.tsx` | Tonight: full-screen feed, newest 50 dishes |
| `/spill` | `(tabs)/spill.tsx` | Request a dish, vote, open or write an answer |
| `/made` | `(tabs)/made.tsx` | Post an "I made this" result |
| `/you` | `(tabs)/you.tsx` | Saved dishes, your posts, blocked people, account |
| `/dish/[id]` | `dish/[id].tsx` | Recipe with scalable servings, plus everyone's results |
| `/new-dish` | `new-dish.tsx` | Share a recipe, optionally answering a request |
| `/sign-in` | `sign-in.tsx` | Email, then code, then display name |

`_layout.tsx` wraps every screen. It loads fonts, restores the saved session, and provides the
query cache and sign-in state. If the Supabase address or key is missing, it shows "Not connected
yet" instead.

### Where state lives

| State | Kept in |
|---|---|
| Posts, votes, saves, profile | Supabase. TanStack Query holds a temporary copy in memory |
| Sign-in session | AsyncStorage on the phone, refreshed while the app is open |
| Half-written recipes (text, not the photo) | AsyncStorage, one draft per request plus one general draft |
| Form fields, current step, servings | The screen itself |

### Data layer conventions

- **Reads** are hooks such as `useDishes()`. Cache keys include the user's ID, because blocking
  changes what each person can see. Data counts as fresh for 30 seconds.
- **Writes** go through `useAction()`. After any successful write it refreshes *all* cached data.
  This is simple and always correct, but should become more targeted as traffic grows.
- **Signed-out people can browse.** Actions are wrapped in `gate()`, which opens the sign-in
  screen unless the person has both an account and a display name.

## 4. The database

```mermaid
erDiagram
  profiles ||--o{ requests : asks
  profiles ||--o{ dishes : shares
  profiles ||--o{ makes : cooks
  requests |o--o{ dishes : "answered by"
  dishes ||--o{ makes : "made as"
  requests ||--o{ request_votes : has
  profiles ||--o{ request_votes : casts
  dishes ||--o{ saves : has
  profiles ||--o{ saves : keeps
  profiles ||--o{ blocks : "blocks / is blocked"
  profiles |o--o{ reports : sends
  sections |o--o{ dishes : groups
  dishes ||--o{ features : "featured in"
```

| Table | Holds |
|---|---|
| `profiles` | Display name and role. One per sign-in, created automatically |
| `requests` | A wanted dish, who makes it, and its vote count |
| `dishes` | A recipe. Ingredients and steps are JSON lists. `request_id` links it to a request it answers; `source_name` and `source_url` credit the original |
| `makes` | An "I made this" result: outcome, note, optional photo |
| `request_votes`, `saves`, `blocks` | One row per person per item, so nothing counts twice |
| `sections` | The recipe sections, such as Sauces. Staff only |
| `features` | Weekly picks such as Sauce of the Week, with start and end dates. Staff only |
| `reports` | A complaint about a dish, make or request. Points to it by type and ID, not a foreign key |

### Three layers of protection

1. **Column permissions** limit what the app may send at all. It cannot set `author_id`,
   `vote_count`, `is_official`, `role` or `hidden`; the database fills those in.
2. **Row-level security** limits which rows a person can touch. Everyone can read visible posts;
   people can add and delete only their own. Votes, saves and blocks are private to their owner.
   The app cannot read reports.
3. **Constraints** reject bad data, such as an empty name or a recipe with 500 steps.

### Automatic behavior (triggers)

| When | The database |
|---|---|
| Someone signs up | Creates their profile |
| A request is added | Casts the author's own vote |
| A vote is added or removed | Updates `vote_count` |
| A third different person reports a post | Hides it from everyone except its author |
| Someone posts | Refuses if they already have 20 posts of that kind from the last hour |

Helper functions are in the `private` schema, which the API does not expose. The one function the
app calls by name is `delete_my_account()`.

### Photos

Files go in the `photos` bucket as `<user id>/<timestamp>.jpg`, and the post stores that path.
Storage accepts only JPEGs up to 5 MB, and only in the uploader's own folder. The bucket is public:
**anyone with a photo's link can open it**, even if the post is hidden or its author is blocked.

## 5. How the main flows work

### Signing in

```mermaid
sequenceDiagram
  actor P as Person
  participant A as App
  participant S as Supabase Auth
  participant D as Postgres
  P->>A: Enters email
  A->>S: signInWithOtp
  S->>D: New person? Create user (trigger adds profile)
  S-->>P: Emails a 6-digit code
  P->>A: Types the code
  A->>S: verifyOtp
  S-->>A: Session, saved on the phone
  A->>D: Read display name
  opt No name yet
    P->>A: Picks a name
    A->>D: Save it
  end
```

### The core loop: "Spill it"

```mermaid
flowchart LR
  R["Request a dish<br/>requests"] --> V["Others vote<br/>request_votes"]
  V --> C["A cook answers<br/>dishes.request_id"]
  C --> F["Appears in<br/>the feed"]
  F --> M["People make it<br/>makes"]
  M --> F
```

A request shows as "Spilled!" once a visible dish points to it. There is no status to maintain.
A dish with a source is labeled "Unofficial, inspired by…" until staff set `is_official`.

### Posting with a photo

1. The app shrinks the photo to at most 1,400 pixels wide and re-saves it as a new JPEG. This is
   meant to drop location data from the original.
2. It uploads the file to the person's folder.
3. It inserts the post with the photo's path.
4. If the insert fails, it tries to delete the uploaded file.

### Reporting and moderation

Three different reporters hide a post automatically. Staff review it in the Supabase dashboard:
set `hidden`, then mark the reports `resolved`. There is no admin screen or alert yet, so someone
has to check. Blocking is immediate and hides both people's posts from each other.

### Deleting an account

The app deletes the person's photos, then calls `delete_my_account()`. Removing the sign-in
cascades to their profile, posts, votes, saves and blocks. Reports they sent are kept without
their identity. Other people's results on their deleted dishes are removed too.

## 6. Environments

| | Local | Live (in progress) |
|---|---|---|
| Backend | Supabase in Docker, `npm run db` | Hosted Supabase project |
| App | Expo development server + simulator | EAS cloud build, then TestFlight and the stores |
| Sign-in emails | Caught by Mailpit, `http://127.0.0.1:54324` | SMTP email service |
| Settings | `app/.env.local`, not committed | EAS environment variables |
| Content | `seed.sql` samples | Real posts only. Never load the seed file |

The app needs two settings: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
Both are built into the app and visible to anyone who inspects it. That is expected, because the
database rules do the protecting. **The Supabase secret key bypasses those rules and must never go
in the app or this repository.**

### Changing the database

Add a new file to `supabase/migrations/`; do not edit one that has been applied to the live
project. Test it locally, then apply it with `supabase db push --remote`. People keep old app versions for
a while, so changes must continue to work with the previous release.

## 7. Tests

| Command (from `app/`) | Checks |
|---|---|
| `npm run typecheck` | Types across the app |
| `npm test` | Ingredient parsing and scaling |
| `npm run test:backend` | Access rules, votes, blocking, reporting, photo rules, rate limit, account deletion. Uses real requests and refuses to run against anything but local Supabase |

There are no automated screen tests, and nothing runs automatically on GitHub yet.

## 8. Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| App talks directly to Supabase | No server to build or run with one developer | Rules must be right in SQL, so they have their own tests |
| One Expo codebase | iPhone and Android from the same code | Native features depend on Expo support |
| Emailed codes, no passwords | Nothing to forget or leak | Sign-in depends on email delivery |
| Ingredients and steps stored as JSON | A recipe is always read and written whole | Harder to search by ingredient later |
| Stored vote count | Fast sorting of "Most wanted" | A trigger must keep it correct |

## 9. Known limits

**Fix or decide before public launch**
- Photo links keep working after a post is hidden (see Photos).
- When a dish is deleted, other people's results go with it, but their photo files stay in storage.
- The display name requirement is checked only in the app, not in the database.
- Recipe drafts stay on the phone after sign-out, so the next person to use that phone could see them.
- Deleting posts frees up the hourly posting limit, because it counts only posts that still exist.
- Moderation has no alerts.

**Fine for now, revisit with growth**
- Lists stop at a fixed size (50 dishes, 100 requests) with no "load more".
- The feed is newest first, with no ranking.
- Posts cannot be edited, only deleted.
- Screens refresh on reload or after an action, not live.
- Restaurants are plain text, so "Nonna Vex" and "Nona Vex" are different places.

## 10. Where planned features would attach

These are intentions from [PLAN.md](PLAN.md), not finished designs.

| Feature | Likely approach |
|---|---|
| Video | Cloudflare Stream, uploaded from the phone; `dishes` stores the video ID. Needs a small server function to authorize uploads |
| Push notifications | A `push_tokens` table and a server function that calls Expo's push service |
| Apple and Google sign-in | Additional Supabase Auth providers; profiles stay the same |
| Restaurants | A `places` table replacing the free-text place on requests |
| Events and sponsors | New tables, managed by staff |
| Membership | Stripe on the web, with a server function recording payment status. App store purchase rules need checking first |
| Website, share links, admin | A small Next.js site using the same Supabase project |

Video, push and payments all need secret keys, so they are the point where the project gains its
first server-side code. Supabase Edge Functions are the natural place for it.
