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
    npm test                # ingredients, links and voice commands
    npm run test:backend    # security rules, against local Supabase only

## Expo, and which build to use

[Expo](https://docs.expo.dev) is the toolkit the app is built with: screens, photo picking, read-aloud and
app settings (`app.json`). Its cloud service, EAS, builds and signs the app and sends it to TestFlight.
It does not hold our data. Accounts, posts and photos are in Supabase.

| Where | What runs | Database | Voice |
|---|---|---|---|
| Simulator | Expo Go, for testing only | Local, on your Mac | No |
| TestFlight | Our own standalone build | Live | Yes |

**Send a new build to TestFlight:** commit first, then run this in `app/`:

    npx testflight

Build numbers go up by themselves. In the TestFlight app, check the number, such as `0.1.0 (6)`, before testing.

- **Needs a new build:** any change to the app, including text and layout.
- **Doesn't need one:** content changed in Supabase, such as recipes, sections and Sauce of the Week.
- Use `npx expo install <package>` to add libraries, so versions match Expo. `react-native-worklets`,
  `react-native-reanimated` and `react-native-gesture-handler` are pinned: a newer worklets broke two builds.

**On hold (December 2026):**

- **Development build:** our own version of Expo Go that includes voice, so code changes show on an iPhone in
  seconds. Rebuild it only when native features change.
- **Over-the-air updates:** would send text, layout and logic fixes to phones without a new TestFlight build.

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
- It listens while it talks, but only for "stop", "next", "back", "repeat" and "stop listening". Words in the step
  it is reading don't count, so it doesn't answer itself.
- Speech is recognized on the phone when the phone supports it. Otherwise Apple's or Google's speech service is used.
  Nothing is sent to our servers.
- Read-aloud is meant to play even when the iPhone is on silent. The simulator has no silent mode, so test sound on a phone.
- Timers only ring while the app is open. Ringing in the background would need notifications.
- It only knows fixed commands. Open questions, such as substitutions, would need an AI service.
