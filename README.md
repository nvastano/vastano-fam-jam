# Vastano Fam Jam

A quick, no-fuss way to see the family calendar on your phone. It's a mobile
web app (not a native app) — you open it once, "Add to Home Screen," and from
then on it behaves like an app icon that always shows what's next.

No backend, no accounts to build, no app store review. It's a handful of
static files that read your Google Calendar directly from the browser.

## How it works

- `index.html` / `css/styles.css` / `js/app.js` render a simple agenda list:
  events grouped by day, "Today" highlighted, pull down (or tap the refresh
  icon) to reload.
- It talks straight to the [Google Calendar API](https://developers.google.com/calendar)
  using a restricted API key — read-only, no login required on the phone.
- `manifest.webmanifest` + `sw.js` make it installable ("Add to Home Screen")
  and keep the app shell cached so it still opens when offline (it'll show
  the last events it fetched).

## 1. Set up your Google Calendar

1. In [Google Calendar](https://calendar.google.com) settings, pick (or
   create) the calendar you want the family to see.
2. Under **Settings and sharing → Access permissions**, check **"Make
   available to public"** and set it to **"See all event details."**
   This is what lets the app read it without you signing in on your phone.
   > If that makes you uneasy, create a dedicated "Family" calendar with
   > only the events you're fine being technically public (nothing truly
   > private should go on it), rather than making your main calendar public.
3. Scroll down to **Integrate calendar** and copy the **Calendar ID**
   (looks like `something@group.calendar.google.com`, or your email if it's
   your main calendar).

Repeat for any other calendars you want merged in (e.g. each parent's own
calendar), noting each Calendar ID.

## 2. Create a restricted Google API key

1. Go to the [Google Cloud Console](https://console.cloud.google.com/),
   create a project (or reuse one).
2. **APIs & Services → Library** → enable the **Google Calendar API**.
3. **APIs & Services → Credentials → Create Credentials → API key.**
4. Click into the new key and lock it down:
   - **Application restrictions → Websites**: add the exact URL you'll host
     this app at (e.g. `https://yourname.github.io/vastano-fam-jam/*`).
     You can add `http://localhost:*` too while testing locally.
   - **API restrictions → Restrict key** → select only **Google Calendar
     API**.

This means the key is useless to anyone except your deployed app, and it can
only read calendars — nothing else.

## 3. Configure the app

```bash
cp js/config.example.js js/config.js
```

Edit `js/config.js`:

```js
window.FAM_JAM_CONFIG = {
  apiKey: "paste your restricted API key here",
  calendars: [
    { id: "your_family_calendar_id@group.calendar.google.com", label: "Family", color: "#e67e56" },
  ],
  daysAhead: 60,
};
```

Commit `js/config.js` — see the note at the top of `js/config.example.js`
for why that's fine here. Keep this repo **private** on GitHub as a second
layer of protection.

## 4. Try it locally

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser (or on your phone, if it's on
the same Wi-Fi: `http://<your-computer's-local-IP>:8080`).

## 5. Deploy it somewhere with a stable URL

The easiest option is **GitHub Pages**:

1. Push this repo to GitHub (keep it **private**).
2. Repo → **Settings → Pages** → Source: deploy from the `main` branch
   (or whichever branch you keep this on), root folder.
3. GitHub gives you a URL like `https://yourname.github.io/vastano-fam-jam/`.
4. Go back to your API key's **Website restrictions** (step 2) and make sure
   that exact URL is listed.

Any other static host (Netlify, Vercel, Cloudflare Pages) works the same
way — just point the website restriction at whatever URL it gives you.

## 6. Add it to your home screen

**iPhone (Safari):** open the URL → tap the Share icon → **Add to Home
Screen.**

**Android (Chrome):** open the URL → tap the ⋮ menu → **Add to Home
screen** (or you'll see an "Install app" prompt).

It'll open full-screen, with its own icon, and remembers the last events it
loaded even if you're offline.

## Adding more family members later

Add more entries to the `calendars` array in `js/config.js` — each shows up
in the agenda with its own color and a small label tag. Nothing else to
change.

## What's next

This is step one: just viewing the calendar. Natural next steps once this
feels good: a simple month-grid view, adding events from the app itself, and
push notifications for upcoming events.

## Bonus: Doopa's Coin Quest 🦊

A platformer starring Doopa the fox. Open `doopa/index.html` in any browser
(phones and tablets get on-screen buttons). Run, jump, climb and collect every
Doopa coin and cheese pizza across 13 levels. Shoot pucks in the hockey levels,
throw baseballs in the baseball ones, and beat Gerald three times: as a goalie,
a slugger and king of the castle.

Keyboard: ← → run · SPACE jump · ▲ ▼ climb · F shoot or throw · P pause · M sound.

Levels live in `doopa/js/levels.js`. After changing one, run
`node doopa/tests/check-levels.js` (needs Playwright; add level ids to check only
those). It proves each level can be finished and every prize reached.
