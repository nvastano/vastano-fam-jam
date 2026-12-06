// Copy this file to js/config.js and fill in your own values, then commit
// js/config.js — this is a static, client-only app, so the deployed site
// needs this file. That's safe ONLY because the API key you put here is
// restricted (see README.md: "Lock down the API key") to the Calendar API
// and to your app's exact URL. Keep this repo private as a second layer.
//
// See README.md for how to get an API key and find your calendar ID(s).

window.FAM_JAM_CONFIG = {
  apiKey: "YOUR_GOOGLE_API_KEY",

  // One entry per calendar you want to show. Most families just need one
  // shared calendar, but you can add more (e.g. each parent's calendar)
  // and they'll be merged into a single agenda, color-coded.
  calendars: [
    {
      id: "your_family_calendar_id@group.calendar.google.com",
      label: "Family",
      color: "#e67e56",
    },
    // {
    //   id: "someone@gmail.com",
    //   label: "Mom",
    //   color: "#25636e",
    // },
  ],

  // How many days ahead to load.
  daysAhead: 60,
};
