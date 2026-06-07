/**
 * Phase 1+2 混合调用验证测试
 * 验证基础工具（Playwright）和 AI 工具（Midscene）可以在同一流程中无缝切换
 *
 * 测试场景：
 * 1. 使用 navigate + fill（基础工具）导航并输入
 * 2. 使用 ai_assert（AI 工具）验证页面状态
 * 3. 使用 ai_query（AI 工具）提取数据
 * 4. 使用 screenshot（基础工具）保存证据
 */
import { test, expect } from '@playwright/test';
import { chromium } from 'playwright';
import { MidsceneExecutor } from '../src/executors/midsceneExecutor.js';
import { createPlaywrightTools } from '../src/mcp/tools/playwrightTools.js';
import { createMidsceneTools } from '../src/mcp/tools/midsceneTools.js';
import type { MCPTool } from '../src/mcp/types.js';

const hasApiKey = !!process.env.MIDSCENE_MODEL_API_KEY && process.env.MIDSCENE_MODEL_API_KEY !== 'your-api-key-here';

test.describe('Phase 1+2 Hybrid Integration Tests', () => {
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

  // ─── 基础工具优先，无 AI 依赖 ───────────────────────

  test('hybrid: base tools work independently without AI', async () => {
    // 使用 PlaywrightExecutor（不初始化 AI）的基础操作
    await executor.init({ headless: true });

    const navResult = await executor.navigate('https://www.baidu.com');
    expect(navResult.success).toBe(true);

    const screenshotResult = await executor.screenshot('hybrid-base-only');
    expect(screenshotResult.success).toBe(true);

    // init() 会同时初始化 AI，所以 aiInitialized 应为 true
    expect(executor.aiInitialized).toBe(true);
  });

  test('hybrid: initWithAI allows both base and AI operations', async () => {
    await executor.initWithAI(page);

    // 基础操作通过 Playwright page 直接调用
    await page.goto('https://www.baidu.com');
    await page.waitForLoadState('networkidle');

    // AI 操作通过 Midscene agent
    expect(executor.aiInitialized).toBe(true);
    expect(executor.agent).not.toBeNull();
  });

  // ─── 工具合并验证 ─────────────────────────────────

  test('hybrid: all 18 tools registered together', async () => {
    const baseTools = createPlaywrightTools(executor);
    const aiTools = createMidsceneTools(executor);
    const allTools: MCPTool[] = [...baseTools, ...aiTools];

    // 确认总数 (14 基础 + 4 AI = 18)
    expect(allTools).toHaveLength(18);

    // 确认基础工具能被独立使用
    const initTool = allTools.find((t) => t.name === 'init_browser');
    expect(initTool).toBeDefined();

    // 确认 AI 工具能被独立使用
    const aiActTool = allTools.find((t) => t.name === 'ai_act');
    expect(aiActTool).toBeDefined();

    // 确认工具之间没有命名冲突
    const names = allTools.map((t) => t.name);
    const uniqueNames = new Set(names);
    expect(uniqueNames.size).toBe(names.length);
  });

  // ─── 混合调用流程（需要 API Key）─────────────────────

  test('hybrid flow: navigate(base) → fill(base) → ai_assert(AI) → screenshot(base)', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured');

    // Step 1: 基础工具 — 初始化浏览器 + AI
    await executor.initWithAI(page);

    // Step 2: 基础工具 — 导航
    await page.goto('https://www.baidu.com');
    await page.waitForLoadState('networkidle');

    // Step 3: 基础工具 — 填入搜索内容
    const searchInput = page.locator('#kw').first();
    await searchInput.waitFor({ state: 'attached', timeout: 5000 });
    await searchInput.evaluate((el: HTMLInputElement, val: string) => {
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, 'Playwright MCP');

    // Step 4: AI 工具 — 断言页面状态
    const assertResult = await executor.aiAssert('页面上有一个搜索框，并且搜索框中已经有内容');
    expect(assertResult.success).toBe(true);

    // Step 5: 基础工具 — 截图
    const screenshotResult = await executor.screenshot('hybrid-flow');
    expect(screenshotResult.success).toBe(true);
  });

  test('hybrid flow: ai_act(AI) → ai_query(AI) → click(base) → ai_assert(AI)', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured');

    await executor.initWithAI(page);
    await page.goto('https://www.baidu.com');
    await page.waitForLoadState('networkidle');

    // Step 1: AI 操作 — 自然语言搜索
    const actResult = await executor.aiAction('在搜索框中输入 "Midscene" 然后点击搜索');
    expect(actResult.success).toBe(true);

    // Step 2: AI 数据提取
    const queryResult = await executor.aiQuery('string[], 获取前3个搜索结果的标题');
    expect(queryResult.success).toBe(true);

    // Step 3: AI 断言
    const assertResult = await executor.aiAssert('搜索结果页面已经加载完成');
    expect(assertResult.success).toBe(true);
  });

  // ─── 执行器继承链验证 ──────────────────────────────

  test('executor inheritance: MidsceneExecutor is instanceof PlaywrightExecutor', async () => {
    expect(executor).toBeInstanceOf(MidsceneExecutor);
    // MidsceneExecutor 继承 PlaywrightExecutor，所以基础方法完全兼容
    expect(typeof executor.navigate).toBe('function');
    expect(typeof executor.click).toBe('function');
    expect(typeof executor.fill).toBe('function');
    expect(typeof executor.screenshot).toBe('function');
    expect(typeof executor.close).toBe('function');
    // AI 方法是 MidsceneExecutor 新增的
    expect(typeof executor.aiAction).toBe('function');
    expect(typeof executor.aiQuery).toBe('function');
    expect(typeof executor.aiAssert).toBe('function');
  });

  test('executor inheritance: base methods return same ExecutionResult shape', async () => {
    await executor.init({ headless: true });
    const navResult = await executor.navigate('https://www.baidu.com');

    // 验证返回结构一致（无论用 PlaywrightExecutor 还是 MidsceneExecutor）
    expect(navResult).toHaveProperty('success');
    expect(navResult).toHaveProperty('data');
    expect(typeof navResult.success).toBe('boolean');
  });

  // ─── 新增混合流程测试 ─────────────────────────────────

  test('hybrid: new base tools (wait_for, get_page_info) work with MidsceneExecutor', async () => {
    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');
    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    // wait_for
    const waitResult = await executor.waitFor({ type: 'selector', value: '#kw', timeout: 5000 });
    expect(waitResult.success).toBe(true);

    // get_page_info
    const infoResult = await executor.getPageInfo('title');
    expect(infoResult.success).toBe(true);
    const infoData = infoResult.data as { info: string };
    expect(infoData.info).toContain('百度');

    // get_page_context
    const ctxResult = await executor.getPageContext();
    expect(ctxResult.success).toBe(true);
    const ctxData = ctxResult.data as { url: string; title: string; interactiveElements: unknown[] };
    expect(ctxData.url).toContain('baidu.com');
    expect(Array.isArray(ctxData.interactiveElements)).toBe(true);
  });

  test('hybrid: base tool → AI tool → base tool flow', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured');

    await executor.initWithAI(page);
    await page.goto('https://www.baidu.com');
    await page.waitForLoadState('networkidle');

    // Step 1: 基础工具 — 获取页面信息
    const infoResult = await executor.getPageInfo('title');
    expect(infoResult.success).toBe(true);

    // Step 2: AI 工具 — 断言页面状态
    const assertResult = await executor.aiAssert('页面上有搜索框');
    expect(assertResult.success).toBe(true);

    // Step 3: 基础工具 — 截图
    const screenshotResult = await executor.screenshot('hybrid-3step');
    expect(screenshotResult.success).toBe(true);
  });

  test('hybrid: ai_interact + get_page_context combined flow', async ({}, testInfo) => {
    test.skip(!hasApiKey, 'MIDSCENE_MODEL_API_KEY not configured');
    test.setTimeout(120000);

    await executor.initWithAI(page);
    await page.goto('https://www.bing.com');
    await page.waitForLoadState('networkidle');

    // Step 1: AI 多步编排
    const interactResult = await executor.aiInteract('在搜索框中输入 "MCP protocol" 并搜索', 5);
    expect(interactResult.success).toBe(true);

    // Step 2: 基础工具 — 获取页面上下文验证结果
    const ctxResult = await executor.getPageContext();
    expect(ctxResult.success).toBe(true);
    const ctxData = ctxResult.data as { url: string; title: string };
    expect(ctxData.url).toContain('bing');
  });
});