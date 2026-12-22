# SSRS Report Runner for Dynamics 365

Run your Dynamics 365 SSRS reports from a side pane on forms and grids, in Chrome and Edge without XSLT. One solution for Dataverse online and Dynamics 365 Customer Engagement (on-premises) 9.1.

![An account form with the Run report pane open: This account chosen under Run on, the report’s parameters as form controls, PDF as the format, and a Run report button](docs/pane-parameters.png)

## Why

Chrome 158 and Edge 159 removed XSLT from the browser. The Dynamics 365 report viewer uses it, so reports open on a blank page with only **File** and **Help**. The **XSLTEnabled** browser policy turns it back on until Chrome 176 (17 August 2027). Microsoft has said the legacy report viewer won’t be updated (Message Center MC1592704, December 2026).

The reports themselves still work on the server. This solution runs them without the viewer page: it asks the server for the report, shows the report’s own parameters as plain form controls, and shows the PDF with the browser’s PDF viewer, or downloads Excel or Word.

## What you get

- **Run report** on every table’s form, grid and subgrid, shown only where that table has reports.
- Online it opens a side pane. On 9.1 it opens a dialog on the right in a Unified Interface app, or a pop-up window in the legacy web client.
- A pane that lists the reports set up for the table (the same ones as the built-in **Run Report** menu) and runs one on:
  - this record (form), the selected rows, or all rows in the current view (grid);
  - or the report’s own default filter.
- The report’s parameters, with the values and choices the server gives, including dependent parameters.
- PDF in the pane, Excel and Word as downloads.
- A **Reports** page (`brc_/reportrunner/runner.html` on its own) for reports in the Reports area, with a search box.

The pane lists the table’s reports:

![The Run report pane on an account form, with a Find a report box and two reports listed below it](docs/pane-reports.png)

The finished report opens in the pane:

![The finished report as a PDF in the pane, with Download and Open in new tab buttons above it](docs/pane-pdf.png)

No tables, no plug-ins, no security roles, nothing stored. It runs as the signed-in user, so people see and run exactly the reports Dataverse already lets them read.

## Important: unsupported endpoints

There is no supported API for running SSRS reports in Dynamics 365 from the browser. This solution calls the same server pages the legacy report viewer calls (`/crmreports/viewer/viewer.aspx` and `/CRMReports/rsviewer/reportviewer.aspx`), from your own browser session. Microsoft doesn’t document or support them and may change or remove them, most likely when the report viewer is retired. Treat this as a bridge while you move reports elsewhere, not a permanent home for them.

## Install

1. Download `ReportRunner_managed.zip` from the [latest release](https://github.com/bracecast-io/ssrs-report-runner/releases).
2. Online: in [Power Apps](https://make.powerapps.com), choose your environment, then **Solutions** > **Import solution**, and import it. On-premises 9.1: **Settings** > **Solutions** > **Import**.
3. Open a record or a view of a table that has reports: **Run report** is on the command bar. It can take a few minutes, and a browser refresh, to appear.

### Add the Reports page to an app (optional)

In the app designer, **Add page** > **Web resource**, choose `brc_/reportrunner/runner.html`, and give it a title such as “Reports”.

## Limits

- **Sub-reports online.** Online, a built-in report that draws its body from a sub-report (for example **Account Summary**) showed “Subreport could not be shown” in our tests. On 9.1 the same report’s sub-report renders.
- **FetchXML reports on 9.1** are expected to work but not yet verified: on the one 9.1 server we tried, they failed in the built-in viewer too. They need Dynamics 365 Reporting Extensions installed and on the same update as the server. SQL-based reports are confirmed on 9.1. If you run FetchXML reports on-premises, please [open an issue](https://github.com/bracecast-io/ssrs-report-runner/issues) with what you see, working or not. When a report fails, the pane shows the server’s own message.
- **The first report after a quiet spell** can take up to a minute on-premises while Reporting Services wakes up; the pane says so.
- **CSV** isn’t offered: the viewer answers it with an error page.
- **Filter editor.** There is no Advanced Find-style editor for a report’s default filter. Run on records or a view instead.
- **Drill-through** links inside a report aren’t followed.
- **Multi-value parameters** that other parameters depend on don’t refresh those parameters.

## Develop

```
npm ci
npm test                       # unit tests for src/reports.js
pwsh ./scripts/pack.ps1        # out/ReportRunner.zip and ReportRunner_managed.zip, needs the Power Platform CLI
```

`test/harness.html` runs the pane in a plain browser with a fake context and recorded server pages: serve the repository folder (for example `npx http-server -a 127.0.0.1 -p 5177 .`) and open `/test/harness.html?mode=grid` (or `form`, `reports`; add `&org=/Contoso` to act like an on-premises org).

The solution is packed with version 9.1 metadata so the same zip imports on 9.1 and online. Keep it to web resources and the Application Ribbon.

`samples/parameter-test.rdl` is a small custom FetchXML report with a list, text, date and yes/no parameter, for testing.

## Licence

MIT. Made by [Bracecast](https://bracecast.io).
