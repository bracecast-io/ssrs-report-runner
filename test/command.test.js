// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(__dirname, "../src/command.js"), "utf8");

function load(Xrm) {
  window.Xrm = Xrm;
  delete window.ReportRunner;
  new Function(source)(); // a classic script, as the ribbon loads it
  return window.ReportRunner;
}

const form = { data: { entity: { getId: () => "{3EFAC0F3-5BDD-F111-84E7-7CED8D04E0A0}", getEntityName: () => "account" } } };
const stored = (key) => JSON.parse(sessionStorage.getItem(key));

beforeEach(() => sessionStorage.clear());

describe("openRunner", () => {
  it("online: opens a side pane and passes only a storage key", async () => {
    const navigate = vi.fn(() => Promise.resolve());
    const pane = { select: vi.fn(), navigate };
    const sidePanes = { getPane: () => null, createPane: vi.fn(() => Promise.resolve(pane)) };
    const RR = load({ App: { sidePanes }, Navigation: { navigateTo: vi.fn() } });
    await RR.openGrid({ getFetchXml: () => '<fetch><entity name="account"/></fetch>' }, ["{4EFAC0F3-5BDD-F111-84E7-7CED8D04E0A0}"], "account");
    expect(sidePanes.createPane).toHaveBeenCalledWith(expect.objectContaining({ paneId: "brc_reportrunner", title: "Run report" }));
    const page = navigate.mock.calls[0][0];
    expect(page).toMatchObject({ pageType: "webresource", webresourceName: "brc_/reportrunner/runner.html" });
    expect(page.data).toMatch(/^brc-rr:[a-z0-9]{8,40}$/);
    expect(stored(page.data)).toEqual({ mode: "grid", table: "account", ids: ["4efac0f3-5bdd-f111-84e7-7ced8d04e0a0"], viewFetchXml: '<fetch><entity name="account"/></fetch>' });
  });

  it("on-premises Unified Interface: a side dialog with no title", async () => {
    const navigateTo = vi.fn(() => Promise.resolve());
    const RR = load({ Navigation: { navigateTo, openWebResource: vi.fn() } });
    await RR.openForm(form);
    const [page, options] = navigateTo.mock.calls[0];
    expect(options).toEqual({ target: 2, position: 2, width: { value: 480, unit: "px" } });
    expect(options.title).toBeUndefined();
    expect(stored(page.data)).toEqual({ mode: "form", table: "account", ids: ["3efac0f3-5bdd-f111-84e7-7ced8d04e0a0"] });
  });

  it("on-premises legacy web client: a pop-up when navigateTo is missing or refuses", async () => {
    const openWebResource = vi.fn();
    let RR = load({ Navigation: { openWebResource } });
    await RR.openForm(form);
    expect(openWebResource).toHaveBeenCalledWith("brc_/reportrunner/runner.html", expect.objectContaining({ openInNewWindow: true }), expect.stringMatching(/^brc-rr:/));

    openWebResource.mockClear();
    RR = load({ Navigation: { navigateTo: () => { throw new Error("not here"); }, openWebResource } });
    await RR.openForm(form);
    expect(openWebResource).toHaveBeenCalledTimes(1);

    openWebResource.mockClear();
    RR = load({ Navigation: { navigateTo: () => Promise.reject(new Error("no")), openWebResource } });
    await RR.openForm(form);
    expect(openWebResource).toHaveBeenCalledTimes(1);
  });

  it("asks to save a new record first", async () => {
    const openAlertDialog = vi.fn();
    const RR = load({ Navigation: { openAlertDialog, navigateTo: vi.fn() } });
    await RR.openForm({ data: { entity: { getId: () => "", getEntityName: () => "account" } } });
    expect(openAlertDialog).toHaveBeenCalled();
  });
});

describe("hasReports", () => {
  it("asks once per table and place, and shows the command when in doubt", async () => {
    const retrieveMultipleRecords = vi.fn(() => Promise.resolve({ entities: [] }));
    const RR = load({ Utility: { getEntityMetadata: () => Promise.resolve({ ObjectTypeCode: 1 }) }, WebApi: { retrieveMultipleRecords } });
    expect(await RR.hasReports("account", 2)).toBe(false);
    expect(await RR.hasReports("account", 2)).toBe(false);
    expect(retrieveMultipleRecords).toHaveBeenCalledTimes(1);
    expect(decodeURIComponent(retrieveMultipleRecords.mock.calls[0][1])).toContain("value='1'");

    const failing = load({ Utility: { getEntityMetadata: () => Promise.reject(new Error("x")) }, WebApi: { retrieveMultipleRecords } });
    expect(await failing.hasReports("contact", 3)).toBe(true);
  });
});
