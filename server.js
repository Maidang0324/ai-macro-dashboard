const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";
const rangeConfig = {
  "1y": { fredLimit: "380", blsYears: 2, beaCount: 12 },
  "2y": { fredLimit: "760", blsYears: 3, beaCount: 24 },
  "5y": { fredLimit: "1900", blsYears: 6, beaCount: 60 }
};
const fallbackMetrics = [
  {
    id: "corePce",
    name: "核心 PCE",
    sub: "美联储偏爱的通胀温度计",
    unit: "%",
    actual: 3.3,
    expected: 3.3,
    better: "lower",
    source: "Fallback",
    latestLabel: "年化同比",
    period: "2026-04",
    releaseDate: "2026-05-28",
    asOf: "2026-04",
    sourceUrl: "https://www.bea.gov/index.php/news/2026/personal-income-and-outlays-april-2026",
    sourceTitle: "BEA Personal Income and Outlays, April 2026",
    sourceSummary: "BEA 口径：PCE price index excluding food and energy，April 2026，较去年同期上涨 3.3%。",
    trend: [
      { date: "2025-12", value: 3.0 },
      { date: "2026-01", value: 3.1 },
      { date: "2026-02", value: 3.0 },
      { date: "2026-03", value: 3.2 },
      { date: "2026-04", value: 3.3 }
    ],
    explainHigher: "通胀比预期更热，降息可能变慢，AI 高估值会被重新打算盘。",
    explainLower: "通胀比预期更凉，市场更敢押降息，成长股估值压力下降。"
  },
  {
    id: "payrolls",
    name: "非农就业",
    sub: "看经济有没有太热或突然变冷",
    unit: "K",
    actual: 172,
    expected: 80,
    better: "middle",
    source: "Fallback",
    latestLabel: "新增就业",
    period: "2026-05",
    releaseDate: "2026-06-05",
    asOf: "2026-05",
    sourceUrl: "https://www.bls.gov/news.release/archives/empsit_06052026.htm",
    sourceTitle: "BLS Employment Situation, May 2026",
    sourceSummary: "BLS 口径：Total nonfarm payroll employment increased by 172,000 in May 2026，失业率 4.3%。",
    trend: [
      { date: "2026-01", value: 111 },
      { date: "2026-02", value: 102 },
      { date: "2026-03", value: 120 },
      { date: "2026-04", value: 22 },
      { date: "2026-05", value: 172 }
    ],
    explainHigher: "就业强过预期，说明经济有韧性；但太强也会让美联储不急着降息。",
    explainLower: "就业弱过预期，短期可能利好降息预期；如果太弱，市场会开始担心衰退。"
  },
  {
    id: "tenYear",
    name: "10年期美债收益率",
    sub: "成长股估值的无形秤砣",
    unit: "%",
    actual: 4.47,
    expected: 4.25,
    better: "lower",
    source: "Fallback",
    latestLabel: "当前收益率",
    period: "2026-06-04",
    releaseDate: "2026-06-05",
    asOf: "2026-06-04",
    sourceUrl: "https://www.federalreserve.gov/releases/h15/",
    sourceTitle: "Federal Reserve H.15 Selected Interest Rates",
    sourceSummary: "Fed H.15 口径：10-year Treasury constant maturity，2026-06-04 为 4.47%，页面最后更新为 2026-06-05。",
    trend: [
      { date: "2026-05-29", value: 4.45 },
      { date: "2026-06-01", value: 4.47 },
      { date: "2026-06-02", value: 4.46 },
      { date: "2026-06-03", value: 4.49 },
      { date: "2026-06-04", value: 4.47 }
    ],
    explainHigher: "美债收益率高过预期，投资人会觉得安全资产更香，AI 股票估值容易被压。",
    explainLower: "美债收益率低过预期，估值折现压力变小，成长股更容易喘口气。"
  },
  {
    id: "fedRate",
    name: "美联储利率",
    sub: "官方资金价格，决定刹车踩多深",
    unit: "%",
    actual: 3.63,
    expected: 3.63,
    better: "lower",
    source: "Fallback",
    latestLabel: "目标区间中位数",
    period: "2026-04-29",
    releaseDate: "2026-04-29",
    asOf: "2026-04-29",
    sourceUrl: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20260429a.htm",
    sourceTitle: "Federal Reserve FOMC Statement, April 29, 2026",
    sourceSummary: "FOMC 口径：联邦基金利率目标区间维持在 3.50%-3.75%，仪表盘用中位数 3.63% 参与评分。",
    trend: [
      { date: "2025-09", value: 4.13 },
      { date: "2025-12", value: 3.63 },
      { date: "2026-01", value: 3.63 },
      { date: "2026-03", value: 3.63 },
      { date: "2026-04", value: 3.63 }
    ],
    explainHigher: "政策利率高于市场预期，钱更贵，成长股估值通常更难受。",
    explainLower: "政策利率低于市场预期，钱变便宜的想象空间更大，成长股更容易受益。"
  }
];

