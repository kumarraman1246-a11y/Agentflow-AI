import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
  TestResult,
} from "@playwright/test/reporter";

interface TestExecutionRecord {
  tcId: string;
  moduleName: string;
  testScenario: string;
  testSteps: string;
  testData: string;
  expectedOutput: string;
  actualOutput: string;
  status: "PASSED" | "FAILED" | "SKIPPED";
  browser: string;
  durationMs: number;
  screenshotPath: string;
  executedAt: string;
}

interface BugRecord {
  bugId: string;
  tcId: string;
  severity: "Critical" | "High" | "Medium";
  status: string;
  browser: string;
  moduleName: string;
  testScenario: string;
  testSteps: string;
  testData: string;
  expectedOutput: string;
  actualOutput: string;
  location: string;
  stackTrace: string;
  screenshotPath: string;
  timestamp: string;
}

function stripAnsi(input: string): string {
  return input.replace(
    // eslint-disable-next-line no-control-regex
    /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><~]/g,
    "",
  );
}

function inferSeverity(status: string, message: string): "Critical" | "High" | "Medium" {
  const lower = message.toLowerCase();
  if (
    status === "timedOut" ||
    lower.includes("500") ||
    lower.includes("internal server error") ||
    lower.includes("uncaught") ||
    lower.includes("unhandled")
  ) {
    return "Critical";
  }
  if (status === "failed" || status === "interrupted") {
    return "High";
  }
  return "Medium";
}

function getAnnotation(test: TestCase, type: string): string | undefined {
  return test.annotations.find((a) => a.type === type)?.description;
}

function formatModuleName(relFile: string): string {
  const base = path.basename(relFile).replace(/\.spec\.ts$|\.ts$/i, "");
  return base
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const sourceCache = new Map<string, string[]>();

function getTestSourceSlice(filePath: string, startLine: number): string {
  let lines = sourceCache.get(filePath);
  if (!lines) {
    try {
      lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
      sourceCache.set(filePath, lines);
    } catch {
      return "";
    }
  }

  const startIdx = Math.max(0, startLine - 1);
  const collected: string[] = [];
  for (let i = startIdx; i < Math.min(lines.length, startIdx + 70); i += 1) {
    const line = lines[i];
    if (i > startIdx && /^\s*(test|it)\s*\(/.test(line)) {
      break;
    }
    collected.push(line);
    if (i > startIdx && /^\s*\}\s*\)\s*;?\s*$/.test(line)) {
      break;
    }
  }
  return collected.join("\n");
}

