# AccessAble Way

A responsive, browser-based prototype for finding Omaha-area places, sharing wheelchair-access notes, and planning an outing around personal interests.

## Run locally

The app loads `omaha_businesses_glide.csv` in the browser, so serve this folder over HTTP instead of opening `index.html` directly. From this folder, run:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`. Python 3 is required. If the CSV cannot be loaded, the app displays a small starter list and explains the limitation.

## Prototype behavior

- Search and filter the local Omaha-area directory, view wheelchair-access details when present, request missing locations, and submit checklist-based accessibility ratings.
- View directory locations and community roadblock reports on an interactive Leaflet map using OpenStreetMap tiles.
- Report a roadblock with a required street address. Reports from a business card also include that business’s map location; address-only reports appear in the community report list. Reports are shared through Supabase and expire after 72 hours.
- Choose larger text from the Text size control, which remembers the selection on the current device. Written accessibility notes appear with their checklist ratings on each business page.
- Select outing interests and get suggestions based on directory categories.

## Share ratings and reports between devices

Checklist-based accessibility ratings, roadblock reports, location requests, listing issue reports, and anonymous website-survey responses are stored in Supabase when configured. Each rating records Yes/No/Not sure responses; the site calculates a score out of 100, excluding unknown answers and ramp/elevator checks marked not needed. Weights are 25 each for a needed ramp and elevator, 20 for automatic doors, 10 each for disabled parking, accessible restroom stalls, and wide aisles, and 5 for rest areas; scores are normalized across the applicable answered items. A missing ramp or elevator that is needed triggers a “Not wheelchair accessible” warning. Ratings can include up to three public photos; place requests can include up to three public photos (JPG, PNG, or WebP, up to 5 MB per photo). The places directory remains in `omaha_businesses_glide.csv`; ratings are linked to each place by its `business_id`, reports store an address and optional latitude/longitude, and location requests and listing issue reports are saved for review. Business-card roadblock reports use the business’s coordinates when available; reports entered from the community map require an address and appear in the report list without a pin. Without Supabase configuration, ratings and reports continue to be saved only in the current browser; location requests, listing issue reports, survey submissions, and photo uploads require Supabase.

1. Create a Supabase project at [supabase.com](https://supabase.com/).
2. In the Supabase SQL Editor, run the current contents of `supabase-schema.sql` to create/update the ratings, reports, location-request, listing-issue, and website-feedback tables, the public photo bucket, and their row-level security policies. Run the updated file before submitting checklist ratings; it adds the checklist response columns, allows the legacy `rating` column to be empty, and deletes legacy star-only rating rows while preserving checklist submissions.
3. In `supabase-config.js`, set `url` to the project's Project URL and `anonKey` to its public anon/publishable key. Do not put a `service_role` or secret key in this file.
4. For local testing, run `python -m http.server 8000` and open `http://localhost:8000`. To let other people use the site, publish these files to a public web host; ratings and reports submitted after setup will then be visible to all visitors using the same Supabase project. The local Python server is not public website hosting.

The public policies allow anyone to read active reports and submit ratings, reports, location requests, listing issue reports, survey responses, and photos. The `community-photos` bucket is public, so anyone with a photo URL can view uploaded images. Location requests, listing issue reports, and website-survey responses are not publicly readable; review them in the Supabase dashboard. Reports become hidden after 72 hours; expired rows remain in the database until manually cleaned up. This prototype has no sign-in or spam protection, so people can submit multiple ratings, reports, survey responses, or requests and upload photos. Add authentication, rate limiting, and moderation before relying on contributions for production decisions. Ratings or reports previously saved in browsers are not automatically copied into Supabase. Interests and favorites remain browser-local.

The Supabase free plan may pause projects after a week of inactivity. Directory access details can be incomplete or out of date; confirm directly with a venue before visiting.

The map uses OpenStreetMap's public tile server for prototype traffic and includes its attribution. For a public launch, use a tile provider whose usage policy supports your expected traffic. Geolocation requires visitor permission and an HTTPS site (localhost is allowed for development).
