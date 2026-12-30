# SpillSauce: Mail Guide

How SpillSauce sends sign-in emails, what each DNS record does, and what to check when email
goes wrong. Last checked 2026-12-29. Setup progress is tracked in [SETUP.md](SETUP.md).

## Who does what

| Service | Job |
|---|---|
| **Supabase** (project `SpillSauce`) | Creates the 6-digit code and fills in the email |
| **Resend** | Signs and delivers the email |
| **Squarespace** | Hosts DNS for `spillsauce.com` |

Sender: SpillSauce `<hello@mail.spillsauce.com>`. This address only sends. Replies go nowhere,
because no inbox is set up.

App email uses the `mail.` subdomain to keep sign-in codes separate from any newsletter or everyday
email sent from other addresses later.

## Why DNS matters

DNS is a public directory for a domain. Anyone can write "SpillSauce" in the From line of an
email, so Gmail and others look up these records to check whether a message is really ours.

## The records

All six are in Squarespace under **Domains > spillsauce.com > DNS > Custom Records**.
Squarespace adds `.spillsauce.com` to the host itself.

| Type | Host | Value | What it does |
|---|---|---|---|
| TXT (DKIM) | `resend._domainkey.mail` | `p=MIGf…` (full value is in Resend) | **A signature check.** Resend signs each email with a private key. This is the matching public key, which proves the email is approved and unaltered |
| TXT (SPF) | `send.mail` | `v=spf1 include:amazonses.com ~all` | **Approved senders.** Amazon's email servers, which Resend uses, may send for this address |
| MX | `send.mail` (priority 10) | `feedback-smtp.us-east-1.amazonses.com` | **The return address.** Bounces go here, so Resend knows when an address is bad |
| CNAME | `rsend.mail` | `send.forge.rmta.net` | **A pointer to a server Resend specifies.** Resend lists it with the SPF records; its exact role is not confirmed |
| TXT (SPF) | `@` | `v=spf1 -all` | **"Nobody sends from here."** Covers plain `spillsauce.com` only |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s` | **The rule for failures.** Reject email claiming to be from the domain or its subdomains if it fails the checks |

These are public by design, so they are not secrets. The Resend API key is.

## What happens when someone signs in

1. The person enters their email in the app.
2. Supabase creates a 6-digit code and hands the email to Resend.
3. Resend signs it and sends it from `hello@mail.spillsauce.com`.
4. The person's mail service finds the public key in DNS and checks the signature.
5. The signature matches the From address, so the email passes the DMARC rule. A faked one fails
   and should be rejected.

Passing makes the inbox more likely, not certain. Mail from a new domain can land in spam at first.

## Connecting Resend to Supabase

1. In Resend, open **API Keys** and create a key named "Supabase sign-in" with **Sending access**,
   limited to `mail.spillsauce.com`.
2. In the Supabase project `SpillSauce`, open **Authentication > Emails > SMTP Settings**, turn on
   custom SMTP, and enter:

| Field | Value |
|---|---|
| Sender email | `hello@mail.spillsauce.com` |
| Sender name | SpillSauce |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | The Resend API key |

3. Apply the 6-digit code and email wording: [SETUP.md](SETUP.md), step 3.

**Never commit the API key or paste it into chat.** If it leaks, delete it in Resend, create a new
one, and update the password in Supabase.

## When email goes wrong

| Problem | Check |
|---|---|
| No email arrives | Spam folder, then **Emails** in Resend. If it is not listed there, Supabase did not send it: check **Logs > Auth** and the SMTP settings |
| Listed in Resend but bounced | The address is wrong or its mail service refused it. The Resend entry shows why |
| Email has a link instead of a code, or 8 digits | The sign-in email settings were not applied: SETUP.md, step 3 |
| "Rate limit" error | **Authentication > Rate Limits** in Supabase, and the sending limits of the Resend plan |
| Resend says the domain is not verified | A DNS record changed. Compare Squarespace with the table above |

To see what DNS currently says:

    dig +short TXT resend._domainkey.mail.spillsauce.com
    dig +short TXT send.mail.spillsauce.com
    dig +short MX send.mail.spillsauce.com
    dig +short CNAME rsend.mail.spillsauce.com
    dig +short TXT spillsauce.com
    dig +short TXT _dmarc.spillsauce.com

## Before changing anything

- **After any DNS edit, check that all six records are still there.** On 2026-12-29 the `@` and
  `_dmarc` records disappeared around the time the Resend records were added, and had to be put back.
- **Everyday email at `spillsauce.com`** (for example through Google Workspace) needs MX records
  and a new `@` SPF record. The current one blocks all sending from that address.
- **A newsletter** should use its own subdomain, such as `news.spillsauce.com`, added in Resend.
- **The DMARC rule is strict.** The From address must use exactly the domain verified in Resend.
  For example, `hello@spillsauce.com` would be rejected with the current setup.
