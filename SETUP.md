# SpillSauce: Setup Plan

Everything needed to go from "runs on my Mac" to "testers have it on their iPhones".
Last updated 2026-12-29. How the system works: [ARCHITECTURE.md](ARCHITECTURE.md).
Running it locally: [app/README.md](app/README.md).

**Next action: step 4, post from the iPhone with a real photo, then check it saved on the live backend.**

| Step | Status |
|---|---|
| 1. Live database | Done |
| 2. Email service | Done |
| 3. Sign-in email | Done |
| 4. Test the live backend | **In progress: sign-in works; posting and photos not tested** |
| 5. TestFlight | **Working: builds install on the owner's iPhone. Live posting checks still to do** |
| 6. Before inviting testers | Not started |

**Never commit or paste into chat:** the Supabase secret key, the database password, or the
Resend API key. Keep them in a password manager. The Supabase project URL and publishable key
are safe to share.

## 1. Live database (done)

- [x] Create the Supabase project `SpillSauce` (Oregon, `us-west-2`)
- [x] Sign in and link this folder to it
- [x] Apply the database setup: 8 tables, access rules, photo storage
- [x] Check that signed-out visitors can read posts but cannot write or see private tables
- [ ] Delete the unused earlier project, `SpillTheSauce`

To apply a later database change, run these from the top folder. Preview first:

    npx supabase@3.8.0 db push --dry-run --remote
    npx supabase@3.8.0 db push --remote

**Always include `--remote`.** Without it, this version changes the local database instead.
Never add `--include-seed`: the seed file is made-up sample content.

## 2. Email service (done)

How it works and how to fix problems: [MAILGUIDE.md](MAILGUIDE.md).

Supabase's free plan does not allow custom sign-in emails until you connect your own email
service, and its built-in email reaches only members of your Supabase team.

- [x] Buy a domain: `spillsauce.com`
- [x] Create an account at https://resend.com and add `mail.spillsauce.com`
- [x] Copy the DNS records Resend shows to the company you bought the domain from
- [x] Wait for Resend to mark the domain verified (minutes to hours)
- [x] Create a Resend API key with sending access only, limited to `mail.spillsauce.com`
- [x] In Supabase, open **Authentication > Emails > SMTP Settings**, turn on custom SMTP, and enter:

| Field | Value |
|---|---|
| Sender email | `hello@mail.spillsauce.com` |
| Sender name | SpillSauce |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | The Resend API key |

- [ ] Check the hourly email limit (currently 30) in **Authentication > Rate Limits** and raise it before a large invite

## 3. Sign-in email (done)

The app needs a 6-digit code. New Supabase projects use 8 digits and different wording.
The right settings are in `supabase/live/supabase/config.jsonc`, separate from the local settings.

- [x] Find the project ref: `npx supabase@3.8.0 projects list`
- [x] Preview, then apply. Expect changes only to the code length and the two emails:

      npx supabase@3.8.0 config diff --workdir supabase/live --remote=<project-ref>
      npx supabase@3.8.0 config push --workdir supabase/live --remote=<project-ref>

In the preview, items marked `"declared":false` are left unchanged.

**Do not run `config push` without `--workdir supabase/live`.** That would send the local
settings, which turn off email confirmation, among other things.

## 4. Test the live backend

- [x] Start the app against the live project. This leaves `app/.env.local` pointed at your Mac:

      cd app
      EXPO_PUBLIC_SUPABASE_URL=<project URL> \
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> \
      npx expo start --clear --no-dev --minify --port 8082

  `--no-dev` turns off the developer inspector, which can open while you type in the simulator

- [x] Sign in with an emailed code
- [ ] Sign in with a second address that is not on your Supabase team
- [ ] Post a recipe with a photo, request a dish, vote, and post an "I made this"
- [ ] Try report, block and delete, which have not been tested on screen yet
- [ ] Delete the test account and confirm its posts and photos are gone

Do not run `npm run test:backend` here. It is for the local database and refuses to run on live.

## 5. TestFlight

- [x] Confirm the bundle ID `com.spillsauce.app`. It is permanent once the app is in App Store Connect
- [x] Create an Expo account at https://expo.dev, then from `app/` run `npx eas-cli@latest login`
- [x] Add both settings to the **production** environment by running this twice:

      npx eas-cli@latest env:create

  Names: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- [x] Build and upload: `npx testflight`. Run it again for each new version (see [app/README.md](app/README.md))
- [x] Install it on your own iPhone
- [ ] Repeat the step 4 checks on the iPhone, choosing a real photo
- [ ] Test the hands-free sous chef on the iPhone. Voice can't be tested in the simulator

## 6. Before inviting testers

- [ ] Cook, correct and photograph the 10 starter recipes, or delete them. Their allergen lists are drafts
- [ ] Publish a privacy policy and terms
- [ ] Clear the name: trademark search and attorney review. Ask about Spillt (recipe app) and Spill (social app)
- [ ] Decide who checks reports, and how often. There are no alerts yet
- [ ] Review "Fix or decide before public launch" in [ARCHITECTURE.md](ARCHITECTURE.md)
- [ ] Decide whether this GitHub repository should be private. It includes the budget and strategy
- [ ] Add testers in App Store Connect. People outside your Apple team need Apple's beta review first

Android testing through Google Play comes later and needs a Google developer account.
