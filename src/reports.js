// Pure logic for running a Dynamics 365 SSRS report without the legacy report viewer page.
// No Xrm and no network here: everything takes strings or DOM documents and returns values, so it can be tested.
//
// How a report runs (found on Dataverse online and on CE 9.1 on-premises, December 2026; these are the viewer's own
// endpoints, not a public API):
// 1. GET viewerPageUrl(id) under the org's URL: an HTML page with one form. Its fields (signatureid among them) are posted
//    as they are, to the form's own action (readRunForm), resolved against that page's URL.
// 2. Put the record filter in the form's CRM_Filter field (buildRecordFilter / buildViewFilter) and POST it.
// 3. The answer is the SSRS ReportViewer page: its parameter controls (readParameters) and "ExportUrlBase" (exportUrl),
//    both resolved against the answer's URL. On-premises the export address is at the host root, without /<org>.
// 4. If the user changes parameters, post that page's own form back (postbackBody, formAction) and use the new answer.
// 5. GET the export address + format for the file.

/** reportvisibility.visibilitycode */
export const VISIBILITY = { reports: 1, form: 2, grid: 3 };

/** Export formats the viewer returns as files on Dataverse online. CSV answers with an error page. */
export const FORMATS = [
  { id: "PDF", label: "PDF", extension: "pdf", type: "application/pdf" },
  { id: "EXCELOPENXML", label: "Excel", extension: "xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  { id: "WORDOPENXML", label: "Word", extension: "docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
];

const GUID = /^\{?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\}?$/i;

/** A GUID without braces, lower case; throws on anything else so no other text reaches a URL or a query. */
export function guid(value) {
  const m = GUID.exec(String(value ?? "").trim());
  if (!m) throw new Error(`Not a record ID: ${value}`);
  return m[1].toLowerCase();
}

export function viewerPageUrl(reportId) {
  return `/crmreports/viewer/viewer.aspx?action=run&id=%7b${guid(reportId)}%7d`;
}

/** FetchXML for the reports a user may run: in the user's language or language-neutral, shown in the given place, for a table if given. */
export function reportListFetchXml({ visibility, objectTypeCode, languageCode }) {
  const doc = newXml("<fetch distinct='true'/>");
  const entity = add(doc.documentElement, "entity", { name: "report" });
  for (const a of ["reportid", "name", "description"]) add(entity, "attribute", { name: a });
  add(entity, "order", { attribute: "name" });
  const lang = add(add(entity, "filter"), "condition", { attribute: "languagecode", operator: "in" });
  for (const v of ["-1", String(int(languageCode))]) add(lang, "value").textContent = v;
  const vis = add(entity, "link-entity", { name: "reportvisibility", from: "reportid", to: "reportid", "link-type": "inner" });
  add(add(vis, "filter"), "condition", { attribute: "visibilitycode", operator: "eq", value: String(int(visibility)) });
  if (objectTypeCode != null) {
    const ent = add(entity, "link-entity", { name: "reportentity", from: "reportid", to: "reportid", "link-type": "inner" });
    add(add(ent, "filter"), "condition", { attribute: "objecttypecode", operator: "eq", value: String(int(objectTypeCode)) });
  }
  return serialize(doc);
}

/**
 * The CRM_Filter value that runs a report on given records.
 * Starts from the report's own defaultfilter and changes only the ReportEntity for `table`: its root entity's filters and
 * links are replaced by a condition on the records' IDs. Everything else (donotconvert, other ReportEntity elements) is kept,
 * because a FetchXML report refuses a filter whose shape differs from its own.
 */
export function buildRecordFilter(defaultFilter, { table, idAttribute, ids }) {
  if (!ids?.length) throw new Error("No records to run the report on.");
  const { doc, entity } = reportEntityFor(defaultFilter, table);
  for (const child of [...entity.children]) if (child.localName === "filter" || child.localName === "link-entity") child.remove();
  ensureAllAttributes(entity);
  const filter = add(entity, "filter", { type: "and" });
  const values = ids.map(guid);
  if (values.length === 1) {
    add(filter, "condition", { attribute: idAttribute, operator: "eq", value: values[0] });
  } else {
    const cond = add(filter, "condition", { attribute: idAttribute, operator: "in" });
    for (const v of values) add(cond, "value").textContent = v;
  }
  return serialize(doc);
}

/**
 * The CRM_Filter value that runs a report on every row of a view. Like buildRecordFilter, it keeps the report's own
 * fetch and entity elements and replaces only the root entity's filters and links, here with the view's own, without
 * their columns and sort orders (the report picks its own).
 */
export function buildViewFilter(defaultFilter, { table, viewFetchXml }) {
  const { doc, entity } = reportEntityFor(defaultFilter, table);
  const view = parseXml(viewFetchXml, "The view's query");
  const viewEntity = view.documentElement.querySelector(":scope > entity");
  if (view.documentElement.localName !== "fetch" || !viewEntity || viewEntity.getAttribute("name") !== table) {
    throw new Error(`The view doesn't list ${table} rows.`);
  }
  if (view.documentElement.getAttribute("aggregate") === "true") throw new Error("A view with totals can't filter a report.");
  for (const child of [...entity.children]) if (child.localName === "filter" || child.localName === "link-entity") child.remove();
  ensureAllAttributes(entity);
  for (const child of [...viewEntity.children]) {
    if (child.localName !== "filter" && child.localName !== "link-entity") continue;
    const copy = doc.importNode(child, true);
    for (const el of [...copy.querySelectorAll("attribute, all-attributes, order")]) el.remove();
    entity.appendChild(copy);
  }
  return serialize(doc);
}

/**
 * The run form from the viewer page: where to post it (its action, resolved against the page's own URL) and its fields,
 * ready to post once CRM_Filter is set.
 */
export function readRunForm(viewerHtml, pageUrl) {
  const doc = parseHtml(viewerHtml);
  const form = [...doc.forms].find((f) => /reportviewer\.aspx$/i.test((f.getAttribute("action") || "").split("?")[0]));
  if (!form) throw new Error(failureText(viewerHtml) || "This report can't be run here: the report viewer sent no run form.");
  const body = new URLSearchParams();
  for (const el of form.elements) if (el.name) body.append(el.name, el.value);
  if (!body.has("CRM_Filter")) body.append("CRM_Filter", "");
  return { action: sameOrigin(form.getAttribute("action"), pageUrl), body };
}

/** Where to post a ReportViewer page's form back: its action, resolved against the page's URL. */
export function formAction(doc, pageUrl) {
  const form = doc.forms[0];
  if (!form) throw new Error("The report viewer page has no form to post back.");
  return sameOrigin(form.getAttribute("action") || "", pageUrl);
}

/** The message Dynamics put in its error page redirect, or null. */
export function serverError(html) {
  const m = /errorhandler\.aspx\?([^'"]*)/i.exec(html || "");
  if (!m) {
    const title = /<title>\s*Microsoft Dynamics 365\s*:\s*([^<]*)<\/title>/i.exec(html || "");
    return title ? title[1].trim() : null;
  }
  const params = new URLSearchParams(m[1].replace(/&amp;/g, "&"));
  const message = [params.get("Parm0"), params.get("Parm1")].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return message || `The report failed (error ${params.get("ErrorCode") || "unknown"}).`;
}

/**
 * What went wrong, from a page that isn't a report: Dynamics' own message if it has one, else the page's visible text
 * as the server wrote it (shortened), so a "report cannot be displayed" page reaches the user as it stands.
 */
export function failureText(html) {
  const known = serverError(html);
  if (known) return known;
  const doc = parseHtml(html || "");
  for (const el of doc.querySelectorAll("script, style, noscript")) el.remove();
  const text = (doc.body?.textContent || "").replace(/\s+/g, " ").trim();
  return text ? (text.length > 400 ? `${text.slice(0, 400)}…` : text) : null;
}

/**
 * The export address for a format, from a ReportViewer page: its ExportUrlBase plus the format, resolved against the
 * page's URL (on-premises it is at the host root, without /<org>). Throws Dynamics' own message when the run failed.
 */
export function exportUrl(html, pageUrl, format = "") {
  const m = /"ExportUrlBase":"((?:[^"\\]|\\.)*)"/.exec(html || "");
  if (!m) throw new Error(failureText(html) || "The report viewer didn't return a report.");
  return sameOrigin(JSON.parse(`"${m[1]}"`) + encodeURIComponent(format), pageUrl);
}

