/**
 * Polyglot Language Toolchain Resolver [EXEC-SANDBOX-13]
 * Maps submission language identifiers to pinned immutable runner images and commands.
 */
export interface ToolchainSpec {
  image: string;
  compileCmd?: string;
  runCmd: string;
}

export class LanguageToolchainRouterService {
  private static readonly SPECS: Record<string, ToolchainSpec> = {
    typescript: { image: 'node:22-alpine', runCmd: 'node main.ts' },
    python: { image: 'python:3.12-alpine', runCmd: 'python3 main.py' },
    rust: { image: 'rust:1.82-alpine', compileCmd: 'rustc -O main.rs -o main', runCmd: './main' },
    go: { image: 'golang:1.23-alpine', compileCmd: 'go build -o main main.go', runCmd: './main' },
  };

  public resolve(language: string): ToolchainSpec | null {
    return LanguageToolchainRouterService.SPECS[language.trim().toLowerCase()] ?? null;
  }
}
