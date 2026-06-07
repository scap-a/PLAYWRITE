import { z } from 'zod';
import type { PlaywrightExecutor } from '../../executors/playwrightExecutor.js';
import type { MCPTool, ToolResult } from '../types.js';

/**
 * Playwright MCP 工具集定义
 * 每个工具包含 name、description、inputSchema、handler
 * handler 调用 PlaywrightExecutor 的对应方法
 */
export function createPlaywrightTools(executor: PlaywrightExecutor): MCPTool[] {
  return [
    // ─── 浏览器生命周期 ───────────────────────────────

    {
      name: 'init_browser',
      description: 'Initialize a browser instance. Must be called before any other browser operation.',
      inputSchema: z.object({
        headless: z.boolean().default(true).describe('Run browser in headless mode'),
        browserType: z.string().default('chromium').describe('Browser engine: chromium | firefox | webkit'),
        viewportWidth: z.number().default(1280).describe('Viewport width in pixels'),
        viewportHeight: z.number().default(720).describe('Viewport height in pixels'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        await executor.init({
          headless: params.headless,
          browserType: params.browserType,
          viewportWidth: String(params.viewportWidth),
          viewportHeight: String(params.viewportHeight),
        });
        return {
          content: [{ type: 'text', text: 'Browser initialized successfully' }],
        };
      },
    },

    {
      name: 'close_browser',
      description: 'Close the browser and release all resources.',
      inputSchema: z.object({}),
      handler: async (_params: Record<string, unknown>): Promise<ToolResult> => {
        await executor.close();
        return {
          content: [{ type: 'text', text: 'Browser closed successfully' }],
        };
      },
    },

    // ─── 页面导航 ─────────────────────────────────────

    {
      name: 'navigate',
      description: 'Navigate the browser to the specified URL.',
      inputSchema: z.object({
        url: z.string().describe('The URL to navigate to'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.navigate(params.url as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Navigation failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as Record<string, unknown>;
        return {
          content: [{ type: 'text', text: `Navigated to ${data.url} (status: ${data.statusCode})` }],
        };
      },
    },

    // ─── 元素交互 ─────────────────────────────────────

    {
      name: 'click',
      description: 'Click on an element matching the given CSS selector.',
      inputSchema: z.object({
        selector: z.string().describe('CSS or XPath selector of the element to click'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.click(params.selector as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Click failed: ${result.error}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: `Clicked element: ${params.selector}` }],
        };
      },
    },

    {
      name: 'fill',
      description: 'Fill an input field with the specified value.',
      inputSchema: z.object({
        selector: z.string().describe('CSS or XPath selector of the input field'),
        value: z.string().describe('Value to fill into the input field'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.fill(params.selector as string, params.value as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Fill failed: ${result.error}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: `Filled "${params.value}" into ${params.selector}` }],
        };
      },
    },

    // ─── 截图 ─────────────────────────────────────────

    {
      name: 'screenshot',
      description: 'Take a screenshot of the current page.',
      inputSchema: z.object({
        name: z.string().optional().describe('Optional name for the screenshot'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.screenshot(params.name as string | undefined);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Screenshot failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { base64: string; mimeType: string; name: string };
        return {
          content: [
            { type: 'text', text: `Screenshot taken: ${data.name}` },
            {
              type: 'image',
              data: data.base64,
              mimeType: data.mimeType,
            },
          ],
        };
      },
    },

    // ─── 等待条件 ─────────────────────────────────────

    {
      name: 'wait_for',
      description:
        'Wait for a condition before proceeding. ' +
        'Supports: element appearance (selector), URL change, network idle, or fixed timeout. ' +
        'Use this to handle async page loading, transitions, and animations.',
      inputSchema: z.object({
        type: z.enum(['selector', 'url', 'timeout', 'networkidle'])
          .describe('What to wait for: selector=element appears, url=URL matches pattern, timeout=fixed delay, networkidle=network idle'),
        value: z.string().optional()
          .describe('Selector or URL pattern (required for selector/url types)'),
        timeout: z.number().default(10000)
          .describe('Maximum wait time in ms'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.waitFor({
          type: params.type as 'selector' | 'url' | 'timeout' | 'networkidle',
          value: params.value as string | undefined,
          timeout: params.timeout as number,
        });
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Wait failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as Record<string, unknown>;
        return {
          content: [{ type: 'text', text: `Wait condition satisfied: ${JSON.stringify(data)}` }],
        };
      },
    },

    // ─── 页面信息查询 ─────────────────────────────────

    {
      name: 'get_page_info',
      description:
        'Get specific information about the current page. ' +
        'Query types: url=current URL, title=page title, text=element text content, ' +
        'attribute=element attribute value, visible=element visibility, count=element count.',
      inputSchema: z.object({
        type: z.enum(['url', 'title', 'text', 'attribute', 'visible', 'count'])
          .describe('Type of information to query'),
        selector: z.string().optional()
          .describe('CSS selector (required for text/attribute/visible/count types)'),
        attribute: z.string().optional()
          .describe('Attribute name (required for attribute type)'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.getPageInfo({
          type: params.type as 'url' | 'title' | 'text' | 'attribute' | 'visible' | 'count',
          selector: params.selector as string | undefined,
          attribute: params.attribute as string | undefined,
        });
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Page info query failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as Record<string, unknown>;
        return {
          content: [{ type: 'text', text: `Page info: ${JSON.stringify(data)}` }],
        };
      },
    },

    // ─── 键盘操作 ─────────────────────────────────────

    {
      name: 'press_key',
      description:
        'Press a keyboard key. Supports single keys (Enter, Tab, Escape, ArrowDown, etc.) ' +
        'and combinations (Control+a, Shift+Tab).',
      inputSchema: z.object({
        key: z.string()
          .describe('Key to press. Examples: "Enter", "Tab", "Escape", "Control+a", "ArrowDown"'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.pressKey(params.key as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Key press failed: ${result.error}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: `Pressed key: ${params.key}` }],
        };
      },
    },

    // ─── 滚动 ─────────────────────────────────────────

    {
      name: 'scroll',
      description:
        'Scroll the page or a specific element. ' +
        'Useful for viewing content below the fold or triggering lazy-loaded elements.',
      inputSchema: z.object({
        direction: z.enum(['up', 'down', 'left', 'right'])
          .describe('Scroll direction'),
        selector: z.string().optional()
          .describe('CSS selector of the scrollable container (omit for full page scroll)'),
        amount: z.number().default(300)
          .describe('Scroll distance in pixels'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.scroll(
          params.direction as 'up' | 'down' | 'left' | 'right',
          params.selector as string | undefined,
          params.amount as number,
        );
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Scroll failed: ${result.error}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: `Scrolled ${params.direction} by ${params.amount ?? 300}px` }],
        };
      },
    },

    // ─── 鼠标悬停 ─────────────────────────────────────

    {
      name: 'hover',
      description:
        'Hover over an element. Useful for triggering dropdown menus, tooltips, ' +
        'and other hover-activated UI elements.',
      inputSchema: z.object({
        selector: z.string().describe('CSS or XPath selector of the element to hover over'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.hover(params.selector as string);
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Hover failed: ${result.error}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: 'text', text: `Hovered over element: ${params.selector}` }],
        };
      },
    },

    // ─── 页面上下文感知 ───────────────────────────────

    {
      name: 'get_page_context',
      description:
        'Get the current page context including URL, title, visible text summary, ' +
        'and list of interactive elements (buttons, links, inputs). ' +
        'Use this to understand the current page state before taking action.',
      inputSchema: z.object({
        includeText: z.boolean().default(true)
          .describe('Include visible text content summary'),
        includeElements: z.boolean().default(true)
          .describe('Include list of interactive elements'),
        maxLength: z.number().default(2000)
          .describe('Max length of text summary'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.getPageContext({
          includeText: params.includeText as boolean,
          includeElements: params.includeElements as boolean,
          maxLength: params.maxLength as number,
        });
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Get page context failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as Record<string, unknown>;
        return {
          content: [{ type: 'text', text: `Page context:\n${JSON.stringify(data, null, 2)}` }],
        };
      },
    },

    // ─── 控制台日志 ───────────────────────────────────

    {
      name: 'get_console_logs',
      description:
        'Get browser console logs. Useful for detecting JavaScript errors, ' +
        'warnings, and debugging page issues.',
      inputSchema: z.object({
        type: z.enum(['error', 'warning', 'all']).default('error')
          .describe('Filter by log type: error, warning, or all'),
      }),
      handler: async (params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.getConsoleLogs(params.type as 'error' | 'warning' | 'all');
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Get console logs failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { count: number; logs: unknown[] };
        return {
          content: [{ type: 'text', text: `Console logs (${data.count} entries):\n${JSON.stringify(data.logs, null, 2)}` }],
        };
      },
    },

    // ─── 网络请求日志 ─────────────────────────────────

    {
      name: 'get_network_logs',
      description:
        'Get network request logs including URL, method, status code, and duration. ' +
        'Useful for detecting failed API calls, slow requests, and debugging network issues.',
      inputSchema: z.object({}),
      handler: async (_params: Record<string, unknown>): Promise<ToolResult> => {
        const result = await executor.getNetworkLogs();
        if (!result.success) {
          return {
            content: [{ type: 'text', text: `Get network logs failed: ${result.error}` }],
            isError: true,
          };
        }
        const data = result.data as { count: number; logs: unknown[] };
        return {
          content: [{ type: 'text', text: `Network logs (${data.count} requests):\n${JSON.stringify(data.logs, null, 2)}` }],
        };
      },
    },
  ];
}

/**
 * [Phase 3 预留] 动态工具注册器
 * 后续可通过此函数注册 midsceneTools 等自定义工具集
 *
 * 用法示例（Phase 3）：
 *   const midsceneTools = createMidsceneTools(midsceneExecutor);
 *   registerCustomTools(server, midsceneTools);
 */
export function createToolSet(
  toolFactories: Array<(executor: PlaywrightExecutor) => MCPTool[]>,
  executor: PlaywrightExecutor,
): MCPTool[] {
  return toolFactories.flatMap((factory) => factory(executor));
}
