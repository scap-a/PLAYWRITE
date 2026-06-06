import { z } from 'zod';
import type { MidsceneExecutor } from '../../executors/midsceneExecutor.js';
import type { MCPTool, ToolResult } from '../types.js';

/**
 * Midscene AI 工具集定义
 * 三个 AI MCP 工具：ai_act、ai_query、ai_assert
 * 每个工具使用 MidsceneExecutor 的对应 AI 方法
 */
export function createMidsceneTools(executor: MidsceneExecutor): MCPTool[] {
  return [
    // ─── AI 自然语言操作 ──────────────────────────────

    {
      name: 'ai_act',
      description:
        'Execute a UI action described in natural language using AI. ' +
        'The AI will automatically plan and execute the steps. ' +
        'Examples: "type Playwright in the search box and click search", "click the login button"',
      inputSchema: z.object({
        instruction: z
          .string()
          .describe('Natural language description of the UI action to perform'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.aiAction(params.instruction as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `AI action failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { instruction: string; result?: string } | undefined;
        return {
          content: [
            {
              type: 'text',
              text: data?.result
                ? `AI action completed: ${data.instruction}\nResult: ${data.result}`
                : `AI action completed: ${data?.instruction ?? params.instruction}`,
            },
          ],
        };
      },
    },

    // ─── AI 数据提取 ──────────────────────────────────

    {
      name: 'ai_query',
      description:
        'Extract structured data from the current page using AI. ' +
        'Describe the expected data format in the query. ' +
        'Examples: "{title: string, price: number}[] get product list", "string[] list all menu items"',
      inputSchema: z.object({
        query: z
          .string()
          .describe(
            'Data demand description with expected format. ' +
            'Examples: "{name: string, price: number}[] product list", "string[] task names"',
          ),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.aiQuery(params.query as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `AI query failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { query: string; data: unknown };
        return {
          content: [
            {
              type: 'text',
              text: `AI query result:\n${JSON.stringify(data?.data, null, 2)}`,
            },
          ],
        };
      },
    },

    // ─── AI 自然语言断言 ──────────────────────────────

    {
      name: 'ai_assert',
      description:
        'Assert a condition on the current page using natural language. ' +
        'The AI determines whether the assertion is true. ' +
        'Examples: "there are search results on the page", "the price is greater than 100"',
      inputSchema: z.object({
        assertion: z
          .string()
          .describe('Natural language assertion to verify on the page'),
        errorMsg: z
          .string()
          .optional()
          .describe('Custom error message if the assertion fails'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.aiAssert(
          params.assertion as string,
          params.errorMsg as string | undefined,
        );
        if (!result.success) {
          return {
            content: [
              {
                type: 'text',
                text: `AI assertion failed: ${params.assertion}\nError: ${result.error}`,
              },
            ],
            isError: true,
          };
        }
        return {
          content: [
            {
              type: 'text',
              text: `AI assertion passed: ${params.assertion}`,
            },
          ],
        };
      },
    },
  ];
}
