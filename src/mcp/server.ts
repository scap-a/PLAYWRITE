import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { MidsceneExecutor } from '../executors/midsceneExecutor.js';
import { createPlaywrightTools as createPlaywrightToolsFromFactory } from './tools/playwrightTools.js';
import { createMidsceneTools as createMidsceneToolsFromFactory } from './tools/midsceneTools.js';
import type { MCPTool, ToolResult, MCPConfig } from './types.js';

/**
 * MCP Server 主入口（Phase 2）
 * 使用 @modelcontextprotocol/sdk 创建 Server
 * 支持 stdio 传输，注册基础工具 + AI 工具
 *
 * Phase 2 变更：
 * - executor 类型从 PlaywrightExecutor 改为 MidsceneExecutor
 * - 合并 playwrightTools（基础操作）和 midsceneTools（AI 操作）
 * - 工具调用时动态判断：AI 工具走 Midscene 路径，基础工具走 Playwright 路径
 */
export class MCPServer {
  private server: Server;
  private executor: MidsceneExecutor;
  private tools: Map<string, MCPTool> = new Map();
  private config: MCPConfig;

  constructor(config: MCPConfig) {
    this.config = config;
    // Phase 2: 使用 MidsceneExecutor 替代 PlaywrightExecutor
    this.executor = new MidsceneExecutor();

    // 创建 MCP Server 实例
    this.server = new Server(
      {
        name: config.server.name,
        version: config.server.version,
      },
      {
        capabilities: {
          tools: {},
        },
      },
    );

    // 注册请求处理器
    this._setupHandlers();
  }

  /**
   * 注册 MCP 工具
   * 支持动态注册自定义工具
   * 🔜 Phase 3: 可以动态添加 cache 相关工具
   */
  registerTools(tools: MCPTool[]): void {
    for (const tool of tools) {
      this.tools.set(tool.name, tool);
      console.error(`[MCPServer] Registered tool: ${tool.name}`);
    }
  }

  /**
   * 启动 MCP Server
   */
  async start(): Promise<void> {
    // 注册 Playwright 基础工具（init_browser, close_browser, navigate, click, fill, screenshot）
    const baseTools = createPlaywrightToolsFromFactory(this.executor);
    this.registerTools(baseTools);

    // Phase 2: 注册 Midscene AI 工具（ai_act, ai_query, ai_assert）
    const aiTools = createMidsceneToolsFromFactory(this.executor);
    this.registerTools(aiTools);

    // 🔜 Phase 3: 动态加载自定义工具（cache 工具等）
    // if (this.config.tools?.customPaths) {
    //   const customTools = await this._loadCustomTools(this.config.tools.customPaths);
    //   this.registerTools(customTools);
    // }

    // 使用 stdio 传输
    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    console.error(`[MCPServer] Server started: ${this.config.server.name} v${this.config.server.version}`);
    console.error(`[MCPServer] Registered ${this.tools.size} tools (base: ${baseTools.length}, AI: ${aiTools.length})`);
  }

  /**
   * 关闭 MCP Server
   */
  async stop(): Promise<void> {
    console.error('[MCPServer] Stopping server...');
    await this.executor.close();
    await this.server.close();
    console.error('[MCPServer] Server stopped');
  }

  // ─── 内部方法 ─────────────────────────────────────

  /** 设置请求处理器 */
  private _setupHandlers(): void {
    // 处理 ListTools 请求
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = Array.from(this.tools.values()).map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: this._zodToMCPInputSchema(tool.inputSchema),
      }));

      return { tools };
    });

    // 处理 CallTool 请求
    // 工具调用时动态判断：AI 工具走 Midscene 路径，基础工具走 Playwright 路径
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      const tool = this.tools.get(name);
      if (!tool) {
        return {
          content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }],
          isError: true,
        };
      }

      try {
        // 验证输入参数
        const validatedArgs = tool.inputSchema.parse(args || {}) as Record<string, unknown>;
        const result: ToolResult = await tool.handler(validatedArgs);
        return result as unknown as Record<string, unknown>;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const result: ToolResult = {
          content: [{ type: 'text' as const, text: `Tool execution error: ${errorMessage}` }],
          isError: true,
        };
        return result as unknown as Record<string, unknown>;
      }
    });
  }

  /**
   * 将 zod schema 转换为 MCP inputSchema 格式
   */
  private _zodToMCPInputSchema(zodSchema: z.ZodType): Record<string, unknown> {
    if (zodSchema instanceof z.ZodObject) {
      const shape = zodSchema.shape as Record<string, z.ZodType>;
      const properties: Record<string, unknown> = {};
      const required: string[] = [];

      for (const [key, value] of Object.entries(shape)) {
        properties[key] = this._zodTypeToJSONSchema(value);
        if (!(value instanceof z.ZodOptional)) {
          required.push(key);
        }
      }

      return {
        type: 'object',
        properties,
        required: required.length > 0 ? required : undefined,
      };
    }

    return { type: 'object', properties: {} };
  }

  /** 将单个 zod 类型转为 JSON Schema 类型 */
  private _zodTypeToJSONSchema(zodType: z.ZodType): Record<string, unknown> {
    if (zodType instanceof z.ZodString) {
      return { type: 'string', description: zodType.description };
    }
    if (zodType instanceof z.ZodNumber) {
      return { type: 'number', description: zodType.description };
    }
    if (zodType instanceof z.ZodBoolean) {
      return { type: 'boolean', description: zodType.description };
    }
    if (zodType instanceof z.ZodOptional) {
      return this._zodTypeToJSONSchema(zodType.unwrap());
    }
    if (zodType instanceof z.ZodDefault) {
      const inner = zodType._def.innerType as z.ZodType;
      return {
        ...this._zodTypeToJSONSchema(inner),
        default: (zodType._def as { defaultValue: () => unknown }).defaultValue(),
      };
    }

    return { type: 'string' };
  }
}
