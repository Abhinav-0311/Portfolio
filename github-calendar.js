(function () {
  const container = document.getElementById("github-calendar");
  if (!container) return;

  const SNAPSHOT_URL = container.dataset.snapshot || "./assets/data/github-contributions.json";
  const LIVE_URL = "https://github-contributions-api.jogruber.de/v4/Abhinav-0311?y=last";
  const PROFILE_URL = "https://github.com/Abhinav-0311";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function normalizeLivePayload(payload) {
    if (!payload || !Array.isArray(payload.contributions) || payload.contributions.length === 0) {
      return null;
    }
    const weeks = [];
    let currentWeek = [];
    payload.contributions.forEach((entry) => {
      const [y, m, d] = entry.date.split("-").map(Number);
      const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      if (weekday === 0 && currentWeek.length > 0) {
        weeks.push({ days: currentWeek });
        currentWeek = [];
      }
      currentWeek.push({ date: entry.date, count: Number(entry.count || 0), weekday });
    });
    if (currentWeek.length > 0) weeks.push({ days: currentWeek });

    const total = payload.total && typeof payload.total.lastYear === "number"
      ? payload.total.lastYear
      : payload.contributions.reduce((sum, item) => sum + Number(item.count || 0), 0);

    return {
      username: "Abhinav-0311",
      profileUrl: PROFILE_URL,
      updatedAt: new Date().toISOString().slice(0, 10),
      sourceLabel: "Live from GitHub",
      totalContributions: total,
      weeks,
    };
  }

  function levelForCount(count) {
    if (count <= 0) return 0;
    if (count <= 2) return 1;
    if (count <= 5) return 2;
    if (count <= 9) return 3;
    return 4;
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  function renderFallback(message) {
    container.innerHTML = `
      <div class="contrib-fallback">
        <p>${message}</p>
        <a class="contrib-link" href="${PROFILE_URL}" target="_blank" rel="noreferrer">View on GitHub</a>
      </div>
    `;
  }

  function renderCalendar(data) {
    if (!data || !Array.isArray(data.weeks) || data.weeks.length === 0) {
      renderFallback("Contribution snapshot is currently unavailable.");
      return;
    }

    const total = Number(data.totalContributions || 0);
    const updatedAt = data.updatedAt ? formatDate(data.updatedAt) : "Recently";
    const metaLabel = data.sourceLabel || `Snapshot updated ${updatedAt}`;

    // Build month labels aligned to week columns
    const monthLabels = [];
    let lastMonth = -1;
    data.weeks.forEach((week, idx) => {
      const firstDay = week.days && week.days[0];
      if (!firstDay) return;
      const month = Number(firstDay.date.split("-")[1]) - 1;
      if (month !== lastMonth) {
        monthLabels.push({ index: idx, label: MONTHS[month] });
        lastMonth = month;
      }
    });

    const cols = data.weeks.length;
    const monthsRow = document.createElement("div");
    monthsRow.className = "contrib-months";
    monthsRow.style.gridTemplateColumns = `repeat(${cols}, 12px)`;
    monthsRow.setAttribute("aria-hidden", "true");
    monthLabels.forEach((m, i) => {
      const nextIdx = i + 1 < monthLabels.length ? monthLabels[i + 1].index : cols;
      const span = Math.max(1, nextIdx - m.index);
      if (span < 2) return;
      const labelEl = document.createElement("span");
      labelEl.style.gridColumn = `${m.index + 1} / span ${span}`;
      labelEl.textContent = m.label;
      monthsRow.appendChild(labelEl);
    });

    const grid = document.createElement("div");
    grid.className = "contrib-grid";
    grid.style.gridTemplateColumns = `repeat(${cols}, 12px)`;
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", `GitHub contributions for ${data.username || "Abhinav-0311"}`);

    const status = document.createElement("p");
    status.className = "contrib-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = "Select or focus a day to inspect contribution count.";

    let activeCell = null;
    function announce(cell, date, count) {
      if (activeCell) activeCell.classList.remove("is-active");
      activeCell = cell;
      cell.classList.add("is-active");
      const noun = count === 1 ? "contribution" : "contributions";
      status.textContent = `${count} ${noun} on ${formatDate(date)}`;
    }

    data.weeks.forEach((week) => {
      const col = document.createElement("div");
      col.className = "contrib-week";
      col.setAttribute("role", "row");
      (week.days || []).forEach((day) => {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `contrib-cell level-${levelForCount(day.count)}`;
        cell.dataset.date = day.date;
        cell.dataset.count = String(day.count);
        const noun = day.count === 1 ? "contribution" : "contributions";
        cell.setAttribute("aria-label", `${day.count} ${noun} on ${formatDate(day.date)}`);
        cell.addEventListener("mouseenter", () => announce(cell, day.date, day.count));
        cell.addEventListener("focus", () => announce(cell, day.date, day.count));
        cell.addEventListener("click", () => announce(cell, day.date, day.count));
        col.appendChild(cell);
      });
      grid.appendChild(col);
    });

    const header = document.createElement("div");
    header.className = "contrib-header";
    header.innerHTML = `
      <div>
        <strong>${total.toLocaleString()} contributions</strong> in the last year
        <span class="contrib-updated">· ${metaLabel}</span>
      </div>
      <a class="contrib-link" href="${data.profileUrl || PROFILE_URL}" target="_blank" rel="noreferrer">View on GitHub</a>
    `;

    const scrollWrap = document.createElement("div");
    scrollWrap.className = "contrib-scroll";
    scrollWrap.setAttribute("tabindex", "0");
    scrollWrap.setAttribute("aria-label", "Scrollable GitHub contribution calendar");

    const inner = document.createElement("div");
    inner.className = "contrib-inner";

    const dayLabels = document.createElement("div");
    dayLabels.className = "contrib-weekdays";
    dayLabels.setAttribute("aria-hidden", "true");
    dayLabels.innerHTML = "<span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span>";

    const matrix = document.createElement("div");
    matrix.className = "contrib-matrix";
    matrix.appendChild(monthsRow);
    matrix.appendChild(grid);

    inner.appendChild(dayLabels);
    inner.appendChild(matrix);
    scrollWrap.appendChild(inner);

    const footer = document.createElement("div");
    footer.className = "contrib-footer";
    footer.appendChild(status);

    const legend = document.createElement("div");
    legend.className = "contrib-legend";
    legend.setAttribute("aria-label", "Activity level legend");
    legend.innerHTML = `
      <span>Less</span>
      <i class="contrib-cell level-0" aria-hidden="true"></i>
      <i class="contrib-cell level-1" aria-hidden="true"></i>
      <i class="contrib-cell level-2" aria-hidden="true"></i>
      <i class="contrib-cell level-3" aria-hidden="true"></i>
      <i class="contrib-cell level-4" aria-hidden="true"></i>
      <span>More</span>
    `;
    footer.appendChild(legend);

    container.innerHTML = "";
    container.appendChild(header);
    container.appendChild(scrollWrap);
    container.appendChild(footer);
  }

  let renderedLive = false;

  // 1. Show committed snapshot immediately (updated daily via GitHub Actions).
  fetch(SNAPSHOT_URL, { cache: "no-cache" })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((snapshot) => {
      if (!renderedLive) renderCalendar(snapshot);
    })
    .catch(() => {
      if (!renderedLive) renderFallback("Unable to load the contribution snapshot right now.");
    });

  // 2. Progressively upgrade to live GitHub contribution data (no token leaked).
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
  fetch(LIVE_URL, { cache: "no-store", signal: controller ? controller.signal : undefined })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((payload) => {
      const normalized = normalizeLivePayload(payload);
      if (normalized) {
        renderedLive = true;
        renderCalendar(normalized);
      }
    })
    .catch(() => {
      // Silently keep the daily auto-updated snapshot on timeout/network failure.
    })
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
})();
