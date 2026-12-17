// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  buildRecordFilter, buildViewFilter, exportUrl, failureText, fileName, formAction, guid, looksLike, parseHtml, postbackBody, readParameters,
  readRunForm, reportListFetchXml, serverError, viewReportButton, viewerPageUrl,
} from "../src/reports.js";
import * as f from "./fixtures.js";

const xml = (s) => new DOMParser().parseFromString(s, "application/xml");

describe("guid and URLs", () => {
  it("normalises GUIDs and refuses anything else", () => {
    expect(guid("{3EFAC0F3-5BDD-F111-84E7-7CED8D04E0A0}")).toBe("3efac0f3-5bdd-f111-84e7-7ced8d04e0a0");
    expect(() => guid("3efac0f3' or 1=1")).toThrow();
    expect(() => guid("")).toThrow();
  });
  it("builds the viewer page URL", () => {
    expect(viewerPageUrl("5AA49FE5-54DB-F111-84E9-6045BDCD7FAE")).toBe("/crmreports/viewer/viewer.aspx?action=run&id=%7b5aa49fe5-54db-f111-84e9-6045bdcd7fae%7d");
  });
});

describe("reportListFetchXml", () => {
  it("lists a table's grid reports in the user's language", () => {
    const d = xml(reportListFetchXml({ visibility: 3, objectTypeCode: 1, languageCode: 1036 }));
    expect([...d.querySelectorAll("entity > filter > condition > value")].map((v) => v.textContent)).toEqual(["-1", "1036"]);
    expect(d.querySelector("link-entity[name=reportvisibility] condition").getAttribute("value")).toBe("3");
    expect(d.querySelector("link-entity[name=reportentity] condition").getAttribute("value")).toBe("1");
  });
  it("has no table link for the Reports area", () => {
    const d = xml(reportListFetchXml({ visibility: 1, languageCode: 1033 }));
    expect(d.querySelector("link-entity[name=reportentity]")).toBeNull();
  });
  it("refuses values that aren't numbers", () => {
    expect(() => reportListFetchXml({ visibility: 1, objectTypeCode: "1' or", languageCode: 1033 })).toThrow();
  });
});

