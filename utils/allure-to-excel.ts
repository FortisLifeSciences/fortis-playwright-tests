
import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';

interface AllureLabel {
  name: string;
  value: string;
}

interface AllureResult {
  name?: string;
  fullName?: string;
  status?: string;
  start?: number;
  stop?: number;
  labels?: AllureLabel[];
  statusDetails?: {
    message?: string;
    trace?: string;
  };
}

async function generateExcelReport() {
  const resultsDir = path.resolve('allure-results');
  const reportsDir = path.resolve('reports');

if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

const outputFile = path.join(
  reportsDir,
  'Playwright_Execution_Report.xlsx'
);

  if (!fs.existsSync(resultsDir)) {
    throw new Error('allure-results folder not found');
  }

  const files = fs.readdirSync(resultsDir)
    .filter(file => file.endsWith('-result.json'));

  const workbook = new ExcelJS.Workbook();

  const summarySheet = workbook.addWorksheet('Execution Summary');
  const detailSheet = workbook.addWorksheet('Detailed Test Results');

  const results: any[] = [];

  for (const file of files) {
    const filePath = path.join(resultsDir, file);

    try {
      const data: AllureResult = JSON.parse(
        fs.readFileSync(filePath, 'utf-8')
      );

      const labels = Object.fromEntries(
        (data.labels || []).map(label => [
          label.name,
          label.value
        ])
      );

      const duration =
        data.start && data.stop
          ? Number(((data.stop - data.start) / 1000).toFixed(2))
          : 0;

      results.push({
        module:
          labels.parentSuite ||
          labels.suite ||
          labels.epic ||
          'Unassigned',

        testcase: data.name || 'Unknown',
        fullName: data.fullName || '',
        status: (data.status || 'unknown').toUpperCase(),
        duration,
        feature: labels.feature || '',
        story: labels.story || '',
        severity: labels.severity || '',
        failureReason: data.statusDetails?.message || '',
        errorDetails: data.statusDetails?.trace || ''
      });

    } catch (error) {
      console.error(`Unable to read ${file}:`, error);
    }
  }

  if (results.length === 0) {
    throw new Error('No valid Allure test results found');
  }

  const counts = {
    PASSED: 0,
    FAILED: 0,
    BROKEN: 0,
    SKIPPED: 0,
    OTHER: 0
  };

  results.forEach(result => {
    if (result.status in counts && result.status !== 'OTHER') {
      counts[result.status as keyof typeof counts]++;
    } else {
      counts.OTHER++;
    }
  });

  // Execution Summary
  summarySheet.addRows([
    ['PLAYWRIGHT AUTOMATION EXECUTION REPORT'],
    ['Execution Date', new Date().toLocaleString()],
    [],
    ['Metric', 'Count'],
    ['Total Test Cases', results.length],
    ['Passed', counts.PASSED],
    ['Failed', counts.FAILED],
    ['Broken', counts.BROKEN],
    ['Skipped', counts.SKIPPED],
    ['Other', counts.OTHER],
    [
      'Pass Percentage',
      `${((counts.PASSED / results.length) * 100).toFixed(2)}%`
    ]
  ]);

  // Detailed Results
  detailSheet.columns = [
    { header: 'Module', key: 'module', width: 25 },
    { header: 'Test Case', key: 'testcase', width: 40 },
    { header: 'Full Test Name', key: 'fullName', width: 45 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Duration (Seconds)', key: 'duration', width: 20 },
    { header: 'Feature', key: 'feature', width: 25 },
    { header: 'Story', key: 'story', width: 25 },
    { header: 'Severity', key: 'severity', width: 15 },
    { header: 'Failure Reason', key: 'failureReason', width: 50 },
    { header: 'Error Details', key: 'errorDetails', width: 60 }
  ];

  results.forEach(result => detailSheet.addRow(result));

  // Formatting
  [summarySheet, detailSheet].forEach(sheet => {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = {
      from: 'A1',
      to: `${sheet.getColumn(sheet.columnCount).letter}1`
    };

    sheet.getRow(1).font = {
      bold: true,
      color: { argb: 'FFFFFFFF' }
    };

    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F4E78' }
    };
  });

  // Highlight testcase status
  detailSheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const status = row.getCell(4).value;

    if (status === 'PASSED') {
      row.getCell(4).font = {
        color: { argb: 'FF008000' },
        bold: true
      };
    } else if (status === 'FAILED' || status === 'BROKEN') {
      row.getCell(4).font = {
        color: { argb: 'FFFF0000' },
        bold: true
      };
    }
  });

  await workbook.xlsx.writeFile(outputFile);

  console.log('Excel report generated:', outputFile);
  console.log('Total testcases:', results.length);
}

generateExcelReport().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
