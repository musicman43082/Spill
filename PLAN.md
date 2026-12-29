# SpillSauce: Plan

*Columbus, spill the sauce.* A food and cooking social network, starting in Columbus, Ohio.

Drafted 2026-12-28. Items marked **(assumption)** have not been confirmed.
Renamed SpillSauce on 2026-12-29 (domain: spillsauce.com), pending trademark clearance.
Formerly "Spill the Sauce" and "Dish Dish".

## 1. Product

**Promise:** find something local you want to cook tonight, make it, and show it off.

**Core loop: "Spill it"** (the request button)
1. Someone requests a dish from a Columbus restaurant or cook. Others upvote.
2. A cook, chef or restaurant answers with a recipe and short video.
3. People make it and post their results ("I made this").
4. The original cook reacts and picks favorites. Popular dishes become events.

The loop must work with home cooks alone, because restaurants are being recruited cold.
Home cooks answer with "inspired by" versions, clearly labeled unofficial. Vote counts
then become the pitch to restaurants.

**Audience order:** home cooks, then social media cooks, then chefs and restaurants.

## 2. Constraints

| Constraint | Consequence |
|---|---|
| 10 hours/week, about 260 hours by June 30 | Small first version; recruiting shares those hours |
| $20k total, including marketing and legal | No paid staff beyond limited moderation help |
| Restaurants are cold | Launch cannot depend on one signing up |
| 10 to 20 home cooks available | They are the launch content engine |

## 3. First version

**In**
- iPhone and Android apps from one codebase
- Small website: public pages for shared dishes and events, landing page, admin tools
- Sign-in with email, Apple and Google; Facebook login if app review is painless
- Push notifications: request answered, someone made your dish, new challenge
- In-app account deletion
- Profiles: home cook, creator, chef, restaurant (last two verified by hand)
- Dishes: structured recipe, photos, optional video up to 90 seconds
- Requests with upvotes, linked to the dishes that answer them
- "I made this" posts, comments, saves, follows
- Feed: recent + popular + followed, using a simple ranking formula
- Events: listing, RSVP, capacity
- Share links with good previews for Facebook, Instagram and texts
- Report, block, moderation queue, admin takedown
- Sponsor name, logo, link and label on challenges and events (set up by hand)
- Membership through Stripe (switched on after public launch)

**Later**
- Full browsing and posting on the website
- Live streaming, direct messages, paid event tickets
- Restaurant plans and analytics
- Sponsored feed posts, affiliate links, self-serve ads
- Auto-posting to Facebook Pages and Instagram business accounts
- Personalized recommendations, a second city

**The Sauce** (local food news; working title) starts as a weekly email plus a tagged post type,
not a separate system.

## 4. Technology (assumption)

| Need | Choice |
|---|---|
| iPhone and Android apps | Expo (React Native) + TypeScript |
| Shared links, landing page, admin | Small Next.js site |
| Push notifications | Expo push service |
| Database, auth, images | Supabase (Postgres with row-level security) |
| Video | Cloudflare Stream, direct upload from the phone |
| Payments | Stripe on the web; in-app purchase rules to be checked before selling in the apps |
| Email | A transactional email provider |

Facebook is for login, sharing and reach. It does not store the app's data.

**Core tables**
- `profiles` (role, verified_at), `follows`, `blocks`, `push_tokens`
- `places` (restaurants; may exist before being claimed)
- `requests` (place_id, dish_name, status), `request_votes`
- `dishes` (author_id, request_id, is_official, status)
- `dish_ingredients`, `dish_steps`, `media`
- `makes` ("I made this": dish_id, author_id, note)
- `comments`, `saves`, `reactions`
- `challenges`, `events`, `event_rsvps`
- `reports`, `moderation_actions`
- `sponsors`, `sponsorships` (linked to a challenge, event or dish; label, dates)
- `subscriptions` (synced from payment webhooks)

## 5. Milestones

| When | Goal | Done when |
|---|---|---|
| January | Name check, legal basics, Google developer account (Apple account already in place), clickable design; interview 10 cooks | Name cleared; cooks commit to weekly posts |
| February | Accounts, profiles, dishes, photos (built and tested locally 2026-12-28; needs a live Supabase project) | You can publish a full recipe from a phone |
| March | Requests, votes, "I made this", video, reporting | Full loop works end to end |
| April | Private beta with 10 to 20 cooks via TestFlight and Google Play testing | 50+ dishes; most cooks post weekly |
| May | Fixes, events, share previews, restaurant outreach, store submission | First event held; 10 restaurants pitched; both apps submitted |
| June | Public Columbus launch | Launch event; membership ready to turn on |

