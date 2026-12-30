import { execFileSync } from 'child_process';

export interface SandboxResult {
  success: boolean;
  result?: any;
  blockedCalls: string[];
  error?: string;
}

const FORBIDDEN_MODULES = [
  'child_process',
  'fs',
  'net',
  'http',
  'https',
  'tls',
  'cluster',
  'process',
  'worker_threads',
  'vm',
  'dgram',
  'os',
];

const ESCAPE_IDENTIFIERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bconstructor\b/, label: 'constructor_escape' },
  { pattern: /\b__proto__\b/, label: 'proto_tamper' },
  { pattern: /\bprototype\b/, label: 'prototype_tamper' },
  { pattern: /\bglobalThis\b|\bglobal\b/, label: 'global_escape' },
  { pattern: /\bprocess\b/, label: 'process_tamper' },
  { pattern: /\bFunction\b|\beval\b/, label: 'dynamic_codegen' },
  { pattern: /\bReflect\b|\bProxy\b/, label: 'meta_escape' },
  { pattern: /\bimport\s*\(|\brequire\s*\(/, label: 'dynamic_require' },
];

const ISOLATED_WORKER_SCRIPT = [
  "const vm = require('vm');",
  'let inputRaw = "";',
  "process.stdin.setEncoding('utf8');",
  "process.stdin.on('data', (chunk) => { inputRaw += chunk; });",
  "process.stdin.on('end', () => {",
  '  try {',
  '    const { code, context } = JSON.parse(inputRaw);',
  '    const safeContext = Object.create(null);',
  '    safeContext.context = context;',
  '    safeContext.Math = Math;',
  '    safeContext.JSON = JSON;',
  '    safeContext.Array = Array;',
  '    safeContext.Number = Number;',
  '    safeContext.String = String;',
  '    safeContext.Boolean = Boolean;',
  '    const vmContext = vm.createContext(safeContext, {',
  '      codeGeneration: { strings: false, wasm: false },',
  '    });',
  '    const wrapped = `(function() { "use strict"; ${code} })()`;',
  '    const script = new vm.Script(wrapped);',
  '    const value = script.runInContext(vmContext, { timeout: 500 });',
  '    process.stdout.write(JSON.stringify({ success: true, result: value }));',
  '  } catch (err) {',
  '    process.stdout.write(JSON.stringify({ success: false, error: err && err.message ? err.message : String(err) }));',
  '  }',
  '});',
].join('\n');

export class TenantDynamicClassloaderSandbox {
  public executeSafely(code: string, context: Record<string, any> = {}): SandboxResult {
    const blockedCalls: string[] = [];

    for (const mod of FORBIDDEN_MODULES) {
      if (mod.length > 128) continue;
      const escapedMod = mod.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const modRegex = new RegExp(`\\b${escapedMod}\\b`);
      if (modRegex.test(code)) {
        blockedCalls.push(mod);
      }
    }

    for (const rule of ESCAPE_IDENTIFIERS) {
      if (rule.pattern.test(code) && !blockedCalls.includes(rule.label)) {
        blockedCalls.push(rule.label);
      }
    }

    if (blockedCalls.length > 0) {
      return {
        success: false,
        blockedCalls,
        error: 'Sandbox security violation: Forbidden constructs accessed: ' + blockedCalls.join(', '),
      };
    }

    try {
      const payload = JSON.stringify({ code, context });
      const rawOutput = execFileSync(
        process.execPath,
        ['--disallow-code-generation-from-strings', '-e', ISOLATED_WORKER_SCRIPT],
        {
          input: payload,
          encoding: 'utf8',
          env: {},
          timeout: 2000,
          maxBuffer: 1024 * 1024,
        },
      );

      const parsed = JSON.parse(rawOutput) as { success: boolean; result?: any; error?: string };
      return {
        success: parsed.success,
        result: parsed.result,
        blockedCalls: [],
        error: parsed.error,
      };
    } catch (err: any) {
      return {
        success: false,
        blockedCalls: [],
        error: err?.message || String(err),
      };
    }
  }
}