const fomcEvents = [
  { date: "2026-06-17", name: "FOMC 利率决议 + 点阵图" },
  { date: "2026-07-29", name: "FOMC 利率决议" },
  { date: "2026-09-16", name: "FOMC 利率决议 + 点阵图" },
  { date: "2026-10-28", name: "FOMC 利率决议" },
  { date: "2026-12-09", name: "FOMC 利率决议 + 点阵图" }
];

loadDotEnv(path.join(root, ".env"));

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data, null, 2));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".json": "application/json; charset=utf-8"
  };
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(process.env.API_TIMEOUT_MS || 5000));
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

function lastNumeric(values) {
  return [...values].reverse().find((item) => item && item.value !== "." && Number.isFinite(Number(item.value)));
}

function recentNumbers(values, count = 5) {
  return values
    .filter((item) => item && item.value !== "." && Number.isFinite(Number(item.value)))
    .slice(-count)
    .map((item) => ({ date: item.date, value: Number(Number(item.value).toFixed(2)) }));
}

function sliceHistory(values, rangeKey) {
  const config = rangeConfig[rangeKey] || rangeConfig["1y"];
  return values.slice(-config.beaCount);
}

async function fredSeries(seriesId, params = {}) {
  if (!process.env.FRED_API_KEY) throw new Error("FRED_API_KEY missing");
  const url = new URL("https://api.stlouisfed.org/fred/series/observations");
  url.searchParams.set("api_key", process.env.FRED_API_KEY);
  url.searchParams.set("file_type", "json");
  url.searchParams.set("series_id", seriesId);
  url.searchParams.set("sort_order", "asc");
  url.searchParams.set("limit", params.limit || "24");
  if (params.units) url.searchParams.set("units", params.units);
  if (params.observation_start) url.searchParams.set("observation_start", params.observation_start);
  return fetchJson(url);
}

async function getFredActuals(rangeKey = "1y") {
  if (!process.env.FRED_API_KEY) throw new Error("FRED_API_KEY missing");
  const config = rangeConfig[rangeKey] || rangeConfig["1y"];
  const updates = {};
  const statuses = [];

  await Promise.allSettled([
    fredSeries("PCEPILFE", { units: "pc1", limit: config.fredLimit }).then((data) => {
      const latest = lastNumeric(data.observations);
      if (!latest) return;
      updates.corePce = {
        actual: Number(Number(latest.value).toFixed(2)),
        trend: recentNumbers(data.observations, config.beaCount),
        source: "FRED",
        asOf: latest.date,
        period: latest.date.slice(0, 7)
      };
      statuses.push({ provider: "FRED", metric: "corePce", ok: true });
    }),
    fredSeries("DGS10", { limit: config.fredLimit }).then((data) => {
      const latest = lastNumeric(data.observations);
      if (!latest) return;
      updates.tenYear = {
        actual: Number(Number(latest.value).toFixed(2)),
        trend: recentNumbers(data.observations, config.fredLimit),
        source: "FRED",
        asOf: latest.date,
        period: latest.date
      };
      statuses.push({ provider: "FRED", metric: "tenYear", ok: true });
    }),
    fredSeries("FEDFUNDS", { limit: config.beaCount }).then((data) => {
      const latest = lastNumeric(data.observations);
      if (!latest) return;
      updates.fedRate = {
        actual: Number(Number(latest.value).toFixed(2)),
        trend: recentNumbers(data.observations, config.beaCount),
        source: "FRED",
        asOf: latest.date,
        period: latest.date.slice(0, 7)
      };
      statuses.push({ provider: "FRED", metric: "fedRate", ok: true });
    }),
    fredSeries("PAYEMS", { limit: String(config.beaCount + 1) }).then((data) => {
      const nums = data.observations
        .filter((item) => item.value !== "." && Number.isFinite(Number(item.value)))
        .map((item) => ({ date: item.date, value: Number(item.value) }));
      const changes = nums.slice(1).map((item, index) => ({
        date: item.date,
        value: item.value - nums[index].value
      }));
      const latest = changes[changes.length - 1];
      if (!latest) return;
      updates.payrolls = {
        actual: Number(latest.value.toFixed(0)),
        trend: changes.slice(-config.beaCount).map((item) => ({ date: item.date.slice(0, 7), value: Number(item.value.toFixed(0)) })),
        source: "FRED",
        asOf: latest.date,
        period: latest.date.slice(0, 7)
      };
      statuses.push({ provider: "FRED", metric: "payrolls", ok: true });
    })
  ]).then((results) => {
    results.forEach((result) => {
      if (result.status === "rejected") statuses.push({ provider: "FRED", ok: false, error: result.reason.message });
    });
  });

  return { updates, statuses };
}

