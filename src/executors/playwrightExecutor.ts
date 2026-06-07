import { chromium, type Browser, type BrowserContext, type Page, type Request, type ConsoleMessage } from 'playwright';
import { BaseExecutor, type ExecutionResult } from './baseExecutor.js';
import type { WaitCondition, PageInfoQuery, PageContextOptions, ConsoleLogEntry, NetworkLogEntry } from '../mcp/types.js';

/**
 * Playwright 执行器实现
 * 继承 BaseExecutor，使用 Playwright 驱动浏览器操作
 */
export class PlaywrightExecutor extends BaseExecutor {
  private _browser: Browser | null = null;
  private _context: BrowserContext | null = null;
  private _page: Page | null = null;

  /** 控制台日志缓存 */
  private _consoleLogs: ConsoleLogEntry[] = [];

  /** 网络请求日志缓存 */
  private _networkLogs: NetworkLogEntry[] = [];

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

    // 注册控制台日志监听
    this._page.on('console', (msg: ConsoleMessage) => {
      const type = msg.type() as ConsoleLogEntry['type'];
      if (type === 'error' || type === 'warning' || type === 'info' || type === 'log') {
        this._consoleLogs.push({ type, text: msg.text(), timestamp: Date.now() });
      }
    });
    this._page.on('pageerror', (err: Error) => {
      this._consoleLogs.push({ type: 'error', text: err.message, timestamp: Date.now() });
    });

    // 注册网络请求监听
    this._page.on('request', (req: Request) => {
      this._networkLogs.push({
        url: req.url(),
        method: req.method(),
        status: -1,
        duration: 0,
        _startTime: Date.now(),
      } as NetworkLogEntry & { _startTime: number });
    });
    this._page.on('response', async (res) => {
      const req = res.request();
      const entry = this._networkLogs.find(
        (e) => e.url === req.url() && e.method === req.method() && (e as NetworkLogEntry & { _startTime?: number })._startTime
      );
      if (entry) {
        const startTime = (entry as NetworkLogEntry & { _startTime: number })._startTime;
        entry.status = res.status();
        entry.duration = Date.now() - startTime;
        delete (entry as NetworkLogEntry & { _startTime?: number })._startTime;
      }
    });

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
      this._consoleLogs = [];
      this._networkLogs = [];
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

  // ─── 新增：等待/查询/交互操作 ─────────────────────

  async waitFor(condition: WaitCondition): Promise<ExecutionResult> {
    return this._execute('waitFor', async () => {
      this._ensureInitialized();
      const timeout = condition.timeout ?? 10000;

      switch (condition.type) {
        case 'selector': {
          if (!condition.value) throw new Error('selector type requires a value');
          await this._page!.waitForSelector(condition.value, { state: 'visible', timeout });
          return { condition: condition.type, selector: condition.value, satisfied: true };
        }
        case 'url': {
          if (!condition.value) throw new Error('url type requires a value');
          await this._page!.waitForURL(condition.value, { timeout });
          this._currentUrl = this._page!.url();
          return { condition: condition.type, url: this._currentUrl, satisfied: true };
        }
        case 'networkidle': {
          await this._page!.waitForLoadState('networkidle', { timeout });
          return { condition: condition.type, satisfied: true };
        }
        case 'timeout': {
          const ms = condition.timeout ?? 1000;
          await this._page!.waitForTimeout(ms);
          return { condition: condition.type, waitedMs: ms, satisfied: true };
        }
        default:
          throw new Error(`Unknown wait type: ${condition.type}`);
      }
    });
  }

  async getPageInfo(query: PageInfoQuery): Promise<ExecutionResult> {
    return this._execute('getPageInfo', async () => {
      this._ensureInitialized();
      const page = this._page!;

      switch (query.type) {
        case 'url':
          return { type: query.type, value: page.url() };
        case 'title':
          return { type: query.type, value: await page.title() };
        case 'text': {
          if (!query.selector) throw new Error('text type requires a selector');
          const text = await page.locator(query.selector).first().textContent({ timeout: 5000 });
          return { type: query.type, selector: query.selector, value: text };
        }
        case 'attribute': {
          if (!query.selector) throw new Error('attribute type requires a selector');
          if (!query.attribute) throw new Error('attribute type requires an attribute name');
          const attrValue = await page.locator(query.selector).first().getAttribute(query.attribute, { timeout: 5000 });
          return { type: query.type, selector: query.selector, attribute: query.attribute, value: attrValue };
        }
        case 'visible': {
          if (!query.selector) throw new Error('visible type requires a selector');
          const isVisible = await page.locator(query.selector).first().isVisible().catch(() => false);
          return { type: query.type, selector: query.selector, value: isVisible };
        }
        case 'count': {
          if (!query.selector) throw new Error('count type requires a selector');
          const count = await page.locator(query.selector).count();
          return { type: query.type, selector: query.selector, value: count };
        }
        default:
          throw new Error(`Unknown query type: ${query.type}`);
      }
    });
  }