describe("buildRecordFilter", () => {
  it("runs a built-in report on one record", () => {
    const out = buildRecordFilter(f.accountSummaryDefaultFilter, { table: "account", idAttribute: "accountid", ids: ["{3EFAC0F3-5BDD-F111-84E7-7CED8D04E0A0}"] });
    expect(out).toBe('<ReportFilter><ReportEntity paramname="CRM_FilteredAccount"><fetch version="1.0" output-format="xml-platform" mapping="logical" distinct="false"><entity name="account"><all-attributes/><filter type="and"><condition attribute="accountid" operator="eq" value="3efac0f3-5bdd-f111-84e7-7ced8d04e0a0"/></filter></entity></fetch></ReportEntity></ReportFilter>');
  });
  it("keeps a custom report's donotconvert and bare fetch, and uses in for several records", () => {
    const out = buildRecordFilter(f.customDefaultFilter, { table: "account", idAttribute: "accountid", ids: ["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0", "4efac0f3-5bdd-f111-84e7-7ced8d04e0a0"] });
    const d = xml(out);
    expect(d.querySelector("ReportEntity").getAttribute("donotconvert")).toBe("1");
    expect(d.querySelector("fetch").attributes.length).toBe(0);
    const cond = d.querySelector("condition");
    expect(cond.getAttribute("operator")).toBe("in");
    expect([...cond.querySelectorAll("value")].map((v) => v.textContent)).toEqual(["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0", "4efac0f3-5bdd-f111-84e7-7ced8d04e0a0"]);
  });
  it("changes only the table's own ReportEntity", () => {
    const d = xml(buildRecordFilter(f.twoEntityDefaultFilter, { table: "contact", idAttribute: "contactid", ids: ["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0"] }));
    const [account, contact] = d.querySelectorAll("ReportEntity");
    expect(account.querySelector("condition").getAttribute("attribute")).toBe("statecode");
    expect(contact.querySelectorAll("condition").length).toBe(1);
    expect(contact.querySelector("condition").getAttribute("attribute")).toBe("contactid");
  });
  it("says so when the report doesn't take the table, or has no filter", () => {
    expect(() => buildRecordFilter(f.customDefaultFilter, { table: "contact", idAttribute: "contactid", ids: ["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0"] })).toThrow(/doesn't take contact/);
    expect(() => buildRecordFilter(null, { table: "account", idAttribute: "accountid", ids: ["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0"] })).toThrow(/no record filter/);
    expect(() => buildRecordFilter(f.customDefaultFilter, { table: "account", idAttribute: "accountid", ids: [] })).toThrow();
    expect(() => buildRecordFilter(f.customDefaultFilter, { table: "account", idAttribute: "accountid", ids: ["x"] })).toThrow();
  });
});

describe("buildViewFilter", () => {
  it("keeps the report's own fetch and entity, and takes the view's filters and links without columns or sort", () => {
    const d = xml(buildViewFilter(f.customDefaultFilter, { table: "account", viewFetchXml: f.accountView }));
    const re = d.querySelector("ReportEntity");
    expect(re.getAttribute("donotconvert")).toBe("1");
    const fetch = re.querySelector(":scope > fetch");
    expect(fetch.attributes.length).toBe(0); // the report's bare fetch, not the view's version/count/page
    expect(d.querySelectorAll("attribute, order").length).toBe(0);
    const entity = fetch.querySelector(":scope > entity");
    expect(entity.firstElementChild.localName).toBe("all-attributes");
    expect(entity.querySelector(":scope > filter > condition").getAttribute("attribute")).toBe("statecode");
    expect(entity.querySelector(":scope > link-entity").getAttribute("alias")).toBe("pc");
    expect(entity.querySelector("link-entity condition").getAttribute("value")).toBe("T%");
  });
  it("replaces the report's own conditions and keeps the built-in report's fetch attributes", () => {
    const d = xml(buildViewFilter(f.accountSummaryDefaultFilter, { table: "account", viewFetchXml: f.accountView }));
    expect(d.querySelector("fetch").getAttribute("version")).toBe("1.0");
    expect(d.querySelector("fetch").hasAttribute("count")).toBe(false);
    expect([...d.querySelectorAll("entity > filter > condition")].map((c) => c.getAttribute("attribute"))).toEqual(["statecode"]);
  });
  it("refuses a view of another table, and one with totals", () => {
    expect(() => buildViewFilter(f.customDefaultFilter, { table: "account", viewFetchXml: f.accountView.replace('entity name="account"', 'entity name="contact"') })).toThrow();
    expect(() => buildViewFilter(f.customDefaultFilter, { table: "account", viewFetchXml: f.accountView.replace("<fetch ", '<fetch aggregate="true" ') })).toThrow(/totals/);
  });
});

describe("viewer pages", () => {
  const online = "https://org.crm3.dynamics.com/crmreports/viewer/viewer.aspx?action=run&id=%7bx%7d";
  const onPrem = "https://crm.contoso.local/Contoso/crmreports/viewer/viewer.aspx?action=run&id=%7bx%7d";
  it("reads the run form, signature included, and where to post it", () => {
    const { action, body } = readRunForm(f.viewerPage, online);
    expect(action).toBe("https://org.crm3.dynamics.com/CRMReports/rsviewer/reportviewer.aspx");
    expect(body.get("signatureid")).toBe("11111111-2222-3333-4444-555555555555");
    expect(body.get("reportName")).toBe("Account Summary");
    expect([...body.keys()]).toContain("CRM_Filter");
  });
  it("posts on-premises to the form's own action under /<org>", () => {
    const page = f.viewerPage.replace('action="/CRMReports/', 'action="/Contoso/CRMReports/');
    expect(readRunForm(page, onPrem).action).toBe("https://crm.contoso.local/Contoso/CRMReports/rsviewer/reportviewer.aspx");
  });
  it("reports Dynamics' own error message", () => {
    expect(serverError(f.errorRedirect)).toBe("The report query contains invalid FetchXML. Contact your Microsoft Dynamics 365 administrator. (rsProcessingAborted)");
    expect(serverError(f.unexpectedError)).toBe("Unexpected Error");
    expect(serverError(f.reportViewerPage)).toBeNull();
    expect(() => readRunForm(f.errorRedirect, online)).toThrow(/invalid FetchXML/);
    expect(() => exportUrl(f.unexpectedError, online)).toThrow(/Unexpected Error/);
  });
  it("passes on a failure page's own text when it has no Dynamics message", () => {
    const page = "<html><head><title>Report</title><script>var x = 1;</script></head><body><h1>The report cannot be displayed.</h1>\n<p>Contact your administrator.</p></body></html>";
    expect(failureText(page)).toBe("The report cannot be displayed. Contact your administrator.");
    expect(() => exportUrl(page, online)).toThrow("The report cannot be displayed. Contact your administrator.");
    expect(failureText(f.errorRedirect)).toMatch(/^The report query contains invalid FetchXML/);
  });
  it("resolves the export address against the reply, at the host root on-premises", () => {
    const reply = "https://crm.contoso.local/Contoso/CRMReports/rsviewer/reportviewer.aspx";
    const url = exportUrl(f.reportViewerPage, reply, "PDF");
    expect(url.startsWith("https://crm.contoso.local/Reserved.ReportViewerWebControl.axd?ReportSession=")).toBe(true);
    expect(url.endsWith("&Format=PDF")).toBe(true);
  });
  it("posts the viewer form back to its relative action", () => {
    const reply = "https://crm.contoso.local/Contoso/CRMReports/rsviewer/reportviewer.aspx";
    expect(formAction(parseHtml(f.reportViewerPage), reply)).toBe("https://crm.contoso.local/Contoso/CRMReports/rsviewer/reportviewer.aspx");
  });
  it("refuses an address on another site, however it is spelled", () => {
    for (const u of ["https://evil.example/x?Format=", "\\/\\/evil.example/x?Format=", "/\\\\evil.example/x?Format=", "/\\t/evil.example/x"]) {
      expect(() => exportUrl(`{"ExportUrlBase":"${u}"}`, online)).toThrow(/another site/);
    }
    const page = f.viewerPage.replace('action="/CRMReports/', 'action="https://evil.example/');
    expect(() => readRunForm(page, online)).toThrow(/another site/);
  });
});

describe("parameters", () => {
  const doc = parseHtml(f.reportViewerPage);
  it("reads each parameter with its label and current value", () => {
    const params = readParameters(doc);
    expect(params.map((p) => p.label)).toEqual(["Greeting", "Note", "As of", "Shout"]);
    expect(params[0].inputs[0]).toMatchObject({ kind: "select", value: "1" });
    expect(params[0].inputs[0].options.map((o) => o.text)).toEqual(["<Select a Value>", "Hello", "Bonjour"]);
    expect(params[1].inputs[0]).toMatchObject({ kind: "text", value: "none" });
    expect(params[2].inputs[0]).toMatchObject({ kind: "text", value: "1/1/2026" });
    expect(params[3].inputs.map((i) => [i.kind, i.value, i.checked, i.label])).toEqual([["radio", "rbTrue", false, "True"], ["radio", "rbFalse", true, "False"]]);
  });
  it("posts disabled controls back with the new values and presses View Report", () => {
    const body = postbackBody(doc, {
      "reportViewer$ctl08$ctl04$ddValue": "2",
      "reportViewer$ctl08$ctl06$txtValue": "from runner",
      "reportViewer$ctl08$ctl08$txtValue": "12/17/2026",
      "reportViewer$ctl08$ctl10$reportViewer_ctl08_ctl10": "rbTrue",
    });
    expect(body.get("reportViewer$ctl08$ctl04$ddValue")).toBe("2");
    expect(body.get("reportViewer$ctl08$ctl06$txtValue")).toBe("from runner");
    expect(body.get("reportViewer$ctl08$ctl08$txtValue")).toBe("12/17/2026");
    expect(body.getAll("reportViewer$ctl08$ctl10$reportViewer_ctl08_ctl10")).toEqual(["rbTrue"]);
    expect(body.get("reportViewer$ctl08$ctl00")).toBe("View Report");
    expect(body.get("__VIEWSTATE")).toBe("VIEWSTATE");
    expect(body.get("reportViewer$ctl09$ctl02$ctl00")).toBe("100");
    expect(body.get("__EVENTTARGET")).toBe("");
  });
  it("keeps current values when nothing changes", () => {
    const body = postbackBody(doc);
    expect(body.get("reportViewer$ctl08$ctl04$ddValue")).toBe("1");
    expect(body.getAll("reportViewer$ctl08$ctl10$reportViewer_ctl08_ctl10")).toEqual(["rbFalse"]);
  });
  it("handles a dependent parameter's auto postback and the null box", () => {
    const d = parseHtml(f.cascadingPage);
    const params = readParameters(d);
    expect(params[0].inputs[0].postBack).toBe("reportViewer$ctl08$ctl04$ddValue");
    expect(params[1].inputs.map((i) => i.kind)).toEqual(["text", "checkbox"]);
    expect(params[1].inputs[1]).toMatchObject({ checked: true, label: "NULL", role: "null" });
    const body = postbackBody(d, { "reportViewer$ctl08$ctl04$ddValue": "2", "reportViewer$ctl08$ctl06$cbNull": false }, "reportViewer$ctl08$ctl04$ddValue");
    expect(body.get("__EVENTTARGET")).toBe("reportViewer$ctl08$ctl04$ddValue");
    expect(body.has("reportViewer$ctl08$ctl06$cbNull")).toBe(false);
    expect(body.has("other$button")).toBe(false);
    expect(viewReportButton(d)).toBeNull();
  });
  it("marks Select All in a multi-value list and skips the read-only summary", () => {
    const [owners] = readParameters(parseHtml(f.multiValuePage));
    expect(owners.label).toBe("Owners");
    expect(owners.inputs.map((i) => [i.label, i.checked, i.role ?? null])).toEqual([["(Select All)", false, "all"], ["Alice", true, null], ["Bob", false, null]]);
    const body = postbackBody(parseHtml(f.multiValuePage), { "reportViewer$ctl08$ctl04$divDropDown$ctl02": true });
    expect(body.has("reportViewer$ctl08$ctl04$divDropDown$ctl01")).toBe(true);
    expect(body.has("reportViewer$ctl08$ctl04$divDropDown$ctl02")).toBe(true);
    expect(body.get("reportViewer$ctl08$ctl04$txtValue")).toBe("Alice");
  });
});

describe("files", () => {
  it("names files after the report", () => {
    expect(fileName('Account: "Summary"/2026', "PDF")).toBe("Account Summary 2026.pdf");
    expect(fileName("", "EXCELOPENXML")).toBe("report.xlsx");
  });
  it("tells a file from an error page", () => {
    const enc = (s) => new TextEncoder().encode(s);
    expect(looksLike("PDF", enc("%PDF-1.7"))).toBe(true);
    expect(looksLike("PDF", enc("<!DOCTYPE"))).toBe(false);
    expect(looksLike("WORDOPENXML", enc("PK\u0003\u0004"))).toBe(true);
    expect(looksLike("EXCELOPENXML", enc("<html"))).toBe(false);
  });
});
