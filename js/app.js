(() => {
  "use strict";

  const STORAGE_KEY = "famJam.cachedEvents.v1";
  const CONFIG = window.FAM_JAM_CONFIG;

  const elAgenda = document.getElementById("agenda");
  const elBanner = document.getElementById("status-banner");
  const elRefreshBtn = document.getElementById("refresh-btn");
  const elLastUpdated = document.getElementById("last-updated");

  let lastUpdatedAt = null;

  // ---------- setup / config checks ----------

  function showBanner(message, type = "error") {
    elBanner.innerHTML = message;
    elBanner.className = `status-banner ${type === "info" ? "info" : ""}`;
    elBanner.hidden = false;
  }

  function hideBanner() {
    elBanner.hidden = true;
  }

  function configIsMissing() {
    return !CONFIG || typeof CONFIG !== "object";
  }

  function configIsUnfilled() {
    if (!CONFIG) return true;
    const key = CONFIG.apiKey || "";
    const cals = CONFIG.calendars || [];
    if (!key || key === "YOUR_GOOGLE_API_KEY") return true;
    if (!cals.length) return true;
    return cals.some((c) => !c.id || c.id.includes("your_family_calendar_id"));
  }

  // ---------- date helpers ----------

  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function dateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDays(d, n) {
    const copy = new Date(d);
    copy.setDate(copy.getDate() + n);
    return copy;
  }

  const WEEKDAY_FMT = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const MONTHDAY_FMT = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  const TIME_FMT = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

  function dayHeaderLabel(d, todayKey) {
    const key = dateKey(d);
    const tomorrowKey = dateKey(addDays(startOfToday(), 1));
    let label;
    if (key === todayKey) label = "Today";
    else if (key === tomorrowKey) label = "Tomorrow";
    else label = MONTHDAY_FMT.format(d);
    return { label, weekday: WEEKDAY_FMT.format(d) };
  }

  function relativeTime(ts) {
    if (!ts) return "—";
    const diffMs = Date.now() - ts;
    const mins = Math.round(diffMs / 60000);
    if (mins < 1) return "Updated just now";
    if (mins === 1) return "Updated 1 minute ago";
    if (mins < 60) return `Updated ${mins} minutes ago`;
    const hrs = Math.round(mins / 60);
    if (hrs === 1) return "Updated 1 hour ago";
    if (hrs < 24) return `Updated ${hrs} hours ago`;
    return `Updated ${new Date(ts).toLocaleString()}`;
  }

  // ---------- Google Calendar fetching ----------

  async function fetchCalendarEvents(cal, timeMin, timeMax) {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events`
    );
    url.searchParams.set("key", CONFIG.apiKey);
    url.searchParams.set("timeMin", timeMin.toISOString());
    url.searchParams.set("timeMax", timeMax.toISOString());
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("orderBy", "startTime");
    url.searchParams.set("maxResults", "250");

    const res = await fetch(url.toString());
    if (!res.ok) {
      let detail = "";
      try {
        const body = await res.json();
        detail = body?.error?.message || "";
      } catch (_) {
        /* ignore */
      }
      const err = new Error(
        `Couldn't load "${cal.label}" calendar (${res.status}). ${detail}`.trim()
      );
      err.calendar = cal;
      throw err;
    }
    const data = await res.json();
    return (data.items || []).map((item) => ({ item, cal }));
  }

  function expandOccurrences(item, cal, windowStart, windowEnd) {
    const occurrences = [];
    const isAllDay = !!item.start?.date;

    if (isAllDay) {
      let d = new Date(item.start.date + "T00:00:00");
      const end = new Date(item.end.date + "T00:00:00"); // exclusive
      while (d < end) {
        if (d >= windowStart && d < windowEnd) {
          occurrences.push({
            cal,
            title: item.summary || "(untitled)",
            location: item.location || "",
            allDay: true,
            dayKey: dateKey(d),
            sortMinutes: -1,
            timeLabel: "All day",
          });
        }
        d = addDays(d, 1);
      }
    } else {
      const start = new Date(item.start.dateTime);
      const end = item.end?.dateTime ? new Date(item.end.dateTime) : null;
      if (start >= windowStart && start < windowEnd) {
        occurrences.push({
          cal,
          title: item.summary || "(untitled)",
          location: item.location || "",
          allDay: false,
          dayKey: dateKey(start),
          sortMinutes: start.getHours() * 60 + start.getMinutes(),
          timeLabel: end
            ? `${TIME_FMT.format(start)} – ${TIME_FMT.format(end)}`
            : TIME_FMT.format(start),
        });
      }
    }
    return occurrences;
  }

  // ---------- rendering ----------

  function render(occurrencesByDay, sortedKeys) {
    const todayKey = dateKey(startOfToday());

    if (!sortedKeys.length) {
      elAgenda.innerHTML = `<div class="empty-state">No events coming up. Enjoy the quiet. 🌿</div>`;
      return;
    }

    const html = sortedKeys
      .map((key) => {
        const dayDate = new Date(key + "T00:00:00");
        const { label, weekday } = dayHeaderLabel(dayDate, todayKey);
        const isToday = key === todayKey;
        const events = occurrencesByDay[key];

        const cards = events
          .map((occ) => {
            const sourceTag =
              occ.cal.label && occ.cal.label !== "Family"
                ? `<span class="event-source" style="background:${occ.cal.color || "#999"}">${escapeHtml(
                    occ.cal.label
                  )}</span>`
                : "";
            return `
              <div class="event-card">
                <div class="event-stripe" style="background:${occ.cal.color || "#999"}"></div>
                <div class="event-body">
                  <div class="event-time">${occ.timeLabel}</div>
                  <div class="event-title">${escapeHtml(occ.title)}</div>
                  <div class="event-meta">
                    ${occ.location ? `<span>${escapeHtml(occ.location)}</span>` : ""}
                    ${sourceTag}
                  </div>
                </div>
              </div>`;
          })
          .join("");

        return `
          <section class="day-group${isToday ? " is-today" : ""}">
            <div class="day-header"><span>${label}</span><span class="weekday">${weekday}</span></div>
            ${cards}
          </section>`;
      })
      .join("");

    elAgenda.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- caching ----------

  function saveCache(occurrencesByDay, sortedKeys) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ occurrencesByDay, sortedKeys, savedAt: Date.now() })
      );
    } catch (_) {
      /* storage full or unavailable — non-fatal */
    }
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  // ---------- main load ----------

  let isLoading = false;

  async function loadEvents() {
    if (isLoading) return;
    isLoading = true;
    elRefreshBtn.classList.add("spinning");

    const windowStart = addDays(startOfToday(), -1);
    const windowEnd = addDays(startOfToday(), CONFIG.daysAhead || 60);

    const results = await Promise.allSettled(
      CONFIG.calendars.map((cal) => fetchCalendarEvents(cal, windowStart, windowEnd))
    );

    const errors = [];
    const occurrencesByDay = {};

    for (const result of results) {
      if (result.status === "rejected") {
        errors.push(result.reason.message || "Unknown error");
        continue;
      }
      for (const { item, cal } of result.value) {
        for (const occ of expandOccurrences(item, cal, windowStart, windowEnd)) {
          (occurrencesByDay[occ.dayKey] ||= []).push(occ);
        }
      }
    }

    for (const key of Object.keys(occurrencesByDay)) {
      occurrencesByDay[key].sort((a, b) => a.sortMinutes - b.sortMinutes);
    }
    const sortedKeys = Object.keys(occurrencesByDay).sort();

    const allFailed = errors.length > 0 && errors.length === CONFIG.calendars.length;

    if (allFailed) {
      const cached = loadCache();
      if (cached) {
        render(cached.occurrencesByDay, cached.sortedKeys);
        lastUpdatedAt = cached.savedAt;
        showBanner(
          `Couldn't reach Google Calendar — showing the last saved view. (${errors[0]})`
        );
      } else {
        elAgenda.innerHTML = "";
        showBanner(`Couldn't load your calendar yet. ${errors[0]}`);
      }
    } else {
      render(occurrencesByDay, sortedKeys);
      saveCache(occurrencesByDay, sortedKeys);
      lastUpdatedAt = Date.now();
      if (errors.length) {
        showBanner(`Showing what loaded OK. One calendar had a problem: ${errors[0]}`);
      } else {
        hideBanner();
      }
    }

    elLastUpdated.textContent = relativeTime(lastUpdatedAt);
    elRefreshBtn.classList.remove("spinning");
    isLoading = false;
  }

  function init() {
    elAgenda.innerHTML = `<div class="loading-state"><div class="spinner"></div>Loading your family calendar…</div>`;

    const cached = loadCache();
    if (cached && cached.sortedKeys.length) {
      render(cached.occurrencesByDay, cached.sortedKeys);
      lastUpdatedAt = cached.savedAt;
      elLastUpdated.textContent = relativeTime(lastUpdatedAt);
    }

    loadEvents();

    elRefreshBtn.addEventListener("click", loadEvents);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (!lastUpdatedAt || Date.now() - lastUpdatedAt > 5 * 60 * 1000) {
        loadEvents();
      }
    });

    setInterval(() => {
      elLastUpdated.textContent = relativeTime(lastUpdatedAt);
    }, 30000);

    setupPullToRefresh();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  function setupPullToRefresh() {
    let startY = null;
    let triggered = false;
    const content = document.getElementById("content");

    content.addEventListener(
      "touchstart",
      (e) => {
        if (window.scrollY <= 0) {
          startY = e.touches[0].clientY;
          triggered = false;
        } else {
          startY = null;
        }
      },
      { passive: true }
    );

    content.addEventListener(
      "touchmove",
      (e) => {
        if (startY === null || triggered) return;
        const dy = e.touches[0].clientY - startY;
        if (dy > 80 && window.scrollY <= 0) {
          triggered = true;
          loadEvents();
        }
      },
      { passive: true }
    );

    content.addEventListener("touchend", () => {
      startY = null;
    });
  }

  // ---------- startup ----------

  if (configIsMissing() || configIsUnfilled()) {
    elAgenda.innerHTML = "";
    showBanner(
      `<strong>Almost there.</strong> Add your Google Calendar details in ` +
      `<code>js/config.js</code> (copy it from <code>js/config.example.js</code>) ` +
      `to start seeing events. See <code>README.md</code> for step-by-step setup.`,
      "info"
    );
    elLastUpdated.textContent = "Not set up yet";
  } else {
    init();
  }
})();