**If time runs short, cut in this order:** membership (charge later), event RSVPs
(link out), Facebook login, video upload (embed links). Do not cut reporting and
moderation, or "I made this".

## 6. Budget

| Item | Amount |
|---|---:|
| Legal: company, trademark, terms, privacy | $3,000 |
| Hosting, video, email, app store accounts, tools | $1,500 |
| Content: ingredients, filming, cook perks | $5,000 |
| Marketing and launch event | $4,000 |
| Part-time moderation help | $2,500 |
| Reserve | $4,000 |
| **Total** | **$20,000** |

These are planning allocations, not quotes.

## 7. Revenue

- **Free:** browse, post, request, vote, RSVP to open events
- **Member, about $6/month (assumption):** chef classes, early event access,
  member-only recipes, meal planning and shopping lists
- **Restaurant plan, later:** claimed page, request insights, event promotion

100 members at $6 is $600/month before fees: enough to help with running costs, not
staff. Turn membership on only once people return weekly without prompting.

### Sponsors and advertising

Sell sponsorships directly to food and cooking suppliers. No ad networks at launch:
they pay little at small scale and add tracking and clutter.

**Who:** Columbus kitchen stores, specialty grocers, butchers, farms, markets, spice
and knife shops, cooking schools. National tool and food brands later, with data.

| Phase | Offer | Starting price (assumption) |
|---|---|---|
| Beta | Free ingredients, tools or prizes for a challenge | In-kind |
| Launch | Weekly challenge or launch event sponsor | $150 to $500 each |
| Launch | Sponsor slot in The Sauce weekly email | $50 to $100 per issue |
| Later | Labeled sponsored dishes in the feed | Set from real audience data |
| Later | "Tools used" and ingredient affiliate links | Commission |

**Rules**
- Every paid or gifted placement is clearly labeled, including posts by cooks who
  received free products.
- Sponsors cannot buy votes, ranking, official badges or favorable comments.
- Sponsored feed posts are capped at about 1 in 10.
- Members see no sponsored feed posts.
- Personal data is not sold to sponsors; they get totals only.

## 8. Columbus launch

1. **Founding cooks:** 10 to 20 people, one dish a week, with a visible founder badge.
2. **Seed requests:** each founding cook requests five Columbus restaurant dishes.
3. **Weekly challenge:** one dish, everyone cooks it, results posted together.
4. **Independents first:** owner-run restaurants can say yes on the spot. Bring them
   real request counts.
5. **Larger groups second:** approach Cameron Mitchell Restaurants with proof from
   independents and a simple process for the recipe requests they already receive.
6. **Launch event:** a tasting where cooks bring the most-requested dishes.

## 9. Measures

- **Main measure:** people who cook and post a result each week
- Founding cooks posting weekly: 70%+
- New users returning in week four: 20%+
- Requests answered within 14 days: 50%+

If founding cooks stop posting during beta, fix that before the public launch.

## 10. Risks

| Risk | Response |
|---|---|
| Name conflict: "Spillt" (recipe app), "Spill" (social app, trademark applied for in 2023), two "Spill the Sauce" food podcasts | USPTO search; attorney reviews all of these before branding spend |
| App store rejection or delay | Submit in May; reporting, blocking and account deletion built in |
| Empty feed | Founding cooks and 50+ dishes before launch |
| Restaurants ignore it | Loop works without them |
| Copied recipes, photos, video music | Clear rules, takedown process, attorney review |
| Implying restaurant endorsement | "Unofficial" labels; official badge only after verification |
| Sponsors erode trust | Labels, feed cap, no paid ranking |
| Allergy or food safety harm | Allergen fields, disclaimers, reporting |
| Moderation outgrows one person | Volunteers, rate limits, new-account review |

## 11. Next steps

1. Clear "SpillSauce": USPTO search, social handles, attorney review (ask about Spillt and Spill by name).
2. List the founding cooks and book the first five conversations.
3. Confirm the technology choices.
4. Design four phone screens: feed, dish, request, "I made this".
5. Set up the project and build accounts and profiles.
