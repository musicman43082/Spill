# SpillSauce: Setup Plan

Everything needed to go from "runs on my Mac" to "testers have it on their iPhones".
Last updated 2026-12-29. How the system works: [ARCHITECTURE.md](ARCHITECTURE.md).
Running it locally: [app/README.md](app/README.md).

**Next action: step 2, connect an email service.** Live sign-in is blocked until then.

| Step | Status |
|---|---|
| 1. Live database | Done |
| 2. Email service | **In progress: domain bought; needs a Resend account** |
| 3. Sign-in email | Blocked by step 2 |
| 4. Test the live backend | Blocked by step 3 |
| 5. TestFlight | Blocked by step 4 |
| 6. Before inviting testers | Not started |

**Never commit or paste into chat:** the Supabase secret key, the database password, or the
Resend API key. Keep them in a password manager. The Supabase project URL and publishable key
are safe to share.

## 1. Live database (done)

- [x] Create the Supabase project `SpillTheSauce` (Oregon, `us-west-2`)
- [x] Sign in and link this folder to it
- [x] Apply the database setup: 8 tables, access rules, photo storage
- [x] Check that signed-out visitors can read posts but cannot write or see private tables
- [ ] Delete the unused project, `SpillTheSauce West`

To apply a later database change, run these from the top folder. Preview first:

    npx supabase@3.8.0 db push --dry-run --remote
    npx supabase@3.8.0 db push --remote

**Always include `--remote`.** Without it, this version changes the local database instead.
Never add `--include-seed`: the seed file is made-up sample content.

## 2. Email service

Supabase's free plan does not allow custom sign-in emails until you connect your own email
service, and its built-in email reaches only members of your Supabase team.

- [x] Buy a domain: `spillsauce.com`
- [ ] Create an account at https://resend.com and add `spillsauce.com`
- [ ] Copy the DNS records Resend shows to the company you bought the domain from
- [ ] Wait for Resend to mark the domain verified (minutes to hours)
- [ ] Create a Resend API key with sending access only
- [ ] In Supabase, open **Authentication > Emails > SMTP Settings**, turn on custom SMTP, and enter:

| Field | Value |
|---|---|
| Sender email | `hello@spillsauce.com` |
| Sender name | SpillSauce |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | The Resend API key |

- [ ] Check the hourly email limit in **Authentication > Rate Limits** and raise it before a large invite

## 3. Sign-in email

The app needs a 6-digit code. The live project currently uses 8 digits and different wording.
The right settings are in `supabase/live/supabase/config.jsonc`, separate from the local settings.

- [ ] Find the project ref: `npx supabase@3.8.0 projects list`
- [ ] Preview, then apply. Expect changes only to the code length and the two emails:

      npx supabase@3.8.0 config diff --workdir supabase/live --remote=<project-ref>
      npx supabase@3.8.0 config push --workdir supabase/live --remote=<project-ref>

In the preview, items marked `"declared":false` are left unchanged.

**Do not run `config push` without `--workdir supabase/live`.** That would send the local
settings, which turn off email confirmation, among other things.

## 4. Test the live backend

- [ ] Start the app against the live project. This leaves `app/.env.local` pointed at your Mac:

      cd app
      EXPO_PUBLIC_SUPABASE_URL=<project URL> \
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> \
      npx expo start --clear

- [ ] Sign in with an emailed code, using an address outside your Supabase team
- [ ] Post a recipe with a photo, request a dish, vote, and post an "I made this"
- [ ] Try report, block and delete, which have not been tested on screen yet
- [ ] Delete the test account and confirm its posts and photos are gone

Do not run `npm run test:backend` here. It is for the local database and refuses to run on live.

## 5. TestFlight

- [ ] Confirm the bundle ID `com.spillsauce.app`. It is permanent once the app is in App Store Connect
- [ ] Create an Expo account at https://expo.dev, then from `app/` run `npx eas-cli@latest login`
- [ ] Add both settings to the **production** environment by running this twice:

      npx eas-cli@latest env:create

  Names: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- [ ] Build and upload: `npx testflight`. It asks you to sign in with your Apple developer account
- [ ] Install it on your own iPhone and repeat the step 4 checks, choosing a real photo

## 6. Before inviting testers

- [ ] Publish a privacy policy and terms
- [ ] Clear the name: trademark search and attorney review. Ask about Spillt (recipe app) and Spill (social app)
- [ ] Decide who checks reports, and how often. There are no alerts yet
- [ ] Review "Fix or decide before public launch" in [ARCHITECTURE.md](ARCHITECTURE.md)
- [ ] Decide whether this GitHub repository should be private. It includes the budget and strategy
- [ ] Add testers in App Store Connect. People outside your Apple team need Apple's beta review first

Android testing through Google Play comes later and needs a Google developer account.
