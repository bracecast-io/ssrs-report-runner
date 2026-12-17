// The Run report page: a side pane (online), a side dialog or pop-up (CE 9.1 on-premises), or a page of its own for the
// Reports area. Calls only this organization's own endpoints, as the signed-in user. Nothing is stored.
import * as R from "./reports.js";

const $ = (id) => document.getElementById(id);
// test/harness.html stands in for Dataverse through this; in Dynamics 365 the parent has no such property.
const harness = (() => { try { return window.parent !== window ? window.parent.__reportRunner : null; } catch { return null; } })();
const fetch = harness?.fetch || window.fetch.bind(window);

const state = {
  ctx: null,        // { mode, table, ids, viewFetchXml }
  org: "",          // the organization's URL: https://host or https://host/<org> on-premises
  meta: null,       // { objectTypeCode, primaryId, name, plural }
  reports: [],
  report: null,     // { reportid, name, description, defaultfilter }
  scope: "default",
  page: null,       // the ReportViewer page of the current session: { html, url, doc }
  token: 0,         // newest operation; an answer for an older one is dropped
  blobUrl: null,
};

init().catch(showError);

async function init() {
  const context = harness?.context || (typeof window.GetGlobalContext === "function" ? window.GetGlobalContext() : null);
  if (!context) throw new Error("Open this page from Dynamics 365: it needs the app around it.");
  state.org = context.getClientUrl().replace(/\/$/, "");
  state.ctx = readContext();
  for (const f of R.FORMATS) $("format").append(new Option(f.label, f.id));
  $("search").addEventListener("input", renderList);
  $("back").addEventListener("click", showList);
  $("go").addEventListener("click", () => run().catch(showError));
  $("open").addEventListener("click", () => state.blobUrl && window.open(state.blobUrl, "_blank", "noopener"));

  const { ctx } = state;
  if (ctx.table) {
    const d = await api(`EntityDefinitions(LogicalName='${ctx.table}')?$select=ObjectTypeCode,PrimaryIdAttribute,DisplayName,DisplayCollectionName`);
    state.meta = { objectTypeCode: d.ObjectTypeCode, primaryId: d.PrimaryIdAttribute, name: label(d.DisplayName, ctx.table), plural: label(d.DisplayCollectionName, ctx.table) };
    $("context").textContent = ctx.mode === "form" ? `For this ${lower(state.meta.name)}` : `For ${lower(state.meta.plural)}`;
    $("context").hidden = false;
  }
  const visibility = ctx.mode === "form" ? R.VISIBILITY.form : ctx.mode === "grid" ? R.VISIBILITY.grid : R.VISIBILITY.reports;
  const languageCode = context.userSettings?.languageId ?? context.getUserLcid();
  const fetchXml = R.reportListFetchXml({ visibility, objectTypeCode: state.meta?.objectTypeCode ?? null, languageCode });
  state.reports = (await api(`reports?fetchXml=${encodeURIComponent(fetchXml)}`)).value;
  renderList();
  $("search").focus();
}

/** The command puts the table, records and view in sessionStorage and passes only the key (Dataverse refuses angle brackets in a web resource's data). */
function readContext() {
  const key = new URLSearchParams(location.search).get("data");
  if (!key || key === "reports") return { mode: "reports" };
  if (!/^brc-rr:[a-z0-9]{8,40}$/.test(key)) throw new Error("The page was opened with data it can't read.");
  let data;
  try { data = JSON.parse(sessionStorage.getItem(key)); } catch { data = null; }
  if (!data) throw new Error("This pane has lost its record. Close it and choose Run report again.");
  const mode = ["form", "grid"].includes(data.mode) ? data.mode : "reports";
  if (mode === "reports") return { mode };
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(data.table || "")) throw new Error("The page was opened without a table.");
  return {
    mode,
    table: data.table,
    ids: (Array.isArray(data.ids) ? data.ids : []).map(R.guid),
    viewFetchXml: typeof data.viewFetchXml === "string" ? data.viewFetchXml : null,
  };
}

// --- report list

function renderList() {
  const q = $("search").value.trim().toLowerCase();
  const shown = state.reports.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.description || "").toLowerCase().includes(q));
  $("reports").replaceChildren(...shown.map((r) => {
    const button = el("button", { type: "button" }, r.name);
    if (r.description) button.append(el("small", {}, r.description));
    button.addEventListener("click", () => pick(r).catch(showError));
    return el("li", {}, button);
  }));
  $("list-status").textContent = !state.reports.length
    ? (state.ctx.table ? "No reports are set up for this table here." : "No reports are set up for the Reports area.")
    : shown.length ? "" : "No report matches.";
}

function showList() {
  state.report = null;
  state.page = null;
  state.token++;
  busy("");
  hideError();
  $("run").hidden = true;
  $("result").hidden = true;
  $("list").hidden = false;
  $("search").focus();
}

// --- one report

