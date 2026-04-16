const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQn7QpdKwddUSPbH1AgFqA0wS_eEB-Sw_XGntVRcQ1icx75c-lqIG0bZ4o4xtxOk8Njo1oAFkiIldWt/pub?gid=0&single=true&output=csv";

const els = {
  feedStatus: document.querySelector("#feedStatus"),
  latestRun: document.querySelector("#latestRun"),
  latestRunMeta: document.querySelector("#latestRunMeta"),
  hitRate: document.querySelector("#hitRate"),
  hitRateMeta: document.querySelector("#hitRateMeta"),
  totalScore: document.querySelector("#totalScore"),
  scoreMeta: document.querySelector("#scoreMeta"),
  rowCount: document.querySelector("#rowCount"),
  dateRange: document.querySelector("#dateRange"),
  instrumentFilter: document.querySelector("#instrumentFilter"),
  runTypeFilter: document.querySelector("#runTypeFilter"),
  searchBox: document.querySelector("#searchBox"),
  todayGrid: document.querySelector("#todayGrid"),
  logTable: document.querySelector("#logTable"),
  ranking: document.querySelector("#ranking"),
  scoreChart: document.querySelector("#scoreChart"),
};

let rows = [];

function parseCsv(text) {
  const output = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) output.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim() !== "")) output.push(row);
  return output;
}

function normalizeHeader(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

function rowsFromCsv(text) {
  const parsed = parseCsv(text);
  if (parsed.length < 2) return [];

  const headers = parsed[0].map(normalizeHeader);
  return parsed.slice(1).map((line) => {
    const item = {};
    headers.forEach((header, index) => {
      item[header] = (line[index] || "").trim();
    });
    return item;
  });
}

function parseDate(value) {
  if (!value) return 0;
  const normalized = value.replace(/\bIST\b/i, "+05:30");
  const parsed = Date.parse(normalized);
  return Number.isNaN(parsed) ? Date.parse(value) || 0 : parsed;
}

function sortRows(items) {
  return [...items].sort((a, b) => {
    const aTime = parseDate(a.created_at) || parseDate(a.date);
    const bTime = parseDate(b.created_at) || parseDate(b.date);
    return bTime - aTime;
  });
}

function scoreValue(score) {
  const value = String(score || "").trim();
  if (value === "+1" || value === "1") return 1;
  if (value === "-1") return -1;
  if (value === "0") return 0;
  return null;
}

function directionClass(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("positive") || text.includes("bullish") || text === "+1" || text === "1") return "positive";
  if (text.includes("negative") || text.includes("bearish") || text === "-1") return "negative";
  if (text.includes("pending")) return "pending";
  return "neutral";
}

function display(value, fallback = "--") {
  return value && String(value).trim() ? value : fallback;
}

function latestDate(items) {
  if (!items.length) return "";
  return sortRows(items)[0].date;
}

function updateFilters(items) {
  const current = els.instrumentFilter.value;
  const instruments = [...new Set(items.map((item) => item.instrument).filter(Boolean))].sort();
  els.instrumentFilter.innerHTML = '<option value="all">All instruments</option>';
  instruments.forEach((instrument) => {
    const option = document.createElement("option");
    option.value = instrument;
    option.textContent = instrument;
    els.instrumentFilter.append(option);
  });
  if (instruments.includes(current)) els.instrumentFilter.value = current;
}

function filteredRows() {
  const instrument = els.instrumentFilter.value;
  const runType = els.runTypeFilter.value;
  const query = els.searchBox.value.trim().toLowerCase();

  return rows.filter((item) => {
    const instrumentMatch = instrument === "all" || item.instrument === instrument;
    const runMatch = runType === "all" || item.run_type === runType;
    const haystack = Object.values(item).join(" ").toLowerCase();
    const queryMatch = !query || haystack.includes(query);
    return instrumentMatch && runMatch && queryMatch;
  });
}

function renderSummary(items) {
  const sorted = sortRows(items);
  const latest = sorted[0];
  const scored = items.map((item) => scoreValue(item.score)).filter((value) => value !== null);
  const wins = scored.filter((value) => value === 1).length;
  const total = scored.reduce((sum, value) => sum + value, 0);
  const dates = [...new Set(items.map((item) => item.date).filter(Boolean))].sort();

  els.latestRun.textContent = latest ? display(latest.run_type) : "--";
  els.latestRunMeta.textContent = latest
    ? `${display(latest.instrument)} · ${display(latest.created_at || latest.date)}`
    : "Waiting for data";
  els.hitRate.textContent = scored.length ? `${Math.round((wins / scored.length) * 100)}%` : "--";
  els.hitRateMeta.textContent = scored.length ? `${wins} correct from ${scored.length} scored rows` : "Evening reviews only";
  els.totalScore.textContent = scored.length ? `${total}` : "--";
  els.scoreMeta.textContent = scored.length ? `Across ${scored.length} scored rows` : "+1 / 0 / -1 method";
  els.rowCount.textContent = String(items.length);
  els.dateRange.textContent = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : "No dates yet";
}