function extractStepsFromSource(src: string, scenario: string): string {
  const steps: string[] = [];
  const routeMatch = scenario.match(/route\s+(\/[a-z0-9-_/]+)/i);
  const lines = src.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const joined = `${line} ${(lines[i + 1] ?? "").trim()} ${(lines[i + 2] ?? "").trim()}`;

    if (line.includes("loginAsTester(")) {
      steps.push("Log in via /login using tester789@yopmail.com");
      continue;
    }

    const gotoMatch = line.match(/\.goto\(\s*['"`]([^'"`]+)['"`]\s*\)/);
    if (gotoMatch) {
      steps.push(`Open ${gotoMatch[1]}`);
      continue;
    }
    if (line.includes("page.goto(route)") && routeMatch) {
      steps.push(`Navigate to ${routeMatch[1]}`);
      continue;
    }

    const fillMatch = joined.match(
      /getByRole\([^)]*?['"`]([^'"`]+)['"`][^)]*\)\s*\.fill\(\s*['"`]([^'"`]+)['"`]\s*\)/,
    );
    if (fillMatch && line.includes("getByRole")) {
      const field = fillMatch[1];
      const val = field.toLowerCase().includes("password") ? "***" : fillMatch[2];
      steps.push(`Enter "${val}" in "${field}"`);
      continue;
    }

    const clickRoleMatch = joined.match(
      /getByRole\(\s*['"`][^'"`]+['"`]\s*,\s*\{\s*name:\s*([^,}]+)/,
    );
    if (line.includes(".click()") || (joined.includes(".click()") && line.includes("getByRole"))) {
      if (clickRoleMatch && !steps[steps.length - 1]?.includes(clickRoleMatch[1].trim())) {
        const label = clickRoleMatch[1].replace(/['"`/]|\/i$/g, "").trim();
        steps.push(`Click "${label}"`);
        continue;
      }
      const varClick = line.match(/(\w+)\.click\(\)/);
      if (varClick && !["page", "locator"].includes(varClick[1])) {
        steps.push(`Click ${varClick[1]}`);
        continue;
      }
    }

    if (line.includes(".toHaveURL(")) {
      const urlArg = line.match(/\.toHaveURL\(\s*([^)]+)\)/);
      steps.push(`Verify URL matches ${urlArg ? urlArg[1].trim() : "expected route"}`);
      continue;
    }

    if (line.includes(".toHaveText(")) {
      const txtArg = line.match(/\.toHaveText\(\s*['"`]([^'"`]+)['"`]/);
      steps.push(`Verify element displays "${txtArg ? txtArg[1] : "expected text"}"`);
      continue;
    }

    if (line.includes(".toHaveValue(")) {
      steps.push("Verify input contains expected preset value");
      continue;
    }

    if (line.includes("assertClean()")) {
      steps.push("Verify 0 uncaught page errors and 0 HTTP 5xx responses");
    }
  }

  const deduped = steps.filter((s, idx) => s !== steps[idx - 1]);
  if (deduped.length === 0) {
    return `1. Execute "${scenario}"\n2. Verify expected UI state and 0 errors`;
  }
  return deduped.map((step, idx) => `${idx + 1}. ${step}`).join("\n");
}

function extractDetailsFromSpec(test: TestCase): {
  scenario: string;
  testSteps: string;
  testData: string;
  expectedOutput: string;
  passedActualOutput: string;
} {
  const scenario = test.title;
  const titleLower = scenario.toLowerCase();
  const src = getTestSourceSlice(test.location.file, test.location.line);
  const testSteps = extractStepsFromSource(src, scenario);

  // Extract Test Data from goto(), fill(), and route title
  const dataParts: string[] = [];
  const routeMatch = scenario.match(/route\s+(\/[a-z0-9-_/]+)/i);
  if (routeMatch) {
    dataParts.push(`Route: ${routeMatch[1]}`);
  } else {
    const gotos = [...src.matchAll(/\.goto\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map(
      (m) => m[1],
    );
    if (gotos.length > 0) {
      dataParts.push(`URL: ${Array.from(new Set(gotos)).join(", ")}`);
    }
  }

  const fills = [...src.matchAll(/\.fill\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map(
    (m) => m[1],
  );
  if (fills.length > 0) {
    const masked = fills.map((val, idx) =>
      idx > 0 && val.length > 4 && titleLower.includes("password")
        ? "***"
        : val,
    );
    dataParts.push(`Inputs: ${masked.join(", ")}`);
  }

  if (src.includes("TEST_USER_EMAIL")) {
    dataParts.push("User: tester789@yopmail.com");
  }

  const testData =
    dataParts.length > 0 ? dataParts.join(" | ") : "Empty / Default form inputs";

  // Build specific Expected Output from assertions & scenario
  const expectedParts: string[] = [];

  const urlExpects = [
    ...src.matchAll(/\.toHaveURL\(\s*(\/[^)]+\/[a-z]*|['"`][^'"`]+['"`])\s*\)/g),
  ].map((m) => m[1]);
  if (urlExpects.length > 0 && !routeMatch) {
    expectedParts.push(`URL matches ${urlExpects[urlExpects.length - 1]}`);
  }

  const textExpects = [
    ...src.matchAll(/\.toHaveText\(\s*['"`]([^'"`]+)['"`]\s*\)/g),
  ].map((m) => m[1]);
  if (textExpects.length > 0) {
    expectedParts.push(`Displays ${textExpects.map((t) => `"${t}"`).join(", ")}`);
  }

  const visibleTargets = [
    ...src.matchAll(
      /expect\(\s*page\.(?:getByRole|getByText|getByLabel)\([^)]*?['"`]([^'"`]+)['"`][^)]*\)\s*(?:\.first\(\))?\s*\)\.toBeVisible/g,
    ),
  ].map((m) => m[1]);
  if (visibleTargets.length > 0) {
    expectedParts.push(
      `Visible: ${Array.from(new Set(visibleTargets)).slice(0, 4).join(", ")}`,
    );
  }

  if (src.includes("toHaveAttribute('required'")) {
    expectedParts.push("Required field validation blocks empty submit");
  }

  if (src.includes("toHaveValue(")) {
    expectedParts.push("Input field updates with selected prompt/preset value");
  }

  if (routeMatch) {
    expectedParts.push(
      `${routeMatch[1]} loads with HTTP < 500 and 0 uncaught/5xx errors`,
    );
  } else if (src.includes("assertClean()")) {
    expectedParts.push("0 uncaught page errors or HTTP 5xx responses");
  }

  const expectedOutput =
    expectedParts.length > 0
      ? expectedParts.join("; ")
      : `Scenario "${scenario}" completes with expected UI state`;

  const passedActualOutput =
    expectedParts.length > 0
      ? `Verified: ${expectedParts.join("; ")}`
      : `Verified: ${scenario}`;

  return {
    scenario,
    testSteps,
    testData,
    expectedOutput,
    passedActualOutput,
  };
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD4D4D8" } },
  left: { style: "thin", color: { argb: "FFD4D4D8" } },
  bottom: { style: "thin", color: { argb: "FFD4D4D8" } },
  right: { style: "thin", color: { argb: "FFD4D4D8" } },
};

export default class ExcelBugReporter implements Reporter {
  private testCases: TestExecutionRecord[] = [];
  private bugs: BugRecord[] = [];
  private totalTests = 0;
  private passedTests = 0;
  private failedTests = 0;
  private skippedTests = 0;
  private outputPath = path.resolve(process.cwd(), "test-results", "test-report.xlsx");

  onBegin(_config: FullConfig, suite: Suite): void {
    this.testCases = [];
    this.bugs = [];
    this.totalTests = suite.allTests().length;
    this.passedTests = 0;
    this.failedTests = 0;
    this.skippedTests = 0;
    sourceCache.clear();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const tcId = `TC-${String(this.testCases.length + 1).padStart(3, "0")}`;
    const projectName = test.parent.project()?.name ?? "unknown";
    const relFile = path.relative(process.cwd(), test.location.file);
    const moduleName = formatModuleName(relFile);

    const extracted = extractDetailsFromSpec(test);
    const testScenario = getAnnotation(test, "qa:scenario") ?? extracted.scenario;
    const testSteps = getAnnotation(test, "qa:testSteps") ?? extracted.testSteps;
    const testData = getAnnotation(test, "qa:testData") ?? extracted.testData;
    const expectedOutput =
      getAnnotation(test, "qa:expectedOutput") ?? extracted.expectedOutput;
    const annotatedActual = getAnnotation(test, "qa:actualOutput");

    const screenshot = result.attachments.find(
      (a) => a.name === "screenshot" || a.contentType?.startsWith("image/"),
    );
    const screenshotPath = screenshot?.path
      ? path.relative(process.cwd(), screenshot.path)
      : "";
    const now = new Date().toISOString();

    if (result.status === "passed") {
      this.passedTests += 1;
      this.testCases.push({
        tcId,
        moduleName,
        testScenario,
        testSteps,
        testData,
        expectedOutput,
        actualOutput: annotatedActual ?? extracted.passedActualOutput,
        status: "PASSED",
        browser: projectName,
        durationMs: result.duration,
        screenshotPath,
        executedAt: now,
      });
      return;
    }

    if (result.status === "skipped") {
      this.skippedTests += 1;
      this.testCases.push({
        tcId,
        moduleName,
        testScenario,
        testSteps,
        testData,
        expectedOutput,
        actualOutput: "Test skipped",
        status: "SKIPPED",
        browser: projectName,
        durationMs: result.duration,
        screenshotPath,
        executedAt: now,
      });
      return;
    }

    this.failedTests += 1;
    const primaryError = result.errors[0] ?? result.error;
    const rawMessage = primaryError?.message ?? `Test ${result.status}`;
    const cleanMessage = stripAnsi(rawMessage).trim().slice(0, 1500);
    const cleanStack = stripAnsi(primaryError?.stack ?? "").trim().slice(0, 3000);

    this.testCases.push({
      tcId,
      moduleName,
      testScenario,
      testSteps,
      testData,
      expectedOutput,
      actualOutput: cleanMessage,
      status: "FAILED",
      browser: projectName,
      durationMs: result.duration,
      screenshotPath,
      executedAt: now,
    });

    this.bugs.push({
      bugId: `BUG-${String(this.bugs.length + 1).padStart(3, "0")}`,
      tcId,
      severity: inferSeverity(result.status, cleanMessage),
      status: result.status,
      browser: projectName,
      moduleName,
      testScenario,
      testSteps,
      testData,
      expectedOutput,
      actualOutput: cleanMessage,
      location: `${relFile}:${test.location.line}:${test.location.column}`,
      stackTrace: cleanStack,
      screenshotPath,
      timestamp: now,
    });
  }

  onError(error: TestError): void {
    const cleanMessage = stripAnsi(error.message ?? "Global Playwright error").trim();
    const cleanStack = stripAnsi(error.stack ?? "").trim().slice(0, 3000);
    const loc = error.location
      ? `${path.relative(process.cwd(), error.location.file)}:${error.location.line}:${error.location.column}`
      : "global";

    this.bugs.push({
      bugId: `BUG-${String(this.bugs.length + 1).padStart(3, "0")}`,
      tcId: "GLOBAL",
      severity: "Critical",
      status: "error",
      browser: "global",
      moduleName: "Global Runner",
      testScenario: "Global / Unhandled Runner Error",
      testSteps: "1. Run Playwright suite",
      testData: "N/A",
      expectedOutput: "Test runner completes without global errors",
      actualOutput: cleanMessage.slice(0, 1500),
      location: loc,
      stackTrace: cleanStack,
      screenshotPath: "",
      timestamp: new Date().toISOString(),
    });
  }

  async onEnd(result: FullResult): Promise<void> {
    fs.mkdirSync(path.dirname(this.outputPath), { recursive: true });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "AgentFlow AI Playwright QA Runner";
    workbook.created = new Date();

    const executed = this.passedTests + this.failedTests;
    const passRate =
      executed > 0 ? `${((this.passedTests / executed) * 100).toFixed(1)}%` : "0%";

    // 1. Test Cases Sheet FIRST (opens immediately in Excel)
    const tcSheet = workbook.addWorksheet("Test Cases", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    tcSheet.columns = [
      { key: "tcId", width: 10 },
      { key: "moduleName", width: 20 },
      { key: "testScenario", width: 38 },
      { key: "testSteps", width: 46 },
      { key: "testData", width: 32 },
      { key: "expectedOutput", width: 44 },
      { key: "actualOutput", width: 46 },
      { key: "status", width: 12 },
      { key: "browser", width: 12 },
      { key: "durationMs", width: 14 },
      { key: "screenshotPath", width: 32 },
      { key: "executedAt", width: 24 },
    ];

    tcSheet.mergeCells("A1:L1");
    const titleCell = tcSheet.getCell("A1");
    titleCell.value = "AgentFlow AI — Playwright QA Test Execution Report";
    titleCell.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF09090B" },
    };
    titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    tcSheet.getRow(1).height = 28;

    tcSheet.mergeCells("A2:L2");
    const kpiCell = tcSheet.getCell("A2");
    kpiCell.value = `Run Status: ${result.status.toUpperCase()}   |   Total: ${this.totalTests}   |   Passed: ${this.passedTests}   |   Failed: ${this.failedTests}   |   Skipped: ${this.skippedTests}   |   Pass Rate: ${passRate}   |   Bugs: ${this.bugs.length}`;
    kpiCell.font = { bold: true, size: 10, color: { argb: "FF18181B" } };
    kpiCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4F4F5" },
    };
    kpiCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    kpiCell.border = THIN_BORDER;
    tcSheet.getRow(2).height = 22;

    const tcHeaders = [
      "TC ID",
      "Module",
      "Test Scenario",
      "Test Steps",
      "Test Data",
      "Expected Output",
      "Actual Output",
      "Status",
      "Browser",
      "Duration (ms)",
      "Screenshot",
      "Executed At",
    ];
    const tcHeaderRow = tcSheet.getRow(3);
    tcHeaderRow.values = tcHeaders;
    tcHeaderRow.height = 24;
    tcHeaderRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF27272A" },
      };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = THIN_BORDER;
    });

    this.testCases.forEach((tc, idx) => {
      const row = tcSheet.addRow([
        tc.tcId,
        tc.moduleName,
        tc.testScenario,
        tc.testSteps,
        tc.testData,
        tc.expectedOutput,
        tc.actualOutput,
        tc.status,
        tc.browser,
        tc.durationMs,
        tc.screenshotPath,
        tc.executedAt,
      ]);
      const isEven = idx % 2 === 1;
      row.eachCell((cell, colNumber) => {
        cell.border = THIN_BORDER;
        cell.alignment = {
          vertical: "top",
          wrapText: true,
          horizontal: colNumber === 8 || colNumber === 10 ? "center" : "left",
        };
        if (isEven && colNumber !== 8) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAFAFA" },
          };
        }
      });

      const statusCell = row.getCell(8);
      if (tc.status === "PASSED") {
        statusCell.font = { bold: true, color: { argb: "FF166534" } };
        statusCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFDCFCE7" },
        };
      } else if (tc.status === "FAILED") {
        statusCell.font = { bold: true, color: { argb: "FF991B1B" } };
        statusCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEE2E2" },
        };
      } else {
        statusCell.font = { bold: true, color: { argb: "FF52525B" } };
        statusCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF4F4F5" },
        };
      }
    });

    if (this.testCases.length > 0) {
      tcSheet.autoFilter = {
        from: "A3",
        to: `L${this.testCases.length + 3}`,
      };
    }

    // 2. Bugs Sheet
    const bugsSheet = workbook.addWorksheet("Bugs", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    bugsSheet.columns = [
      { header: "Bug ID", key: "bugId", width: 11 },
      { header: "TC ID", key: "tcId", width: 10 },
      { header: "Severity", key: "severity", width: 11 },
      { header: "Status", key: "status", width: 12 },
      { header: "Browser", key: "browser", width: 12 },
      { header: "Module", key: "moduleName", width: 20 },
      { header: "Test Scenario", key: "testScenario", width: 36 },
      { header: "Test Steps", key: "testSteps", width: 44 },
      { header: "Test Data", key: "testData", width: 30 },
      { header: "Expected Output", key: "expectedOutput", width: 40 },
      { header: "Actual Output / Error", key: "actualOutput", width: 50 },
      { header: "Location", key: "location", width: 34 },
      { header: "Stack Trace", key: "stackTrace", width: 55 },
      { header: "Screenshot", key: "screenshotPath", width: 34 },
      { header: "Timestamp", key: "timestamp", width: 24 },
    ];
    const bugHeader = bugsSheet.getRow(1);
    bugHeader.height = 24;
    bugHeader.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF7F1D1D" },
      };
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });

    for (const bug of this.bugs) {
      const row = bugsSheet.addRow(bug);
      row.eachCell((cell) => {
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: "top", wrapText: true };
      });
      const sevCell = row.getCell("severity");
      sevCell.font = {
        bold: true,
        color: { argb: bug.severity === "Critical" ? "FF991B1B" : "FFB45309" },
      };
    }

    if (this.bugs.length > 0) {
      bugsSheet.autoFilter = {
        from: "A1",
        to: `O${this.bugs.length + 1}`,
      };
    }

    // 3. Summary Sheet
    const summarySheet = workbook.addWorksheet("Summary");
    summarySheet.columns = [
      { header: "Metric", key: "metric", width: 26 },
      { header: "Value", key: "value", width: 32 },
    ];
    const summaryHeader = summarySheet.getRow(1);
    summaryHeader.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF18181B" },
      };
      cell.border = THIN_BORDER;
    });
    const summaryRows = [
      { metric: "Overall Run Status", value: result.status.toUpperCase() },
      { metric: "Total Tests", value: this.totalTests },
      { metric: "Passed", value: this.passedTests },
      { metric: "Failed", value: this.failedTests },
      { metric: "Skipped", value: this.skippedTests },
      { metric: "Pass Rate", value: passRate },
      { metric: "Total Bugs Logged", value: this.bugs.length },
      { metric: "Generated At", value: new Date().toISOString() },
    ];
    for (const item of summaryRows) {
      const row = summarySheet.addRow(item);
      row.eachCell((cell) => {
        cell.border = THIN_BORDER;
      });
    }

    let writtenPath = this.outputPath;
    try {
      await workbook.xlsx.writeFile(this.outputPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== "EBUSY" && code !== "EPERM") {
        throw err;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      writtenPath = path.resolve(
        path.dirname(this.outputPath),
        `test-report-${stamp}.xlsx`,
      );
      await workbook.xlsx.writeFile(writtenPath);
    }

    console.log(
      `\n[ExcelBugReporter] Wrote ${this.testCases.length} test case(s) (${this.passedTests} passed, ${this.failedTests} failed, ${this.bugs.length} bug(s)) to ${path.relative(process.cwd(), writtenPath)}`,
    );
  }
}
