import { z } from 'zod';
import type { MidsceneExecutor } from '../../executors/midsceneExecutor.js';
import type { MCPTool, ToolResult } from '../types.js';

/**
 * Midscene AI 工具集定义
 * 四个 AI MCP 工具：ai_act、ai_query、ai_assert、ai_interact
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

    // ─── AI 数据提取（增强版：附带截图）──────────────

    {
      name: 'ai_query',
      description:
        'Extract structured data from the current page using AI. ' +
        'Describe the expected data format in the query. ' +
        'Returns extracted data plus a screenshot for verification. ' +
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
        const data = result.data as { query: string; data: unknown; screenshotBase64?: string };
        const content: ToolResult['content'] = [
          {
            type: 'text',
            text: `AI query result:\n${JSON.stringify(data?.data, null, 2)}`,
          },
        ];
        // 附带截图
        if (data?.screenshotBase64) {
          content.push({
            type: 'image',
            data: data.screenshotBase64,
            mimeType: 'image/png',
          });
        }
        return { content };
      },
    },

    // ─── AI 自然语言断言（增强版：失败时返回原因）────

    {
      name: 'ai_assert',
      description:
        'Assert a condition on the current page using natural language. ' +
        'The AI determines whether the assertion is true. ' +
        'On failure, returns the reason and current page context for debugging. ' +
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
          // 整体执行失败（如 AI 未初始化）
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
        const data = result.data as { assertion: string; passed: boolean; reason?: string; pageContext?: Record<string, unknown> };
        if (!data.passed) {
          // 断言不通过：返回原因和页面上下文
          const reasonText = data.reason ? `\nReason: ${data.reason}` : '';
          const contextText = data.pageContext ? `\nPage context: ${JSON.stringify(data.pageContext, null, 2)}` : '';
          return {
            content: [
              {
                type: 'text',
                text: `AI assertion NOT passed: ${params.assertion}${reasonText}${contextText}`,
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

    // ─── AI 多步自然语言编排 ──────────────────────────

    {
      name: 'ai_interact',
      description:
        'Execute a multi-step UI interaction flow described in natural language. ' +
        'Unlike ai_act (single action), this is designed for complex flows that ' +
        'require multiple sequential operations. ' +
        'Examples: "Login with admin/123456, navigate to Settings, change theme to dark", ' +
        '"Open the product list, filter by category, sort by price, add the first item to cart"',
      inputSchema: z.object({
        flow: z
          .string()
          .describe('Natural language description of the multi-step interaction flow'),
        maxSteps: z
          .number()
          .default(10)
          .describe('Maximum number of steps to execute (prevents infinite loops)'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.aiInteract(
          params.flow as string,
          params.maxSteps as number,
        );
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `AI interact failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { flow: string; maxSteps: number; result?: string };
        return {
          content: [
            {
              type: 'text',
              text: data?.result
                ? `AI interact completed: ${data.flow}\nResult: ${data.result}`
                : `AI interact completed: ${data?.flow ?? params.flow}`,
            },
          ],
        };
      },
    },
  ];
}