/**
 * The parameter controls the ReportViewer page shows, in order. Each is
 * { label, inputs: [{ kind: "select"|"text"|"radio"|"checkbox", name, value, checked, options, label, postBack, role }] }.
 * The page sends them disabled (its own script enables them), so `disabled` is ignored.
 * `role` marks two checkboxes the viewer's script gives meaning to: "null" (the NULL box of a nullable parameter: while
 * it is ticked the server ignores the value) and "all" (Select All in a multi-value list: the server reads only the
 * items, so the page ticks them).
 */
export function readParameters(doc) {
  const params = [];
  for (const labelCell of doc.querySelectorAll("td.ParamLabelCell")) {
    const entry = labelCell.nextElementSibling;
    if (!entry || !entry.classList.contains("ParamEntryCell")) continue;
    const inputs = [];
    for (const el of entry.querySelectorAll("select, input, textarea")) {
      if (!el.name) continue;
      const type = (el.getAttribute("type") || "").toLowerCase();
      const postBack = postBackTarget(el);
      if (el.localName === "select") {
        inputs.push({
          kind: "select", name: el.name, postBack,
          value: el.multiple ? null : selectedOption(el)?.value ?? "",
          options: [...el.options].map((o) => ({ value: o.value, text: o.textContent.trim(), selected: o.selected })),
        });
      } else if (type === "radio" || type === "checkbox") {
        inputs.push({ kind: type, name: el.name, value: el.value, checked: el.hasAttribute("checked"), label: labelFor(doc, el), postBack });
      } else if (type === "hidden" || el.hasAttribute("readonly") || type === "submit" || type === "button" || type === "image") {
        continue;
      } else {
        inputs.push({ kind: "text", name: el.name, value: el.getAttribute("value") ?? el.textContent ?? "", postBack });
      }
    }
    const boxes = inputs.filter((i) => i.kind === "checkbox");
    for (const box of boxes) if (/\$cbNull$/.test(box.name)) box.role = "null";
    const items = boxes.filter((b) => !b.role);
    if (items.length > 1 && /^\(.+\)$/.test(items[0].label)) items[0].role = "all";
    if (inputs.length) params.push({ label: labelCell.textContent.trim(), inputs });
  }
  return params;
}

