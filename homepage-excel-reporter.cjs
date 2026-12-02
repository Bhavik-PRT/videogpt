const Excel = require('exceljs');
const { rename, rm } = require('node:fs/promises');
const path = require('node:path');
const { stripVTControlCharacters } = require('node:util');

const cases = [
  ['HP-01', 'Homepage loads', 'Smoke / UI', 'Open the homepage in a fresh browser session.', 'The response succeeds and the hero heading and Try it Free text are visible.'],
  ['HP-02', 'Try it Free', 'Functional / Navigation', 'Click Try it Free in the hero.', 'An HTTP(S) destination opens with visible content and matches the approved URL when configured.'],
  ['HP-03', 'Header navigation', 'Functional / Navigation', 'Click Features, Testimonials, and Pricing in the header.', 'Each corresponding section heading comes into view.'],
  ['HP-04', 'Music Videos', 'Functional / Navigation', 'Click Music Videos in the header.', 'The music video generator route opens and its heading is visible.'],
  ['HP-05', 'FAQ interaction', 'Functional / UI', 'Click What is VideoGPT? to expand it, then click it again.', 'The expected answer appears after the first click and is hidden after the second.'],
  ['HP-06', 'Mobile homepage', 'Responsive / Functional', 'Emulate Pixel 7, check the hero and CTA actionability, open the menu, and select Pricing.', 'The hero remains usable, Pricing comes into view, and horizontal overflow is at most 1 px.'],
  ['HP-07', 'Pricing plans', 'Functional / UI', 'Select Free, Weekly, and Yearly.', 'The active card shows the free allowance or the selected billing period.'],
  ['HP-08', 'Ambassador entry', 'Functional / Navigation', 'Open Become Ambassador and click each Apply Now control separately.', 'Both controls open the application destination with visible content.'],
  ['HP-09', 'Footer links', 'Functional / Links', 'Check the Support email address and open Terms, Privacy, and Step By Step Guide.', 'The mailto address matches and the three web links open their expected destinations.'],
  ['HP-10', 'Blog article', 'Functional / Navigation', 'Open the selected music-library article from the homepage blog.', 'The article URL opens and its H1 matches the selected title.'],
];

function summarizeError(error) {
  const lines = stripVTControlCharacters(error.message || error.value || 'Test failed without an error message.')
    .split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const useful = lines.filter((line, index) => index === 0 || /^(Locator|Expected|Received|Timeout)\b/.test(line));
  return useful.slice(0, 5).join('\n');
}

function execution(test, expected) {
  const result = test?.results.at(-1);
  if (!result) return { status: 'Not run', actual: 'This case was outside the selected run.' };
  const labels = { passed: 'Pass', failed: 'Fail', timedOut: 'Timed out', interrupted: 'Interrupted', skipped: 'Skipped' };
  const errors = [...new Set(result.errors.map(summarizeError))];
  const steps = result.steps.filter((step) => step.category === 'test.step');
  const details = steps.map((step) => step.title + (step.error ? ' failed' : ' passed'));
  if (result.status === 'passed') {
    return {
      status: test.outcome() === 'flaky' ? 'Flaky' : 'Pass',
      actual: ['Verified: ' + expected, ...details].join('\n'),
      seconds: result.duration / 1000,
    };
  }
  return {
    status: labels[result.status],
    actual: [...details, ...errors].join('\n') || 'Playwright reported ' + labels[result.status].toLowerCase() + '.',
    seconds: result.duration / 1000,
  };
}

class HomepageExcelReporter {
  onBegin(config, suite) {
    this.started = new Date();
    this.tests = new Map(suite.allTests().map((test) => [test.title.match(/^HP-\d{2}\b/)?.[0], test]));
  }

  async onEnd() {
    if (!cases.some(([id]) => this.tests.has(id))) return;

    const workbook = new Excel.Workbook();
    const sheet = workbook.addWorksheet('Homepage Results', { views: [{ state: 'frozen', ySplit: 5 }] });
    const results = cases.map(([id, , , , expected]) => execution(this.tests.get(id), expected));
    const counts = Object.fromEntries(['Pass', 'Fail', 'Timed out', 'Skipped', 'Interrupted', 'Flaky', 'Not run']
      .map((status) => [status, results.filter((item) => item.status === status).length]));
    const summary = Object.entries(counts).filter(([, count]) => count).map(([status, count]) => count + ' ' + status).join(' | ');
    const runTime = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'medium',
    }).format(this.started);

    for (const [row, value] of [
      [1, 'VideoGPT homepage test results'],
      [2, 'Run started ' + runTime + ' ET | ' + summary],
      [3, { text: 'Open Playwright HTML report', hyperlink: 'playwright-report/index.html' }],
      [4, 'Actual results are Playwright observations. Confirm expected behavior before filing a product defect.'],
    ]) {
      sheet.mergeCells(row, 1, row, 8);
      sheet.getCell(row, 1).value = value;
      sheet.getRow(row).height = 24;
    }
    sheet.getCell('A3').font = { color: { argb: 'FF0563C1' }, underline: true };
    sheet.getRow(5).values = ['Case ID', 'Test case', 'Type', 'Steps', 'Expected result', 'Status', 'Actual result', 'Seconds'];
    sheet.autoFilter = 'A5:H15';
    [12, 24, 24, 45, 47, 15, 65, 12].forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
    for (const rowNumber of [1, 5]) {
      const row = sheet.getRow(rowNumber);
      row.height = 26;
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17365D' } };
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      });
    }
    cases.forEach((testCase, index) => {
      const { status, actual, seconds } = results[index];
      const row = sheet.addRow([...testCase, status, actual, seconds]);
      row.alignment = { vertical: 'middle', wrapText: true };
      row.height = Math.min(180, Math.max(60, 16 * actual.split('\n').reduce((count, line) => count + Math.max(1, Math.ceil(line.length / 58)), 0) + 14));
      const color = { Pass: 'FFDDF0E0', Fail: 'FFFCE3E3', 'Not run': 'FFE9EDF1' }[status] || 'FFFFE9BB';
      row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
      row.getCell(6).font = { bold: true };
      row.getCell(8).numFmt = '0.00';
    });

    const destination = path.resolve(__dirname, 'VideoGPT-Homepage-Run.xlsx');
    const temporary = destination + '.' + process.pid + '.tmp';
    try {
      await workbook.xlsx.writeFile(temporary);
      await rename(temporary, destination);
      console.log('Excel test results: ' + destination);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => {});
      console.error('Could not update the Excel report. Close it in Excel and rerun the tests. ' + error.message);
      return { status: 'failed' };
    }
  }

  printsToStdio() {
    return false;
  }
}

module.exports = HomepageExcelReporter;
