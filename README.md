# VideoGPT homepage automation

The suite runs HP-01 through HP-10 against https://videogpt.io/ using desktop Chromium and Pixel 7 emulation for HP-06.

## Run locally

Requires Node.js 22 or newer. The commands below are for Windows PowerShell. From the extracted project folder, run:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd test
npm.cmd run report
```

Set PLAYWRIGHT_CHANNEL=chrome to use installed Google Chrome. Override VIDEOGPT_BASE_URL for another deployment. Set VIDEOGPT_TRY_FREE_URL and VIDEOGPT_AMBASSADOR_URL to the approved destinations to enforce exact destination prefixes. Without the overrides, both tests still require the click to open a new HTTP(S) destination.

HP-09 checks the Support mailto address without launching a mail client. The ambassador checks stop at the application entry point.

## Daily reports

The included GitHub Actions workflow runs on manual dispatch and daily at 13:15 UTC (8:15 a.m. EST or 9:15 a.m. EDT) after it is added at the root of a repository's default branch. Open the repository's Actions tab, select a run, and download its videogpt-homepage-report artifact. Extract the archive before opening the workbook or HTML report. Failed cases include a screenshot and Playwright trace. Report delivery to email or another channel requires a configured destination.

## Excel run results

Each Playwright run updates VideoGPT-Homepage-Run.xlsx. The sheet lists all ten cases and shows Not run for any cases excluded by a filter. Use the link in the workbook to open the matching local HTML report. Keep the workbook next to the playwright-report folder. Close the workbook in Excel before running tests so Playwright can replace it. GitHub Actions includes the workbook in the report artifact.
