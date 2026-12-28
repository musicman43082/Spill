# Spill the Sauce (app)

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

1. Create a project at supabase.com, then from the folder above this one:
   `npx supabase@3.8.0 login`, `npx supabase@3.8.0 link`, `npx supabase@3.8.0 db push`.
   Do not add `--include-seed`: seed.sql is made-up sample content.
2. Authentication > Email templates: paste `supabase/templates/code.html` into both
   "Magic link" and "Confirm sign up". Set the code length to 6 digits.
3. Authentication > SMTP: connect an email service, so codes reach people outside your team.
4. Give the cloud build the live address and publishable key (never the secret key):
   `npx eas-cli@latest env:create` for `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, in the production environment.

## Moderation

Three different people reporting a post hides it. In the Supabase table editor, open `reports`,
then on the post set `hidden` to true or false, and mark the reports `resolved`.
Official badges (`dishes.is_official`) and roles (`profiles.role`) are also set there.
