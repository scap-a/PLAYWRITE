/**
 * Phase 2 集成验证测试
 * 测试 AI 操作流程：打开百度 → AI 搜索 → AI 断言 → AI 提取结果
 * 验证 MidsceneExecutor 和 MCP AI 工具的完整功能
 *
 * 注意：AI 测试需要有效的 MIDSCENE_MODEL_API_KEY 环境变量
 * 如果未配置 API Key，AI 相关测试将跳过
 */
import { test, expect } from '@playwright/test';
import { chromium } from 'playwright';
import { MidsceneExecutor } from '../src/executors/midsceneExecutor.js';
import { createPlaywrightTools } from '../src/mcp/tools/playwrightTools.js';
import { createMidsceneTools } from '../src/mcp/tools/midsceneTools.js';

// 检查是否有 AI API Key 配置
const hasApiKey = !!process.env.MIDSCENE_MODEL_API_KEY && process.env.MIDSCENE_MODEL_API_KEY !== 'your-api-key-here';

test.describe('Phase 2 Integration Tests', () => {
  let executor: MidsceneExecutor;
  let browser;
  let page;

  test.beforeEach(async () => {
    executor = new MidsceneExecutor();
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  });

  test.afterEach(async () => {
    await executor.close();
    await browser.close();
  });

  // ─── MidsceneExecutor 基础功能测试 ─────────────────────

  test('should inherit PlaywrightExecutor and init browser', async () => {
    await executor.init({ headless: true });
    expect(executor.initialized).toBe(true);
    expect(executor.page).not.toBeNull();
    expect(executor.browser).not.toBeNull();

    // MidsceneExecutor 应同时初始化 AI Agent
    expect(executor.aiInitialized).toBe(true);
    expect(executor.agent).not.toBeNull();
  });

  test('should initWithAI with existing page', async () => {
    await executor.initWithAI(page);

    expect(executor.aiInitialized).toBe(true);
    expect(executor.agent).not.toBeNull();
    // initWithAI 不启动浏览器，所以 browser 应为 null
    expect(executor.browser).toBeNull();
  });

  test('should maintain backward compatibility with Phase 1 operations', async () => {
    await executor.init({ headless: true });

    // Phase 1 的 navigate 操作仍然可用
    const navResult = await executor.navigate('https://www.baidu.com');
    expect(navResult.success).toBe(true);

    // Phase 1 的 screenshot 操作仍然可用
    const screenshotResult = await executor.screenshot('backward-compat');
    expect(screenshotResult.success).toBe(true);
  });

  test('should close both browser and AI agent', async () => {
    await executor.init({ headless: true });
    expect(executor.initialized).toBe(true);
    expect(executor.aiInitialized).toBe(true);

    await executor.close();
    expect(executor.initialized).toBe(false);
    expect(executor.aiInitialized).toBe(false);
    expect(executor.agent).toBeNull();
  });

  // ─── MCP 工具注册完整性测试 ───────────────────────────

  test('should register both base + AI tools (18 total)', async () => {
    const baseTools = createPlaywrightTools(executor);
    const aiTools = createMidsceneTools(executor);
    const allTools = [...baseTools, ...aiTools];

    const toolNames = allTools.map((t) => t.name);

    // 基础工具 (14)
    expect(toolNames).toContain('init_browser');
    expect(toolNames).toContain('close_browser');
    expect(toolNames).toContain('navigate');
    expect(toolNames).toContain('click');
    expect(toolNames).toContain('fill');
    expect(toolNames).toContain('screenshot');
    expect(toolNames).toContain('wait_for');
    expect(toolNames).toContain('get_page_info');
    expect(toolNames).toContain('press_key');
    expect(toolNames).toContain('scroll');
    expect(toolNames).toContain('hover');
    expect(toolNames).toContain('get_page_context');
    expect(toolNames).toContain('get_console_logs');
    expect(toolNames).toContain('get_network_logs');

    // AI 工具 (4)
    expect(toolNames).toContain('ai_act');
    expect(toolNames).toContain('ai_query');
    expect(toolNames).toContain('ai_assert');
    expect(toolNames).toContain('ai_interact');

    expect(allTools).toHaveLength(18);
  });

  test('each AI tool should have required fields', async () => {
    const aiTools = createMidsceneTools(executor);

    for (const tool of aiTools) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema).toBeDefined();
      expect(typeof tool.handler).toBe('function');
    }
  });

  // ─── AI 操作测试（需要 API Key）──────────────────────

  test('AI full flow: init → navigate → ai_act → ai_query → ai_assert → close', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');
    test.setTimeout(180000); // AI 操作需要多次调用远程 API，60s 不够

    // 1. 初始化浏览器 + AI Agent
    await executor.init({ headless: true });
    expect(executor.aiInitialized).toBe(true);

    // 2. 导航到 Bing（百度会触发安全验证，Bing 更友好）
    const navResult = await executor.navigate('https://www.bing.com');
    expect(navResult.success).toBe(true);

    // 3. AI 操作：在搜索框输入关键词并搜索
    const actResult = await executor.aiAction('在搜索框中输入 "Playwright" 并点击搜索按钮');
    expect(actResult.success).toBe(true);

    // 4. AI 断言：验证搜索结果存在
    const assertResult = await executor.aiAssert('页面上有搜索结果');
    expect(assertResult.success).toBe(true);

    // 5. AI 数据提取：获取搜索结果标题
    const queryResult = await executor.aiQuery('string[], 获取前3个搜索结果的标题');
    expect(queryResult.success).toBe(true);

    // 6. 截图保存结果
    const screenshotResult = await executor.screenshot('ai-search-result');
    expect(screenshotResult.success).toBe(true);

    // 7. 关闭
    await executor.close();
  });

  test('ai_act should handle errors gracefully', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');

    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    // 测试不合理的指令是否返回错误（而不是崩溃）
    const result = await executor.aiAction('点击一个根本不存在的东西 blahblah');
    // AI 操作可能失败也可能成功（取决于 AI 模型行为）
    // 但不应该抛出未捕获异常
    expect(result).toBeDefined();
    expect(typeof result.success).toBe('boolean');
  });

  test('ai_assert should return structured result', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');

    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    const result = await executor.aiAssert('页面上有百度搜索框');
    expect(result).toBeDefined();
    if (result.success) {
      const data = result.data as { assertion: string; passed: boolean };
      expect(data.passed).toBe(true);
    }
  });

  // ─── AI 增强测试 ──────────────────────────────────────

  test('ai_query should return screenshotBase64 for verification', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');

    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    const result = await executor.aiQuery('string, 获取页面标题');
    expect(result.success).toBe(true);
    const data = result.data as { query: string; data: unknown; screenshotBase64?: string };
    // 截图佐证应存在
    expect(data.screenshotBase64).toBeTruthy();
  });

  test('ai_assert should return reason and pageContext on failure', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');

    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    // 断言一个明显不成立的条件
    const result = await executor.aiAssert('页面上有一个红色的飞碟');
    expect(result.success).toBe(true);
    const data = result.data as { assertion: string; passed: boolean; reason?: string; pageContext?: Record<string, unknown> };
    expect(data.passed).toBe(false);
    // 失败时应返回原因
    expect(data.reason).toBeTruthy();
    // 失败时应返回页面上下文
    expect(data.pageContext).toBeDefined();
  });

  test('ai_interact should execute multi-step flow', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured, skipping AI test');
    test.setTimeout(120000);

    await executor.init({ headless: true });
    await executor.navigate('https://www.bing.com');

    const result = await executor.aiInteract('在搜索框中输入 "Playwright testing" 并点击搜索', 5);
    expect(result.success).toBe(true);
    const data = result.data as { flow: string; maxSteps: number; result?: string };
    expect(data.flow).toBeTruthy();
  });

  // ─── AI 失败场景测试 ──────────────────────────────────

  test('AI methods should fail gracefully when AI not initialized', async () => {
    // 不调用 init 或 initWithAI，AI 未初始化
    const actResult = await executor.aiAction('点击按钮');
    expect(actResult.success).toBe(false);

    const queryResult = await executor.aiQuery('获取标题');
    expect(queryResult.success).toBe(false);

    const assertResult = await executor.aiAssert('页面有内容');
    expect(assertResult.success).toBe(false);

    const interactResult = await executor.aiInteract('搜索 Playwright');
    expect(interactResult.success).toBe(false);
  });
});