  async pressKey(key: string): Promise<ExecutionResult> {
    return this._execute('pressKey', async () => {
      this._ensureInitialized();
      await this._page!.keyboard.press(key);
      return { key, pressed: true };
    });
  }

  async scroll(direction: 'up' | 'down' | 'left' | 'right', selector?: string, amount?: number): Promise<ExecutionResult> {
    return this._execute('scroll', async () => {
      this._ensureInitialized();
      const scrollAmount = amount ?? 300;

      const deltas: Record<string, [number, number]> = {
        up: [0, -scrollAmount],
        down: [0, scrollAmount],
        left: [-scrollAmount, 0],
        right: [scrollAmount, 0],
      };
      const [deltaX, deltaY] = deltas[direction] ?? [0, 0];

      if (selector) {
        const locator = this._page!.locator(selector).first();
        await locator.evaluate((el: HTMLElement, delta: { dx: number; dy: number }) => {
          el.scrollBy(delta.dx, delta.dy);
        }, { dx: deltaX, dy: deltaY });
      } else {
        await this._page!.mouse.wheel(deltaX, deltaY);
      }

      return { direction, selector, amount: scrollAmount, scrolled: true };
    });
  }

  async hover(selector: string): Promise<ExecutionResult> {
    return this._execute('hover', async () => {
      this._ensureInitialized();
      await this._page!.hover(selector, {
        timeout: parseInt(process.env.ACTION_TIMEOUT || '10000', 10),
      });
      return { selector, hovered: true };
    });
  }

  // ─── 新增：状态感知操作 ───────────────────────────

  async getPageContext(options?: PageContextOptions): Promise<ExecutionResult> {
    return this._execute('getPageContext', async () => {
      this._ensureInitialized();
      const includeText = options?.includeText ?? true;
      const includeElements = options?.includeElements ?? true;
      const maxLength = options?.maxLength ?? 2000;

      const context = await this._page!.evaluate((opts) => {
        const result: Record<string, unknown> = {};
        result.url = window.location.href;
        result.title = document.title;

        if (opts.includeText) {
          const body = document.body.cloneNode(true) as HTMLElement;
          body.querySelectorAll('script, style, noscript').forEach(el => el.remove());
          result.visibleText = (body.innerText || '').substring(0, opts.maxLength);
        }

        if (opts.includeElements) {
          const elements = Array.from(
            document.querySelectorAll('button, a, input, select, textarea, [role="button"], [onclick]')
          ).slice(0, 50).map(el => ({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().substring(0, 50),
            type: el.getAttribute('type') || undefined,
            placeholder: el.getAttribute('placeholder') || undefined,
            id: el.id || undefined,
            className: (el.className && typeof el.className === 'string')
              ? el.className.split(' ').slice(0, 3).join(' ') : undefined,
          }));
          result.interactiveElements = elements;
        }

        return result;
      }, { includeText, includeElements, maxLength });

      return context;
    });
  }

  async getConsoleLogs(type?: 'error' | 'warning' | 'all'): Promise<ExecutionResult> {
    return this._execute('getConsoleLogs', async () => {
      const filterType = type ?? 'all';
      const logs = filterType === 'all'
        ? this._consoleLogs
        : this._consoleLogs.filter(l => l.type === filterType);
      return { type: filterType, count: logs.length, logs };
    });
  }

  async getNetworkLogs(): Promise<ExecutionResult> {
    return this._execute('getNetworkLogs', async () => {
      // 只返回已完成（有状态码）的请求
      const completed = this._networkLogs.filter(e => e.status > 0);
      return { count: completed.length, logs: completed };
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
