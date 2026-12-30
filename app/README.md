# SpillSauce (app)

Expo app for iPhone and Android, with Supabase for accounts, posts and photos.

## Run it locally

Needs Docker running.

    npm install
    npm run db          # local Supabase: http://127.0.0.1:54321
    npx expo start      # then press i

`.env.local` holds the local address and key (not committed). `npm run db` prints both.
Sign-in emails never leave your Mac: read the codes at http://127.0.0.1:54324.
After changing files in `src/app`, use `npx expo start --clear` if a screen is "unmatched".

## Check it

    npm run typecheck
    npm test                # ingredient parsing and scaling
    npm run test:backend    # security rules, against local Supabase only

## Go live

Follow [SETUP.md](../SETUP.md). It tracks what is done and what is next.

## Moderation

Three different people reporting a post hides it. In the Supabase table editor, open `reports`,
then on the post set `hidden` to true or false, and mark the reports `resolved`.
Official badges (`dishes.is_official`) and roles (`profiles.role`) are also set there.

## Sections and Sauce of the Week

Both are managed in the Supabase table editor, so changes show up without a new app build.

**Sections:** add a row to `sections`. `slug` is a short lowercase ID such as `sauces`, `name` is what
people see, and lower `sort` numbers come first. To move a recipe, change `section` on its row in `dishes`.
Keep the `sauces` slug: the app uses it to ask "What did you spill it on?"

**Sauce of the Week:** post the sauce as a normal recipe, then add a row to `features`:

| Column | Value |
|---|---|
| `dish_id` | The `id` of the sauce in `dishes` |
| `prompt` | One line, such as "Spill it on anything and show us." |
| `starts_at`, `ends_at` | Leave blank for "now, for 7 days", or set dates to plan ahead |
| `label` | Leave as "Sauce of the Week", or change it for another weekly pick |

Upcoming picks stay hidden until they start. If two overlap, the one that started last shows. If none
is running, the app shows the normal feed.

## Sous chef (guided cooking)

`src/app/cook/[id].tsx` is the screen, `src/voice.ts` handles the microphone and talking, and `src/cook.ts`
decides what a phrase means. To teach it a new phrase, change `parseCommand` and add the phrase to `tests/cook.test.ts`.

- **Voice needs a TestFlight or development build.** Expo Go has no speech recognition, so only the buttons work there.
- Listening pauses while it talks, so it can't be interrupted by voice. Tap **Stop talking** instead.
- Speech is recognized on the phone when the phone supports it. Otherwise Apple's or Google's speech service is used.
  Nothing is sent to our servers.
- Timers only ring while the app is open. Ringing in the background would need notifications.
- It only knows fixed commands. Open questions, such as substitutions, would need an AI service.
