# wedding.baijbone.com

A static site on Cloudflare Pages (project `baijbone-wedding`, deployed from GitHub), with data in Supabase (project `wedding`, ref `lnaujwbhfimlohimwxdm`).

- `/`: the homepage with the date and a countdown (reads `site_settings`)
- `/plan/`: decisions and guests, for planners who sign in with Google
- `/rsvp/<token>`: one link per household

There's no build step. The `site/` folder is uploaded exactly as it is.

---

## 1. Turn on Google sign-in (one time, about 10 minutes)

### In Google Cloud

1. Go to https://console.cloud.google.com and sign in as nathana.bone@gmail.com.
2. Use the project picker at the top: **New project**, name it `Wedding`, then **Create**. Select it.
3. Menu → **APIs & Services → OAuth consent screen** (it may be called **Google Auth Platform**). Click **Get started**.
   - App name: `Nate & Kori Wedding`. Support email: yours. Audience: **External**. Contact email: yours. Then **Create**.
   - Open **Audience**, then click **Publish app** and confirm. It only asks for name and email, so Google doesn't need to review it.
4. Open **Clients** (or **Credentials**) → **Create client** → type **Web application**, name `wedding site`.
   - **Authorized JavaScript origins**: `https://wedding.baijbone.com`
   - **Authorized redirect URIs**: `https://lnaujwbhfimlohimwxdm.supabase.co/auth/v1/callback`
   - **Create**. Copy the **Client ID** and **Client secret**.

### In Supabase

5. Go to https://supabase.com/dashboard and open the **wedding** project.
6. **Authentication → Sign In / Providers → Google**: turn it on, paste the Client ID and Client secret, then **Save**.
7. **Authentication → URL Configuration**:
   - **Site URL**: `https://wedding.baijbone.com`
   - **Redirect URLs** → **Add URL**: `https://wedding.baijbone.com/plan/`

## 2. Deploying

The Cloudflare Pages project **baijbone-wedding** is connected to this repo. Every push to `main` deploys to https://wedding.baijbone.com (and https://baijbone-wedding.pages.dev). Pushes to any other branch get their own preview address.

Pages settings: no framework, no build command, output directory `site`.

## 3. Everyday admin (Supabase → SQL Editor → New query → Run)

Add planners. Use the Gmail address they'll sign in with, in lowercase:

```sql
insert into planners (email, name) values
  ('someone@gmail.com', 'Kori');
```

Set the venue once it's booked. It shows up on the homepage automatically:

```sql
update site_settings set venue = 'The Venue Name' where id = 1;
```

Households and guests are added from the site itself: **/plan → Guests → + Add**. The **Link** button copies that household's RSVP link.

---

## How it's protected

- The Supabase key in `assets/ui.js` is the *publishable* key. It's meant to be public.
- Every table has row-level security. Signed-out visitors can read only `site_settings`, which holds the couple's names, the date and the venue.
- Planning tables can only be read or written by someone signed in with an email that's in `planners`.
- Guests never touch the tables directly. Two database functions, `rsvp_lookup` and `rsvp_submit`, find the household by its 32-character random token and only change that household's guests.