/** The View Report button's name and caption, or null when the report has no parameters to apply. */
export function viewReportButton(doc) {
  const el = doc.querySelector("td.SubmitButtonCell input[type=submit]");
  return el ? { name: el.name, value: el.value } : null;
}

/**
 * The body for posting the ReportViewer form back.
 * `values` maps a control's name to its new value: the option value for a select, the text for a text box, the chosen
 * radio's value for a radio group, true or false for a checkbox (keyed by `${name}`).
 * With `eventTarget` it is an auto postback (a parameter another one depends on changed); without it, it presses View Report.
 */
export function postbackBody(doc, values = {}, eventTarget = null) {
  const form = doc.forms[0];
  if (!form) throw new Error("The report viewer page has no form to post back.");
  const body = new URLSearchParams();
  for (const el of form.elements) {
    if (!el.name) continue;
    const type = (el.getAttribute("type") || "").toLowerCase();
    const has = Object.prototype.hasOwnProperty.call(values, el.name);
    if (el.localName === "select") {
      if (has) body.append(el.name, String(values[el.name]));
      else for (const o of el.options) if (o.selected) body.append(el.name, o.value);
    } else if (type === "radio") {
      const checked = has ? values[el.name] === el.value : el.hasAttribute("checked");
      if (checked) body.append(el.name, el.value);
    } else if (type === "checkbox") {
      const checked = has ? values[el.name] === true : el.hasAttribute("checked");
      if (checked) body.append(el.name, el.getAttribute("value") ?? "on");
    } else if (type === "submit" || type === "button" || type === "image" || type === "reset" || type === "file") {
      continue;
    } else {
      body.append(el.name, has ? String(values[el.name]) : (el.getAttribute("value") ?? el.textContent ?? ""));
    }
  }
  if (eventTarget) {
    body.set("__EVENTTARGET", eventTarget);
    body.set("__EVENTARGUMENT", "");
  } else {
    const button = viewReportButton(doc);
    if (button) body.append(button.name, button.value);
  }
  return body;
}