async function getBlsPayrolls(rangeKey = "1y") {
  const config = rangeConfig[rangeKey] || rangeConfig["1y"];
  const end = new Date().getFullYear();
  const body = {
    seriesid: ["CES0000000001"],
    startyear: String(end - config.blsYears),
    endyear: String(end)
  };
  if (process.env.BLS_API_KEY) body.registrationkey = process.env.BLS_API_KEY;

  const data = await fetchJson("https://api.bls.gov/publicAPI/v2/timeseries/data/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const series = data.Results?.series?.[0]?.data || [];
  const rows = series
    .filter((item) => item.period && item.period !== "M13")
    .map((item) => ({
      date: `${item.year}-${item.period.replace("M", "").padStart(2, "0")}-01`,
      value: Number(item.value.replace(/,/g, ""))
    }))
    .filter((item) => Number.isFinite(item.value))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const changes = rows.slice(1).map((item, index) => ({ date: item.date, value: item.value - rows[index].value }));
  const latest = changes[changes.length - 1];
  if (!latest) throw new Error("No BLS payroll data");
  return {
    payrolls: {
      actual: Number(latest.value.toFixed(0)),
      trend: changes.slice(-config.beaCount).map((item) => ({ date: item.date.slice(0, 7), value: Number(item.value.toFixed(0)) })),
      source: "BLS",
      asOf: latest.date,
      period: latest.date.slice(0, 7)
    }
  };
}

async function getBeaCorePce(rangeKey = "1y") {
  const config = rangeConfig[rangeKey] || rangeConfig["1y"];
  if (!process.env.BEA_API_KEY) throw new Error("BEA_API_KEY missing");
  const url = new URL("https://apps.bea.gov/api/data");
  url.searchParams.set("UserID", process.env.BEA_API_KEY);
  url.searchParams.set("method", "GetData");
  url.searchParams.set("datasetname", "NIPA");
  url.searchParams.set("TableName", "T20804");
  url.searchParams.set("LineNumber", "25");
  url.searchParams.set("Frequency", "M");
  url.searchParams.set("Year", "X");
  url.searchParams.set("ResultFormat", "JSON");
  const data = await fetchJson(url);
  const rows = data.BEAAPI?.Results?.Data || [];
  const points = rows
    .map((row) => ({
      date: row.TimePeriod,
      value: Number(String(row.DataValue).replace(/,/g, ""))
    }))
    .filter((item) => Number.isFinite(item.value))
    .sort((a, b) => a.date.localeCompare(b.date));
  const yoy = points.slice(12).map((item, index) => ({
    date: item.date,
    value: ((item.value / points[index].value) - 1) * 100
  }));
  const latest = yoy[yoy.length - 1];
  if (!latest) throw new Error("No BEA core PCE data");
  return {
    corePce: {
      actual: Number(latest.value.toFixed(2)),
      trend: sliceHistory(yoy, rangeKey).map((item) => ({ date: item.date, value: Number(item.value.toFixed(2)) })),
      source: "BEA",
      asOf: latest.date,
      period: latest.date
    }
  };
}

async function getTradingEconomicsExpectations() {
  const client = process.env.TRADING_ECONOMICS_KEY || "guest:guest";
  const url = new URL("https://api.tradingeconomics.com/calendar/country/united%20states");
  url.searchParams.set("c", client);
  url.searchParams.set("f", "json");
  const data = await fetchJson(url);
  const rows = Array.isArray(data) ? data : [];
  const expectations = {};

  for (const row of rows) {
    const event = String(row.Event || "").toLowerCase();
    const forecast = Number(row.Forecast ?? row.Consensus);
    if (!Number.isFinite(forecast)) continue;
    if (event.includes("core pce") && (event.includes("yoy") || event.includes("year"))) expectations.corePce = forecast;
    if (event.includes("non farm payrolls") || event.includes("nonfarm payrolls")) expectations.payrolls = forecast;
    if (event.includes("interest rate decision") || event.includes("fed interest rate")) expectations.fedRate = forecast;
  }

  return expectations;
}

async function getFinnhubExpectations() {
  if (!process.env.FINNHUB_API_KEY) throw new Error("FINNHUB_API_KEY missing");
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - 45);
  const to = new Date(today);
  to.setDate(to.getDate() + 45);
  const url = new URL("https://finnhub.io/api/v1/calendar/economic");
  url.searchParams.set("from", from.toISOString().slice(0, 10));
  url.searchParams.set("to", to.toISOString().slice(0, 10));
  url.searchParams.set("token", process.env.FINNHUB_API_KEY);
  const data = await fetchJson(url);
  const rows = data.economicCalendar || data.economicCalendarData || [];
  const expectations = {};

  for (const row of rows) {
    const country = String(row.country || "").toLowerCase();
    const event = String(row.event || row.name || "").toLowerCase();
    const estimate = Number(row.estimate ?? row.forecast ?? row.consensus);
    if (!country.includes("united states") && country !== "us" && country !== "usa") continue;
    if (!Number.isFinite(estimate)) continue;
    if (event.includes("core pce") && (event.includes("yoy") || event.includes("year"))) expectations.corePce = estimate;
    if (event.includes("nonfarm payrolls") || event.includes("non farm payrolls")) expectations.payrolls = estimate;
    if (event.includes("interest rate decision") || event.includes("fed interest rate")) expectations.fedRate = estimate;
  }

  return expectations;
}

