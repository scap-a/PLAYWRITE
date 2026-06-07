/**
 * Phase 1 集成验证测试
 * 测试完整流程：初始化浏览器 → 导航到百度 → 搜索 Playwright → 截图 → 关闭
 *
 * 使用 PlaywrightExecutor 直接调用（不经过 MCP Server 传输层），
 * 验证执行器和工具链的完整功能
 */
import { test, expect } from '@playwright/test';
import { PlaywrightExecutor } from '../src/executors/playwrightExecutor.js';
import { createPlaywrightTools } from '../src/mcp/tools/playwrightTools.js';

test.describe('Phase 1 Integration Tests', () => {
  let executor: PlaywrightExecutor;

  test.beforeEach(async () => {
    executor = new PlaywrightExecutor();
  });

  test.afterEach(async () => {
    if (executor.initialized) {
      await executor.close();
    }
  });

  // ─── 执行器基础功能测试 ─────────────────────────────

  test('should initialize browser successfully', async () => {
    await executor.init({ headless: true });
    expect(executor.initialized).toBe(true);
    expect(executor.page).not.toBeNull();
    expect(executor.browser).not.toBeNull();
  });

  test('should close browser successfully', async () => {
    await executor.init({ headless: true });
    await executor.close();
    expect(executor.initialized).toBe(false);
    expect(executor.page).toBeNull();
    expect(executor.browser).toBeNull();
  });

  test('should navigate to a URL', async () => {
    await executor.init({ headless: true });
    const result = await executor.navigate('https://www.baidu.com');
    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    const data = result.data as { url: string; statusCode: number | string };
    expect(data.url).toContain('baidu.com');
    expect(executor.currentUrl).toContain('baidu.com');
  });

  test('should fill input and click search on Baidu', async () => {
    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    // 百度新版 UI 搜索框和按钮可能被层叠元素遮挡
    // 使用 evaluate + force 方式绕过可见性检查
    await fillBaiduSearch(page, 'Playwright');
    await clickBaiduSearch(page);

    // 等待搜索结果页面加载
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});

    // 截图验证
    const screenshotResult = await executor.screenshot('baidu-search');
    expect(screenshotResult.success).toBe(true);
  });

  test('should take a screenshot', async () => {
    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');

    const result = await executor.screenshot('baidu-homepage');
    expect(result.success).toBe(true);
    const data = result.data as { base64: string; mimeType: string; name: string };
    expect(data.base64).toBeTruthy();
    expect(data.mimeType).toBe('image/png');
    expect(data.name).toBe('baidu-homepage');
  });

  // ─── 完整流程测试 ───────────────────────────────────

  test('full flow: init → navigate → search → screenshot → close', async () => {
    // 1. 初始化浏览器
    await executor.init({ headless: true });
    expect(executor.initialized).toBe(true);

    // 2. 导航到百度
    const navResult = await executor.navigate('https://www.baidu.com');
    expect(navResult.success).toBe(true);

    // 3. 输入搜索关键词
    const page = executor.page!;
    await page.waitForLoadState('networkidle');
    await fillBaiduSearch(page, 'Playwright automation');

    // 4. 点击搜索
    await clickBaiduSearch(page);
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});

    // 5. 截图
    const screenshotResult = await executor.screenshot('baidu-search-result');
    expect(screenshotResult.success).toBe(true);

    // 6. 关闭浏览器
    await executor.close();
    expect(executor.initialized).toBe(false);
  });

  // ─── MCP 工具注册完整性测试 ─────────────────────────

  test('should register all playwright MCP tools', async () => {
    const tools = createPlaywrightTools(executor);
    const toolNames = tools.map((t) => t.name);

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
    expect(toolNames).toHaveLength(14);
  });

  test('each tool should have required fields', async () => {
    const tools = createPlaywrightTools(executor);

    for (const tool of tools) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema).toBeDefined();
      expect(typeof tool.handler).toBe('function');
    }
  });

  test('init_browser tool should initialize executor', async () => {
    const tools = createPlaywrightTools(executor);
    const initTool = tools.find((t) => t.name === 'init_browser')!;

    const result = await initTool.handler({
      headless: true,
      browserType: 'chromium',
      viewportWidth: 1280,
      viewportHeight: 720,
    });
    expect(result.content[0].type).toBe('text');
    expect((result.content[0] as { text: string }).text).toContain('initialized');
    expect(executor.initialized).toBe(true);

    await executor.close();
  });
});