/** A file name for the export: the report's name without characters Windows refuses. */
export function fileName(reportName, format) {
  const f = FORMATS.find((x) => x.id === format);
  const base = String(reportName || "report").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "report";
  return `${base}.${f ? f.extension : "bin"}`;
}

/** Whether exported bytes are the asked format rather than an HTML error page. */
export function looksLike(format, bytes) {
  const head = String.fromCharCode(...bytes.slice(0, 4));
  if (format === "PDF") return head === "%PDF";
  return head.startsWith("PK");
}

// --- helpers

function reportEntityFor(defaultFilter, table) {
  if (!defaultFilter) throw new Error("This report has no record filter, so it can only run on its own.");
  const doc = parseXml(defaultFilter, "The report's default filter");
  for (const reportEntity of doc.querySelectorAll("ReportEntity")) {
    const entity = reportEntity.querySelector(":scope > fetch > entity");
    if (entity && entity.getAttribute("name") === table) return { doc, reportEntity, entity };
  }
  throw new Error(`This report doesn't take ${table} records.`);
}

/** `url` resolved against `base`, refused unless it stays on base's origin. */
function sameOrigin(url, base) {
  const resolved = new URL(url, base);
  if (resolved.origin !== new URL(base).origin) throw new Error("The report viewer pointed to another site.");
  return resolved.href;
}

function ensureAllAttributes(entity) {
  if (entity.querySelector(":scope > all-attributes")) return;
  for (const el of [...entity.querySelectorAll(":scope > attribute")]) el.remove();
  entity.insertBefore(entity.ownerDocument.createElement("all-attributes"), entity.firstChild);
}

function postBackTarget(el) {
  const handler = el.getAttribute("onchange") || el.getAttribute("onclick") || "";
  const m = /__doPostBack\(\\?['"]([^'"\\]+)/.exec(handler);
  return m ? m[1] : null;
}

function selectedOption(select) {
  return [...select.options].find((o) => o.hasAttribute("selected")) || select.options[0] || null;
}

function labelFor(doc, el) {
  if (!el.id) return "";
  // The control's own cell first: the parameter's caption is also a <label for> its first radio (True), in the label cell.
  const mine = (root) => [...root.querySelectorAll("label")].find((l) => l.getAttribute("for") === el.id);
  const label = mine(el.closest("td") || doc) || mine(doc);
  return label ? label.textContent.trim() : "";
}

function int(v) {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error(`Not a whole number: ${v}`);
  return n;
}

function newXml(text) {
  return parseXml(text, "XML");
}

function parseXml(text, what) {
  const doc = new DOMParser().parseFromString(String(text), "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error(`${what} isn't valid XML.`);
  return doc;
}

function parseHtml(text) {
  return new DOMParser().parseFromString(String(text), "text/html");
}

function add(parent, name, attrs = {}) {
  const el = parent.ownerDocument.createElement(name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}

function serialize(doc) {
  return new XMLSerializer().serializeToString(doc.documentElement);
}

export { parseHtml };
