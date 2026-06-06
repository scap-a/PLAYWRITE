import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { BaseExecutor, type ExecutionResult } from './baseExecutor.js';

/**
 * Playwright 执行器实现
 * 继承 BaseExecutor，使用 Playwright 驱动浏览器操作
 */
export class PlaywrightExecutor extends BaseExecutor {
  private _browser: Browser | null = null;
  private _context: BrowserContext | null = null;
  private _page: Page | null = null;

  /** 获取当前 Page 实例（只读） */
  get page(): Page | null {
    return this._page;
  }

  /** 获取当前 Browser 实例（只读） */
  get browser(): Browser | null {
    return this._browser;
  }

  // ─── 生命周期 ─────────────────────────────────────

  async init(options?: Record<string, unknown>): Promise<void> {
    if (this._initialized) {
      console.log('[PlaywrightExecutor] Already initialized, skipping');
      return;
    }

    const headless = (options?.headless ?? process.env.HEADLESS ?? 'true') === 'true';
    const browserType = options?.browserType as string || process.env.BROWSER_TYPE || 'chromium';
    // 支持数字或字符串类型的 viewport 参数
    const viewportWidthRaw = options?.viewportWidth ?? process.env.VIEWPORT_WIDTH ?? 1280;
    const viewportHeightRaw = options?.viewportHeight ?? process.env.VIEWPORT_HEIGHT ?? 720;
    const viewportWidth = typeof viewportWidthRaw === 'number' ? viewportWidthRaw : parseInt(viewportWidthRaw as string, 10);
    const viewportHeight = typeof viewportHeightRaw === 'number' ? viewportHeightRaw : parseInt(viewportHeightRaw as string, 10);

    console.log(`[PlaywrightExecutor] Initializing browser: ${browserType}, headless: ${headless}`);

    // 🔜 Phase 4: 根据 browserType 选择不同浏览器引擎
    // 目前仅支持 chromium，后续可扩展 firefox / webkit
    if (browserType !== 'chromium') {
      console.warn(`[PlaywrightExecutor] Browser type "${browserType}" not yet supported, falling back to chromium`);
    }

    this._browser = await chromium.launch({ headless });
    this._context = await this._browser.newContext({
      viewport: { width: viewportWidth, height: viewportHeight },
    });
    this._page = await this._context.newPage();
    this._initialized = true;

    console.log('[PlaywrightExecutor] Browser initialized successfully');
  }

  async close(): Promise<void> {
    console.log('[PlaywrightExecutor] Closing browser...');

    try {
      if (this._page && !this._page.isClosed()) {
        await this._page.close();
      }
      if (this._context) {
        await this._context.close();
      }
      if (this._browser) {
        await this._browser.close();
      }
    } catch (error) {
      console.error('[PlaywrightExecutor] Error during close:', error);
    } finally {
      this._page = null;
      this._context = null;
      this._browser = null;
      this._initialized = false;
      this._currentUrl = '';
    }
  }

  // ─── 核心操作 ─────────────────────────────────────

  async navigate(url: string): Promise<ExecutionResult> {
    return this._execute('navigate', async () => {
      this._ensureInitialized();
      const response = await this._page!.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
      });
      this._currentUrl = this._page!.url();
      const status = response?.status() ?? 'unknown';
      return { statusCode: status, url: this._currentUrl };
    });
  }

  async click(selector: string): Promise<ExecutionResult> {
    return this._execute('click', async () => {
      this._ensureInitialized();
      await this._page!.click(selector, {
        timeout: parseInt(process.env.ACTION_TIMEOUT || '10000', 10),
      });
      return { selector, clicked: true };
    });
  }

  async fill(selector: string, value: string): Promise<ExecutionResult> {
    return this._execute('fill', async () => {
      this._ensureInitialized();
      await this._page!.fill(selector, value, {
        timeout: parseInt(process.env.ACTION_TIMEOUT || '10000', 10),
      });
      return { selector, filled: true, value };
    });
  }

  async screenshot(name?: string): Promise<ExecutionResult> {
    return this._execute('screenshot', async () => {
      this._ensureInitialized();
      const buffer = await this._page!.screenshot({ type: 'png', fullPage: false });
      const base64 = buffer.toString('base64');
      return { name: name || 'screenshot', base64, mimeType: 'image/png' };
    });
  }

  // ─── 🔜 Phase 3: 页面快照 ───────────────────────

  /**
   * 🔜 Phase 3: 获取页面快照
   * 用于自愈能力中的元素定位修复
   * 注：Playwright 的 accessibility.snapshot() 在较新版本中已移除，
   * Phase 3 将使用 locator.evaluate() 或 page.evaluate() 获取 DOM 快照
   */
  override async getPageSnapshot(): Promise<ExecutionResult> {
    return this._execute('getPageSnapshot', async () => {
      this._ensureInitialized();
      // Phase 3: 使用 page.evaluate() 获取页面结构化信息
      const snapshot = await this._page!.evaluate(() => {
        return document.body.innerHTML;
      });
      return { snapshot };
    });
  }

  // ─── 内部方法 ─────────────────────────────────────

  /** 确保浏览器已初始化 */
  private _ensureInitialized(): void {
    if (!this._initialized || !this._page) {
      throw new Error('Browser not initialized. Call init() first.');
    }
  }

  /**
   * 统一执行包装器：处理错误、日志、路由回调
   * Phase 3 的 Router 将通过 onBeforeAction/onAfterAction 拦截
   */
  private async _execute(
    action: string,
    fn: () => Promise<unknown>,
  ): Promise<ExecutionResult> {
    // 🔜 Phase 3: Router 拦截点
    await this.onBeforeAction?.(action, {});

    try {
      console.log(`[PlaywrightExecutor] Executing: ${action}`);
      const data = await fn();
      const result: ExecutionResult = { success: true, data };

      // 🔜 Phase 3: Router 分发点
      await this.onAfterAction?.(action, result);

      console.log(`[PlaywrightExecutor] ${action} completed successfully`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const result: ExecutionResult = { success: false, error: errorMessage };

      // 🔜 Phase 3: Router 分发点（失败也要通知）
      await this.onAfterAction?.(action, result);

      console.error(`[PlaywrightExecutor] ${action} failed:`, errorMessage);
      return result;
    }
  }
}