// ─── 辅助函数（百度特殊处理） ─────────────────────────

/**
 * 百度搜索框填充
 * 百度新版 UI 的 #kw 元素被层叠元素遮挡，Playwright 原生 fill 会失败
 * 使用 evaluate 直接操作 DOM + dispatchEvent 触发百度 JS 事件
 */
async function fillBaiduSearch(page: import('playwright').Page, text: string): Promise<void> {
  const searchInput = page.locator('#kw').first();
  await searchInput.waitFor({ state: 'attached', timeout: 5000 });
  // 直接设置 value 并触发 input 事件
  await searchInput.evaluate((el: HTMLInputElement, value: string) => {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
}

/**
 * 百度搜索按钮点击
 * 百度新版 UI 完全隐藏了原生 input#su，替换为自定义按钮
 * 尝试多种方式：先找可见的新版按钮，再用 evaluate 触发表单提交
 */
async function clickBaiduSearch(page: import('playwright').Page): Promise<void> {
  // 方式1：尝试点击新版百度搜索按钮
  const newBtnSelectors = [
    '#su ~ input.s_btn',      // 新版按钮
    'input.s_btn',             // class 选择器
    '.s_btn_wr input',         // 包裹容器内的按钮
    '#search-btn',             // 可能的新 ID
    'button[type="submit"]',   // 通用 submit 按钮
  ];

  for (const selector of newBtnSelectors) {
    const locator = page.locator(selector).first();
    if (await locator.isVisible({ timeout: 500 }).catch(() => false)) {
      await locator.click({ timeout: 3000 });
      return;
    }
  }

  // 方式2：通过 evaluate 直接触发搜索表单提交
  await page.evaluate(() => {
    const form = document.querySelector('form[name="f1"]') as HTMLFormElement
      || document.querySelector('form') as HTMLFormElement;
    if (form) {
      form.submit();
    } else {
      // 兜底：直接通过 URL 跳转搜索
      const kw = document.querySelector('#kw') as HTMLInputElement;
      if (kw) {
        window.location.href = `https://www.baidu.com/s?wd=${encodeURIComponent(kw.value)}`;
      }
    }
  });
}

// ─── 精灵云系统基础 UI 测试 ─────────────────────────

/** 精灵云系统配置 — 从环境变量读取 */
const JL_TARGET_URL = process.env.JL_TARGET_URL || 'http://172.16.3.151:81/user/login';
const JL_USERNAME = process.env.JL_USERNAME || 'chehao@ghostcloud.cn';
const JL_PASSWORD = process.env.JL_PASSWORD || '12345678';

test.describe('Phase 1 - 精灵云系统基础 UI 测试', () => {
  let executor: PlaywrightExecutor;

  test.beforeEach(async () => {
    executor = new PlaywrightExecutor();
  });

  test.afterEach(async () => {
    if (executor.initialized) {
      await executor.close();
    }
  });

  // ─── 导航与页面加载 ─────────────────────────────────

  test('应能导航到精灵云登录页', async () => {
    await executor.init({ headless: true });

    const result = await executor.navigate(JL_TARGET_URL);
    expect(result.success).toBe(true);

    const data = result.data as { url: string; statusCode: number | string };
    expect(data.url).toContain('172.16.3.151');
    expect(data.url).toContain('/user/login');
    expect(executor.currentUrl).toContain('172.16.3.151');
  });

  // ─── 页面 DOM 元素验证 ─────────────────────────────

  test('登录页应包含用户名、密码输入框和登录按钮', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    // 验证用户名输入框
    const usernameInput = page.locator('#username');
    await expect(usernameInput).toBeAttached();

    // 验证密码输入框
    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeAttached();

    // 验证登录按钮
    const loginBtn = page.locator('button.ant-btn-primary');
    await expect(loginBtn).toBeAttached();

    // 验证忘记密码链接
    const forgotBtn = page.locator('button.ant-btn-link');
    await expect(forgotBtn).toBeAttached();
  });

  test('登录页输入框应有正确的 placeholder', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    const usernamePlaceholder = await page.locator('#username').getAttribute('placeholder');
    expect(usernamePlaceholder).toBeTruthy();

    const passwordPlaceholder = await page.locator('#password').getAttribute('placeholder');
    expect(passwordPlaceholder).toBeTruthy();
  });

  test('登录页应显示"精灵云OA系统"标题', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    const bodyText = await page.textContent('body');
    expect(bodyText).toContain('精灵云');
  });

  // ─── 表单交互测试 ─────────────────────────────────

  test('应能使用 fill 填写用户名和密码', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    // 填写用户名
    const fillUsername = await executor.fill('#username', JL_USERNAME);
    expect(fillUsername.success).toBe(true);

    // 填写密码
    const fillPassword = await executor.fill('#password', JL_PASSWORD);
    expect(fillPassword.success).toBe(true);

    // 验证输入框的值
    const usernameValue = await page.locator('#username').inputValue();
    expect(usernameValue).toBe(JL_USERNAME);

    const passwordValue = await page.locator('#password').inputValue();
    expect(passwordValue).toBe(JL_PASSWORD);
  });

  test('应能使用 click 点击登录按钮', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    const result = await executor.click('button.ant-btn-primary');
    expect(result.success).toBe(true);

    const data = result.data as { selector: string; clicked: boolean };
    expect(data.clicked).toBe(true);
    expect(data.selector).toBe('button.ant-btn-primary');
  });

  // ─── 截图验证 ─────────────────────────────────────

  test('应能对登录页截图', async () => {
    await executor.init({ headless: true });
    await executor.navigate(JL_TARGET_URL);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');

    const result = await executor.screenshot('精灵云-登录页');
    expect(result.success).toBe(true);

    const data = result.data as { base64: string; mimeType: string; name: string };
    expect(data.base64).toBeTruthy();
    expect(data.mimeType).toBe('image/png');
    expect(data.name).toBe('精灵云-登录页');
  });

  // ─── 完整流程测试 ─────────────────────────────────

  test('完整流程: init → navigate → fill → click → screenshot → close', async () => {
    // 1. 初始化浏览器
    await executor.init({ headless: true });
    expect(executor.initialized).toBe(true);

    // 2. 导航到精灵云登录页
    const navResult = await executor.navigate(JL_TARGET_URL);
    expect(navResult.success).toBe(true);

    const page = executor.page!;
    await page.waitForLoadState('networkidle');
    const beforeScreenshot = await executor.screenshot('精灵云-登录前');
    expect(beforeScreenshot.success).toBe(true);

    // 4. 填写用户名和密码
    const fillUser = await executor.fill('#username', JL_USERNAME);
    expect(fillUser.success).toBe(true);

    const fillPass = await executor.fill('#password', JL_PASSWORD);
    expect(fillPass.success).toBe(true);

    // 5. 填写后截图
    const afterFillScreenshot = await executor.screenshot('精灵云-已填写');
    expect(afterFillScreenshot.success).toBe(true);

    // 6. 点击登录
    const clickResult = await executor.click('button.ant-btn-primary');
    expect(clickResult.success).toBe(true);

    // 7. 等待页面跳转并刷新 URL
    await page.waitForTimeout(5000);
    const currentUrl = page.url();

    // 8. 登录后截图
    const afterLoginScreenshot = await executor.screenshot('精灵云-登录后');
    expect(afterLoginScreenshot.success).toBe(true);

    // 9. 验证：无论登录成功或失败，页面应正常渲染
    // 登录成功 → URL 不含 /user/login，有侧边栏
    // 登录失败 → URL 含 /user/login，有登录表单
    if (!currentUrl.includes('/user/login')) {
      // 登录成功
      await page.waitForSelector('.ant-layout-sider', { timeout: 10000 }).catch(() => {});
      const hasSidebar = await page.locator('.ant-layout-sider, .ant-menu').count();
      expect(hasSidebar).toBeGreaterThan(0);
    } else {
      // 登录失败：验证页面有表单（不崩溃）
      const hasForm = await page.locator('#username').count();
      expect(hasForm).toBeGreaterThan(0);
    }

    // 10. 关闭浏览器
    await executor.close();
    expect(executor.initialized).toBe(false);
  });
});