async function pick(summary) {
  hideError();
  const r = await api(`reports(${R.guid(summary.reportid)})?$select=reportid,name,description,defaultfilter`);
  state.report = r;
  $("list").hidden = true;
  $("result").hidden = true;
  $("run").hidden = false;
  $("report-name").textContent = r.name;
  $("report-description").textContent = r.description || "";
  $("report-description").hidden = !r.description;
  $("parameters").replaceChildren();
  renderScopes();
  $("report-name").focus();
  await load();
}

function scopes() {
  const { ctx, meta, report } = state;
  const list = [];
  if (report.defaultfilter && ctx.table) {
    if (ctx.mode === "form" && ctx.ids.length) list.push({ id: "records", label: `This ${lower(meta.name)}` });
    if (ctx.mode === "grid" && ctx.ids.length) list.push({ id: "records", label: `Selected rows (${ctx.ids.length})` });
    if (ctx.mode === "grid" && ctx.viewFetchXml) list.push({ id: "view", label: "All rows in this view" });
  }
  list.push({ id: "default", label: "The report's own filter" });
  return list;
}

function renderScopes() {
  const list = scopes();
  state.scope = list[0].id;
  $("scope-field").hidden = list.length < 2;
  $("scopes").replaceChildren(...list.map((s, i) => {
    const input = el("input", { type: "radio", name: "scope", id: `scope-${s.id}`, value: s.id });
    input.checked = i === 0;
    input.addEventListener("change", () => { state.scope = s.id; load().catch(showError); });
    return el("div", { class: "choice" }, input, el("label", { for: `scope-${s.id}` }, s.label));
  }));
}

function filterFor(scope) {
  const { ctx, meta, report } = state;
  if (scope === "records") return R.buildRecordFilter(report.defaultfilter, { table: ctx.table, idAttribute: meta.primaryId, ids: ctx.ids });
  if (scope === "view") return R.buildViewFilter(report.defaultfilter, { table: ctx.table, viewFetchXml: ctx.viewFetchXml });
  return "";
}

/**
 * Runs `work` as the only operation: the controls are disabled until it ends, and its result is applied only if no
 * newer operation started (Back, another report). `work` gets a check to call after each await.
 */
async function exclusive(message, work) {
  const token = ++state.token;
  const current = () => token === state.token;
  const focused = document.activeElement?.id; // disabling drops focus; put it back on the same control (or its redrawn twin)
  hideError();
  busy(message);
  const slow = setTimeout(() => current() && busy(`${message} The first report after a quiet spell can take up to a minute.`), 8000);
  try {
    return await work(current);
  } finally {
    clearTimeout(slow);
    if (current()) {
      busy("");
      if (focused && document.activeElement === document.body) document.getElementById(focused)?.focus();
    }
  }
}

/** Starts a viewer session for the report and scope, and shows its parameters. */
function load() {
  state.page = null;
  return exclusive("Opening the report…", async (current) => {
    const viewer = await text(`${state.org}${R.viewerPageUrl(state.report.reportid)}`);
    if (!current()) return;
    const { action, body } = R.readRunForm(viewer.html, viewer.url);
    body.set("CRM_Filter", filterFor(state.scope));
    const page = await text(action, body);
    R.exportUrl(page.html, page.url); // throws with Dynamics' own message when the run failed
    if (current()) setPage(page);
  });
}

function setPage({ html, url }) {
  state.page = { html, url, doc: R.parseHtml(html) };
  renderParameters();
}

/** Posts the ReportViewer form back: with `target`, for a parameter others depend on; without, to apply the values. */
async function postBack(target, current) {
  const { doc, url } = state.page;
  const page = await text(R.formAction(doc, url), R.postbackBody(doc, values(), target));
  R.exportUrl(page.html, page.url);
  if (current()) setPage(page);
}

function refresh(target) {
  return exclusive("Updating the parameters…", (current) => postBack(target, current)).catch(showError);
}

async function run() {
  const format = $("format").value;
  if (!state.page) await load();
  if (!state.page) return; // the load failed (its error is shown) or Back was pressed
  const name = await exclusive("Running the report…", async (current) => {
    if (R.viewReportButton(state.page.doc)) await postBack(null, current);
    if (!current()) return null;
    const response = await fetch(R.exportUrl(state.page.html, state.page.url, format), { credentials: "same-origin" });
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!response.ok || !R.looksLike(format, bytes)) {
      state.page = null; // the next run starts a fresh session
      const message = R.failureText(new TextDecoder().decode(bytes.slice(0, 200000)));
      throw new Error(message || `The report viewer didn't return a ${R.FORMATS.find((f) => f.id === format).label} file. Run the report again.`);
    }
    return current() ? show(bytes, format) : null;
  });
  if (name) $("run-status").textContent = `${name} is ready.`;
}

// --- parameters

