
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
  historyId?: string;
  status?: string;
  start?: number;
  stop?: number;
  labels?: AllureLabel[];
  statusDetails?: {
    message?: string;
    trace?: string;
  };
}

interface TestRecord {
  module: string;
  testcase: string;
  fullName: string;
  status: string;
  duration: number;
  attempts: number;
  feature: string;
  story: string;
  severity: string;
  failureReason: string;
  errorDetails: string;
  project: string;
  start: number;
  stop: number;
}

async function generateExcelReport() {
  const resultsDir = path.resolve('allure-results');
  const reportsDir = path.resolve('reports');

  if (!fs.existsSync(resultsDir)) {
    throw new Error('allure-results folder not found');
  }

  fs.mkdirSync(reportsDir, { recursive: true });

  const outputFile = path.join(
    reportsDir,
    'Playwright_Execution_Report.xlsx'
  );

  const files = fs.readdirSync(resultsDir)
    .filter(file => file.endsWith('-result.json'));

  const groupedResults = new Map<string, TestRecord[]>();

  for (const file of files) {
    try {
      const filePath = path.join(resultsDir, file);
      const data: AllureResult = JSON.parse(
        fs.readFileSync(filePath, 'utf-8')
      );

      const labels = Object.fromEntries(
        (data.labels || []).map(label => [
          label.name,
          label.value
        ])
      );

      const project = labels.project || '';

      // historyId normally stays the same across retry attempts.
      // The project suffix keeps separate browser projects distinct.
      const identity = data.historyId
        ? `${data.historyId}::${project}`
        : `${data.fullName || data.name || file}::${project}::${labels.parentSuite || labels.suite || ''}`;

      const duration =
        data.start && data.stop
          ? Number(((data.stop - data.start) / 1000).toFixed(2))
          : 0;

      const record: TestRecord = {
        module:
          labels.parentSuite ||
          labels.suite ||
          labels.epic ||
          'Unassigned',

        testcase: data.name || 'Unknown',
        fullName: data.fullName || '',
        status: (data.status || 'unknown').toUpperCase(),
        duration,
        attempts: 1,
        feature: labels.feature || '',
        story: labels.story || '',
        severity: labels.severity || '',
        failureReason: data.statusDetails?.message || '',
        errorDetails: data.statusDetails?.trace || '',
        project,
        start: data.start || 0,
        stop: data.stop || data.start || 0
      };

      if (!groupedResults.has(identity)) {
        groupedResults.set(identity, []);
      }

      groupedResults.get(identity)!.push(record);

    } catch (error) {
      console.error(`Unable to read ${file}:`, error);
    }
  }

  // Select the latest attempt for each logical test case.
  const results: TestRecord[] = [];

  for (const attempts of groupedResults.values()) {
    attempts.sort((a, b) => {
      return (a.stop || a.start) - (b.stop || b.start);
    });

    const finalAttempt = attempts[attempts.length - 1];

    results.push({
      ...finalAttempt,
      attempts: attempts.length
    });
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

  const workbook = new ExcelJS.Workbook();

  const summarySheet = workbook.addWorksheet('Execution Summary');
  const detailSheet = workbook.addWorksheet('Detailed Test Results');

  // Execution Summary
  summarySheet.addRows([
    ['PLAYWRIGHT AUTOMATION EXECUTION REPORT'],
    ['Execution Date', new Date().toLocaleString()],
    [],
    ['Metric', 'Count'],
    ['Total Unique Test Cases', results.length],
    ['Passed', counts.PASSED],
    ['Failed', counts.FAILED],
    ['Broken', counts.BROKEN],
    ['Skipped', counts.SKIPPED],
    ['Other', counts.OTHER],
    [
      'Pass Percentage',
      `${((counts.PASSED / results.length) * 100).toFixed(2)}%`
    ],
    [
      'Total Result JSON Files',
      files.length
    ]
  ]);

  // Detailed Test Results
  detailSheet.columns = [
    { header: 'Module', key: 'module', width: 25 },
    { header: 'Test Case', key: 'testcase', width: 40 },
    { header: 'Full Test Name', key: 'fullName', width: 45 },
    { header: 'Project', key: 'project', width: 20 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Attempts', key: 'attempts', width: 12 },
    { header: 'Duration (Seconds)', key: 'duration', width: 20 },
    { header: 'Feature', key: 'feature', width: 25 },
    { header: 'Story', key: 'story', width: 25 },
    { header: 'Severity', key: 'severity', width: 15 },
    { header: 'Failure Reason', key: 'failureReason', width: 50 },
    { header: 'Error Details', key: 'errorDetails', width: 60 }
  ];

  results.forEach(result => {
    detailSheet.addRow(result);
  });

  // Formatting
  const header = detailSheet.getRow(1);
  header.font = {
    bold: true,
    color: { argb: 'FFFFFFFF' }
  };
  header.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F4E78' }
  };

  detailSheet.views = [{ state: 'frozen', ySplit: 1 }];
  detailSheet.autoFilter = {
    from: 'A1',
    to: `${detailSheet.getColumn(detailSheet.columnCount).letter}1`
  };

  summarySheet.getRow(1).font = {
    bold: true,
    size: 14
  };

  summarySheet.getRow(4).font = {
    bold: true,
    color: { argb: 'FFFFFFFF' }
  };

  summarySheet.getRow(4).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F4E78' }
  };

  summarySheet.getColumn(1).width = 32;
  summarySheet.getColumn(2).width = 25;

  // Highlight testcase status
  detailSheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const status = row.getCell(5).value;

    if (status === 'PASSED') {
      row.getCell(5).font = {
        color: { argb: 'FF008000' },
        bold: true
      };
    } else if (status === 'FAILED' || status === 'BROKEN') {
      row.getCell(5).font = {
        color: { argb: 'FFFF0000' },
        bold: true
      };
    }
  });

  await workbook.xlsx.writeFile(outputFile);

  console.log('Excel report generated:', outputFile);
  console.log('Total result JSON files:', files.length);
  console.log('Unique test cases:', results.length);
}

generateExcelReport().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
