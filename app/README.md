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