function renderParameters() {
  const params = R.readParameters(state.page.doc);
  $("parameters").replaceChildren(...params.map((p, i) => {
    if (p.inputs.length === 1 && p.inputs[0].kind !== "checkbox" && p.inputs[0].kind !== "radio") {
      const id = `param-${i}`;
      return el("div", { class: "field" }, el("label", { for: id }, p.label), control(p.inputs[0], id));
    }
    const set = el("fieldset", {}, el("legend", {}, p.label));
    const nodes = p.inputs.map((input, j) => {
      const id = `param-${i}-${j}`;
      const node = control(input, id, `param-${i}`);
      set.append(input.kind === "radio" || input.kind === "checkbox"
        ? el("div", { class: "choice" }, node, el("label", { for: id }, input.role === "null" ? "No value" : input.label || input.value))
        : node);
      if (input.kind === "text" || input.kind === "select") node.setAttribute("aria-label", p.label);
      return node;
    });
    link(p.inputs, nodes);
    return set;
  }));
}

/** NULL disables the value it stands for; Select All ticks and unticks the items. */
function link(inputs, nodes) {
  const nul = inputs.findIndex((i) => i.role === "null");
  if (nul >= 0) {
    const box = nodes[nul];
    const values = nodes.filter((n, k) => k !== nul && inputs[k].kind !== "checkbox");
    const sync = () => { for (const v of values) v.disabled = box.checked; };
    box.addEventListener("change", sync);
    sync();
  }
  const all = inputs.findIndex((i) => i.role === "all");
  if (all >= 0) {
    const items = nodes.filter((n, k) => k !== all && inputs[k].kind === "checkbox" && !inputs[k].role);
    nodes[all].addEventListener("change", () => { for (const item of items) item.checked = nodes[all].checked; });
    const sync = () => { nodes[all].checked = items.every((item) => item.checked); };
    for (const item of items) item.addEventListener("change", sync);
  }
}

function control(input, id, group) {
  let node;
  if (input.kind === "select") {
    node = el("select", { id });
    for (const o of input.options) node.append(new Option(o.text, o.value, false, o.value === input.value));
  } else if (input.kind === "radio" || input.kind === "checkbox") {
    node = el("input", { id, type: input.kind, value: input.value });
    if (input.kind === "radio") node.name = group;
    node.checked = input.checked;
  } else {
    node = el("input", { id, type: "text", value: input.value });
  }
  node.dataset.name = input.name;
  node.dataset.kind = input.kind;
  if (input.postBack) node.addEventListener("change", () => refresh(input.postBack));
  return node;
}

function values() {
  const out = {};
  for (const node of $("parameters").querySelectorAll("[data-name]")) {
    const { name, kind } = node.dataset;
    if (kind === "radio") { if (node.checked) out[name] = node.value; }
    else if (kind === "checkbox") out[name] = node.checked;
    else out[name] = node.value;
  }
  return out;
}

// --- result

function show(bytes, format) {
  const f = R.FORMATS.find((x) => x.id === format);
  if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
  state.blobUrl = URL.createObjectURL(new Blob([bytes], { type: f.type }));
  const name = R.fileName(state.report.name, format);
  $("download").href = state.blobUrl;
  $("download").download = name;
  const pdf = format === "PDF";
  $("pdf").hidden = !pdf;
  $("open").hidden = !pdf;
  $("result").hidden = false;
  if (pdf) {
    $("pdf").src = state.blobUrl;
    $("result").scrollIntoView({ block: "start" });
  } else {
    $("download").click();
  }
  return name;
}

// --- plumbing

async function api(path) {
  const response = await fetch(`${state.org}/api/data/v9.1/${path}`, {
    credentials: "same-origin",
    headers: { Accept: "application/json", "OData-MaxVersion": "4.0", "OData-Version": "4.0", Prefer: 'odata.include-annotations="*"' },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || `Dataverse answered ${response.status}.`);
  return body;
}

/** GET a URL, or POST form fields to it, on this organization; returns the page and the URL it came from. */
async function text(url, form) {
  const response = await fetch(url, form
    ? { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form }
    : { credentials: "same-origin" });
  const html = await response.text();
  if (!response.ok) throw new Error(R.failureText(html) || `The report viewer answered ${response.status}.`);
  return { html, url: response.url || url };
}

/** While a message shows, Run, the scope and the parameters are disabled, so nothing changes under a request. */
function busy(message) {
  $("run-status").textContent = message;
  $("go").disabled = !!message;
  $("scope-field").disabled = !!message;
  $("parameters").inert = !!message;
}

function showError(e) {
  busy("");
  $("error").textContent = e?.message || String(e);
  $("error").hidden = false;
  if (!state.reports.length && !state.report) $("list-status").textContent = "";
}

function hideError() {
  $("error").hidden = true;
}

function label(l, fallback) {
  return l?.UserLocalizedLabel?.Label || fallback;
}

function lower(s) {
  return String(s || "").toLowerCase();
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const c of children) node.append(c);
  return node;
}