function renderToday(items) {
  const date = latestDate(items);
  const visible = sortRows(items).filter((item) => item.date === date).slice(0, 9);
  els.todayGrid.innerHTML = "";

  if (!visible.length) {
    els.todayGrid.innerHTML = '<div class="empty">No trigger rows have been logged yet.</div>';
    return;
  }

  visible.forEach((item) => {
    const card = document.createElement("article");
    card.className = "trigger-card";
    const badgeClass = item.run_type === "Evening Review" ? directionClass(item.score) : directionClass(item.prediction);
    card.innerHTML = `
      <div class="card-top">
        <div>
          <div class="instrument">${display(item.instrument)}</div>
          <div class="date">${display(item.date)} · ${display(item.run_type)}</div>
        </div>
        <span class="badge ${badgeClass}">${item.run_type === "Evening Review" ? display(item.score) : display(item.prediction)}</span>
      </div>
      <div class="kv"><span>Prediction</span><b>${display(item.prediction)}</b></div>
      <div class="kv"><span>Actual</span><b>${display(item.actual_result)}</b></div>
      <div class="kv"><span>Confidence</span><b>${display(item.confidence)}</b></div>
      <p class="summary">${display(item.summary, "No summary available.")}</p>
      <p class="drivers">${display(item.key_drivers, "No drivers recorded.")}</p>
    `;
    els.todayGrid.append(card);
  });
}

function renderTable(items) {
  const visible = sortRows(items);
  els.logTable.innerHTML = "";

  if (!visible.length) {
    els.logTable.innerHTML = '<tr><td colspan="8">No rows match the current filters.</td></tr>';
    return;
  }

  visible.forEach((item) => {
    const score = scoreValue(item.score);
    const scoreClass = score === 1 ? "score-pos" : score === -1 ? "score-neg" : score === 0 ? "score-zero" : "score-pending";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${display(item.date)}</td>
      <td>${display(item.run_type)}</td>
      <td>${display(item.instrument)}</td>
      <td>${display(item.prediction)}</td>
      <td>${display(item.actual_result)}</td>
      <td><span class="score-pill ${scoreClass}">${display(item.score)}</span></td>
      <td>${display(item.confidence)}</td>
      <td>${display(item.summary)}</td>
    `;
    els.logTable.append(tr);
  });
}

function renderRanking(items) {
  const groups = new Map();
  items.forEach((item) => {
    const score = scoreValue(item.score);
    if (score === null || !item.instrument) return;
    const current = groups.get(item.instrument) || { wins: 0, total: 0, score: 0 };
    current.total += 1;
    current.score += score;
    if (score === 1) current.wins += 1;
    groups.set(item.instrument, current);
  });

  const ranked = [...groups.entries()]
    .map(([instrument, data]) => ({
      instrument,
      hitRate: data.total ? Math.round((data.wins / data.total) * 100) : 0,
      total: data.total,
      score: data.score,
    }))
    .sort((a, b) => b.hitRate - a.hitRate || b.score - a.score)
    .slice(0, 8);

  els.ranking.innerHTML = "";
  if (!ranked.length) {
    els.ranking.innerHTML = '<div class="empty">Accuracy appears after evening scored rows arrive.</div>';
    return;
  }

  ranked.forEach((item) => {
    const row = document.createElement("div");
    row.className = "rank-row";
    row.innerHTML = `
      <strong>${item.instrument}</strong>
      <span>${item.hitRate}% · ${item.score}/${item.total}</span>
      <div class="bar"><span style="width: ${item.hitRate}%"></span></div>
    `;
    els.ranking.append(row);
  });
}

function renderChart(items) {
  const canvas = els.scoreChart;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  const byDate = new Map();
  items.forEach((item) => {
    const score = scoreValue(item.score);
    if (score === null || !item.date) return;
    byDate.set(item.date, (byDate.get(item.date) || 0) + score);
  });

  const points = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12);
  ctx.fillStyle = "#fbfcfe";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#d9e0e8";
  ctx.lineWidth = 1;

  for (let i = 0; i < 5; i += 1) {
    const y = 42 + i * 58;
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(width - 28, y);
    ctx.stroke();
  }

  if (!points.length) {
    ctx.fillStyle = "#627083";
    ctx.font = "20px system-ui";
    ctx.fillText("Score trend appears after evening reviews arrive.", 58, 170);
    return;
  }

  const values = points.map((point) => point[1]);
  const min = Math.min(-3, ...values);
  const max = Math.max(3, ...values);
  const plotWidth = width - 86;
  const plotHeight = height - 84;

  const xFor = (index) => 48 + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const yFor = (value) => 32 + ((max - value) / (max - min || 1)) * plotHeight;

  ctx.strokeStyle = "#0e7490";
  ctx.lineWidth = 4;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = xFor(index);
    const y = yFor(point[1]);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  points.forEach((point, index) => {
    const x = xFor(index);
    const y = yFor(point[1]);
    ctx.fillStyle = point[1] >= 0 ? "#16875d" : "#c84646";
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18212f";
    ctx.font = "bold 15px system-ui";
    ctx.fillText(String(point[1]), x - 5, y - 12);
    ctx.fillStyle = "#627083";
    ctx.font = "12px system-ui";
    ctx.fillText(point[0].slice(5), x - 16, height - 22);
  });
}

function render() {
  const visible = filteredRows();
  renderSummary(rows);
  renderToday(visible);
  renderTable(visible);
  renderRanking(rows);
  renderChart(rows);
}

async function loadFeed() {
  try {
    els.feedStatus.textContent = "Loading feed";
    const response = await fetch(`${SHEET_CSV_URL}&cacheBust=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Feed returned ${response.status}`);
    const text = await response.text();
    rows = rowsFromCsv(text);
    updateFilters(rows);
    els.feedStatus.textContent = rows.length ? "Live feed connected" : "Feed connected";
    render();
  } catch (error) {
    console.error(error);
    els.feedStatus.textContent = "Feed unavailable";
    rows = [];
    render();
  }
}

els.instrumentFilter.addEventListener("change", render);
els.runTypeFilter.addEventListener("change", render);
els.searchBox.addEventListener("input", render);

loadFeed();
