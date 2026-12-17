# Packs the solution: copies src/ into the unpacked solution's web resources and runs pac solution pack.
# Output: out/ReportRunner.zip and out/ReportRunner_managed.zip, both with 9.1 headers so they import on CE 9.1 and online.
# (A zip exported from an online org says 9.2 and a 9.1 server refuses it: release these, not an export.)
# Needs the Power Platform CLI (pac). Touches no environment.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$web = Join-Path $root "solution/WebResources/brc_/reportrunner"
foreach ($file in "runner.html", "runner.js", "reports.js", "command.js") {
  Copy-Item (Join-Path $root "src/$file") (Join-Path $web $file) -Force
}
# CI's microsoft/powerplatform-actions/actions-install sets this path instead of adding pac to PATH.
$pac = if ($env:POWERPLATFORMTOOLS_PACPATH) { $env:POWERPLATFORMTOOLS_PACPATH } else { "pac" }
# A 9.1 server refuses a package marked generatedBy="CrmLive" (error 8004806b, "generated on Microsoft
# Dynamics 365 (online)"); online accepts "OnPremise". An online export says CrmLive: don't copy its header back in.
if ((Get-Content (Join-Path $root "solution/Other/Solution.xml") -Raw) -notmatch 'generatedBy="OnPremise"') {
  throw 'solution/Other/Solution.xml must say generatedBy="OnPremise", or CE 9.1 refuses the zip.'
}
$out = Join-Path $root "out"
New-Item -ItemType Directory -Force $out | Out-Null
& $pac solution pack --folder (Join-Path $root "solution") --zipfile (Join-Path $out "ReportRunner.zip") --packagetype Unmanaged
if ($LASTEXITCODE) { throw "pac solution pack failed" }
& $pac solution pack --folder (Join-Path $root "solution") --zipfile (Join-Path $out "ReportRunner_managed.zip") --packagetype Managed
if ($LASTEXITCODE) { throw "pac solution pack (managed) failed" }