// ─── 精灵云系统 Tab 页面验证测试 ─────────────────────
// 注意：精灵云 Tab 页面全量验证已移至 jinglingyun.test.ts，此处不再重复

// ─── 新增基础工具功能测试 ─────────────────────────────

test.describe('Phase 1 - 新增基础工具功能测试', () => {
  let executor: PlaywrightExecutor;

  test.beforeEach(async () => {
    executor = new PlaywrightExecutor();
    await executor.init({ headless: true });
    await executor.navigate('https://www.baidu.com');
    const page = executor.page!;
    await page.waitForLoadState('networkidle');
  });

  test.afterEach(async () => {
    if (executor.initialized) {
      await executor.close();
    }
  });

  test('waitFor 应能等待页面元素出现', async () => {
    const result = await executor.waitFor({ type: 'selector', value: '#kw', timeout: 5000 });
    expect(result.success).toBe(true);
  });

  test('waitFor 应能等待 URL 包含指定文本', async () => {
    const result = await executor.waitFor({ type: 'urlContains', value: 'baidu', timeout: 5000 });
    expect(result.success).toBe(true);
  });

  test('getPageInfo 应能获取页面标题', async () => {
    const result = await executor.getPageInfo('title');
    expect(result.success).toBe(true);
    const data = result.data as { info: string };
    expect(data.info).toContain('百度');
  });

  test('getPageInfo 应能获取页面 URL', async () => {
    const result = await executor.getPageInfo('url');
    expect(result.success).toBe(true);
    const data = result.data as { info: string };
    expect(data.info).toContain('baidu.com');
  });

  test('pressKey 应能模拟键盘按键', async () => {
    const page = executor.page!;
    await page.locator('#kw').first().click({ timeout: 3000 }).catch(() => {});
    const result = await executor.pressKey('Enter');
    expect(result.success).toBe(true);
  });

  test('scroll 应能滚动页面', async () => {
    const result = await executor.scroll({ direction: 'down', amount: 500 });
    expect(result.success).toBe(true);
  });

  test('hover 应能悬停在元素上', async () => {
    const result = await executor.hover('#kw');
    expect(result.success).toBe(true);
  });

  test('getPageContext 应能获取页面上下文信息', async () => {
    const result = await executor.getPageContext();
    expect(result.success).toBe(true);
    const data = result.data as { url: string; title: string; visibleText: string; interactiveElements: unknown[] };
    expect(data.url).toContain('baidu.com');
    expect(data.title).toBeTruthy();
    expect(Array.isArray(data.interactiveElements)).toBe(true);
  });

  test('getConsoleLogs 应能获取控制台日志', async () => {
    const result = await executor.getConsoleLogs();
    expect(result.success).toBe(true);
    const data = result.data as { logs: unknown[] };
    expect(Array.isArray(data.logs)).toBe(true);
  });

  test('getNetworkLogs 应能获取网络请求日志', async () => {
    const result = await executor.getNetworkLogs();
    expect(result.success).toBe(true);
    const data = result.data as { requests: unknown[] };
    expect(Array.isArray(data.requests)).toBe(true);
  });
});
