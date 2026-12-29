/**
 * Zod Validation & Structured Error Codes for MCP Tool Handlers (Issue #8542)
 */

import { z } from 'zod';

export type McpErrorCode =
  | 'TOOL_NOT_FOUND'
  | 'INVALID_PARAMS'
  | 'INTERNAL_ERROR';

export interface McpToolErrorPayload {
  ok: false;
  error: {
    code: McpErrorCode;
    message: string;
    issues?: Array<{ path: string; message: string }>;
  };
}

export interface McpToolSuccessPayload<T> {
  ok: true;
  data: T;
}

export type McpToolResponse<T> = McpToolSuccessPayload<T> | McpToolErrorPayload;

export interface McpToolDefinition<TInput = unknown, TOutput = unknown> {
  name: string;
  schema: z.ZodType<TInput>;
  handler: (input: TInput) => Promise<TOutput> | TOutput;
}

export class ValidatedMcpRegistry {
  private readonly tools = new Map<string, McpToolDefinition<any, any>>();

  register<TInput, TOutput>(tool: McpToolDefinition<TInput, TOutput>): void {
    this.tools.set(tool.name, tool);
  }

  async invoke<TOutput = unknown>(
    toolName: string,
    rawArgs: unknown,
  ): Promise<McpToolResponse<TOutput>> {
    const tool = this.tools.get(toolName);
    if (!tool) {
      return {
        ok: false,
        error: {
          code: 'TOOL_NOT_FOUND',
          message: `MCP tool "${toolName}" is not registered`,
        },
      };
    }

    const parsed = tool.schema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'INVALID_PARAMS',
          message: `Invalid arguments for MCP tool "${toolName}"`,
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      };
    }

    try {
      const data = await tool.handler(parsed.data);
      return { ok: true, data };
    } catch (err) {
      return {
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Unexpected tool error',
        },
      };
    }
  }
}
