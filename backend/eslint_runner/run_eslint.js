// Runs ESLint against a single file and prints JSON results to stdout.
// Used by the backend static analysis pipeline.
import { ESLint } from "eslint";
import js from "@eslint/js";

const filePath = process.argv[2];

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [js.configs.recommended],
  cwd: process.cwd(),
});

const results = await eslint.lintFiles([filePath]);

const summary = results.map((result) => ({
  filePath: result.filePath,
  errorCount: result.errorCount,
  warningCount: result.warningCount,
  fatalErrorCount: result.fatalErrorCount,
  messages: (result.messages || []).map((message) => ({
    ruleId: message.ruleId,
    severity: message.severity,
    line: message.line,
    column: message.column,
    message: message.message,
    fatal: Boolean(message.fatal),
  })),
}));

process.stdout.write(JSON.stringify(summary));