async function getMarketExpectations(providerStatuses) {
  const expectations = {};

  try {
    Object.assign(expectations, await getTradingEconomicsExpectations());
    providerStatuses.push({ provider: "Trading Economics", metric: "expectations", ok: true });
  } catch (error) {
    providerStatuses.push({ provider: "Trading Economics", metric: "expectations", ok: false, error: error.message });
  }

  if (!Object.keys(expectations).length) {
    try {
      Object.assign(expectations, await getFinnhubExpectations());
      providerStatuses.push({ provider: "Finnhub", metric: "expectations", ok: true });
    } catch (error) {
      providerStatuses.push({ provider: "Finnhub", metric: "expectations", ok: false, error: error.message });
    }
  }

  return expectations;
}

async function buildDashboard(rangeKey = "1y") {
  const selectedRange = rangeConfig[rangeKey] ? rangeKey : "1y";
  const byId = new Map(fallbackMetrics.map((metric) => [metric.id, { ...metric }]));
  const providerStatuses = [];
  let expectations = {};

  try {
    const fred = await getFredActuals(selectedRange);
    Object.entries(fred.updates).forEach(([id, patch]) => Object.assign(byId.get(id), patch));
    providerStatuses.push(...fred.statuses);
  } catch (error) {
    providerStatuses.push({ provider: "FRED", ok: false, error: error.message });
  }

  try {
    const bls = await getBlsPayrolls(selectedRange);
    Object.entries(bls).forEach(([id, patch]) => Object.assign(byId.get(id), patch));
    providerStatuses.push({ provider: "BLS", metric: "payrolls", ok: true });
  } catch (error) {
    providerStatuses.push({ provider: "BLS", metric: "payrolls", ok: false, error: error.message });
  }

  try {
    const bea = await getBeaCorePce(selectedRange);
    Object.entries(bea).forEach(([id, patch]) => Object.assign(byId.get(id), patch));
    providerStatuses.push({ provider: "BEA", metric: "corePce", ok: true });
  } catch (error) {
    providerStatuses.push({ provider: "BEA", metric: "corePce", ok: false, error: error.message });
  }

  expectations = await getMarketExpectations(providerStatuses);

  const metrics = [...byId.values()].map((metric) => ({
    ...metric,
    expected: expectations[metric.id] ?? metric.expected
  }));

  return {
    fetchedAt: new Date().toISOString(),
    range: selectedRange,
    metrics,
    events: fomcEvents,
    expectations,
    providerStatuses
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/health") {
    sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    return;
  }

  if (url.pathname === "/api/dashboard") {
    try {
      sendJson(res, 200, await buildDashboard(url.searchParams.get("range") || "1y"));
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  const safePath = path.normalize(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = path.join(root, safePath);
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  sendFile(res, filePath);
});

server.listen(port, host, () => {
  console.log(`AI macro dashboard running at http://${host === "0.0.0.0" ? "localhost" : host}:${port}`);
});
