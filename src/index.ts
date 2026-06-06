import 'dotenv/config';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { MCPServer } from './mcp/server.js';
import type { MCPConfig } from './mcp/types.js';

/**
 * 项目主入口
 * 加载配置 → 创建 MCP Server → 注册工具 → 启动服务
 */
async function main(): Promise<void> {
  const __dirname = dirname(fileURLToPath(import.meta.url));

  // 加载 MCP 配置
  const configPath = resolve(__dirname, '../config/mcp.config.json');
  console.log(`[Main] Loading config from: ${configPath}`);

  const configRaw = readFileSync(configPath, 'utf-8');
  const config: MCPConfig = JSON.parse(configRaw);

  // 环境变量覆盖配置
  if (process.env.HEADLESS !== undefined) {
    config.browser.headless = process.env.HEADLESS === 'true';
  }
  if (process.env.BROWSER_TYPE !== undefined) {
    config.browser.type = process.env.BROWSER_TYPE;
  }

  console.log(`[Main] Starting MCP Server: ${config.server.name} v${config.server.version}`);

  // 创建并启动 MCP Server
  const server = new MCPServer(config);

  // 优雅关闭处理
  const shutdown = async (signal: string) => {
    console.log(`\n[Main] Received ${signal}, shutting down gracefully...`);
    await server.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // 启动服务
  await server.start();
}

main().catch((error) => {
  console.error('[Main] Fatal error:', error);
  process.exit(1);
});
