import type { Page } from 'playwright';
import { PlaywrightExecutor } from './playwrightExecutor.js';
import type { ExecutionResult } from './baseExecutor.js';

/**
 * Midscene.js AI Agent 类型
 * 使用动态 import 避免编译时类型依赖问题
 */
type PlaywrightAgentType = import('@midscene/web/playwright').PlaywrightAgent;

/**
 * Midscene 执行器
 * 继承 PlaywrightExecutor，在其基础上添加 AI 自然语言操作能力
 *
 * 架构说明：
 * - 继承 PlaywrightExecutor 的所有基础操作（navigate/click/fill/screenshot）
 * - 新增 AI 操作：aiAction（自然语言操作）、aiQuery（数据提取）、aiAssert（断言）
 * - 保持与 PlaywrightExecutor 的完全兼容（面向接口编程）
 *
 * 🔜 Phase 3: 混合执行器将在这里注入缓存逻辑
 * 🔜 Phase 4: 设备适配器将替换直接的 Playwright 调用
 * 🔜 Phase 5: 自愈装饰器将包装这个方法
 */
export class MidsceneExecutor extends PlaywrightExecutor {
  /** Midscene AI Agent 实例 */
  private _agent: PlaywrightAgentType | null = null;

  /** AI Agent 是否已初始化 */
  private _aiInitialized = false;

  /** 获取 AI Agent 实例 */
  get agent(): PlaywrightAgentType | null {
    return this._agent;
  }

  /** 获取 AI 是否已初始化 */
  get aiInitialized(): boolean {
    return this._aiInitialized;
  }

  // ─── 生命周期 ─────────────────────────────────────

  /**
   * 初始化浏览器 + AI Agent
   * 先调用父类 init() 启动浏览器，再创建 Midscene Agent
   */
  override async init(options?: Record<string, unknown>): Promise<void> {
    // 调用父类初始化浏览器
    await super.init(options);

    // 创建 Midscene AI Agent
    if (this.page && !this._aiInitialized) {
      await this._initAgent(this.page, options);
    }
  }

  /**
   * 使用已有的 Page 初始化 AI Agent（用于测试场景）
   * 允许从外部传入已创建的 page，不重复启动浏览器
   */
  async initWithAI(page: Page, options?: Record<string, unknown>): Promise<void> {
    console.log('[MidsceneExecutor] Initializing with existing page + AI Agent');

    // 动态导入 Midscene
    const { PlaywrightAgent } = await import('@midscene/web/playwright');

    // 构建 modelConfig（从环境变量或 options 读取）
    const modelConfig = this._buildModelConfig(options);

    this._agent = new PlaywrightAgent(page, {
      modelConfig: Object.keys(modelConfig).length > 0 ? modelConfig : undefined,
      generateReport: true,
    });

    this._aiInitialized = true;
    console.log('[MidsceneExecutor] AI Agent initialized successfully');
  }

  override async close(): Promise<void> {
    // 先销毁 AI Agent
    if (this._agent) {
      try {
        // Midscene Agent 有 destroy 方法
        if (typeof (this._agent as unknown as { destroy?: () => Promise<void> }).destroy === 'function') {
          await (this._agent as unknown as { destroy: () => Promise<void> }).destroy();
        }
      } catch (error) {
        console.error('[MidsceneExecutor] Error destroying agent:', error);
      }
      this._agent = null;
      this._aiInitialized = false;
    }

    // 再关闭浏览器
    await super.close();
  }

  // ─── AI 核心方法 ─────────────────────────────────────

  /**
   * AI 自然语言操作
   * 使用 Midscene 的 aiAct() 执行自然语言描述的 UI 操作
   *
   * @param instruction 自然语言指令，如 "在搜索框输入 Playwright 并点击搜索"
   * @returns 执行结果
   *
   * 🔜 Phase 5: 自愈装饰器将包装这个方法，添加失败重试机制
   */
  async aiAction(instruction: string): Promise<ExecutionResult> {
    return this._executeAI('aiAction', async () => {
      this._ensureAIInitialized();
      const result = await this._agent!.aiAct(instruction);
      return { instruction, result: result ?? undefined };
    });
  }

  /**
   * AI 自然语言数据提取
   * 使用 Midscene 的 aiQuery() 从页面提取结构化数据
   *
   * @param query 数据需求描述，如 "{title: string, price: number}[] 获取商品列表"
   * @returns 提取的数据
   */
  async aiQuery<T = unknown>(query: string): Promise<ExecutionResult> {
    return this._executeAI('aiQuery', async () => {
      this._ensureAIInitialized();
      const result = await this._agent!.aiQuery<T>(query);
      return { query, data: result };
    });
  }

  /**
   * AI 自然语言断言
   * 使用 Midscene 的 aiAssert() 验证页面状态
   *
   * @param assertion 断言描述，如 "页面上有至少一个搜索结果"
   * @param errorMsg 断言失败时的自定义错误消息
   * @returns 断言结果
   */
  async aiAssert(assertion: string, errorMsg?: string): Promise<ExecutionResult> {
    return this._executeAI('aiAssert', async () => {
      this._ensureAIInitialized();
      await this._agent!.aiAssert(assertion, errorMsg);
      return { assertion, passed: true };
    });
  }

  // ─── Phase 3 预留：缓存与执行步骤 ─────────────────────

  /**
   * [Phase 3 预留] 获取 AI 执行步骤
   * 返回最近一次 AI 操作的执行步骤详情，用于混合执行中的缓存
   * 🔜 Phase 3: 混合执行器将在这里注入缓存逻辑
   */
  getExecutionSteps(): unknown[] {
    if (!this._agent) {
      return [];
    }
    // Phase 3: 从 agent 获取执行日志
    // const logContent = this._agent._unstableLogContent();
    // return logContent?.steps || [];
    return [];
  }

  // ─── 内部方法 ─────────────────────────────────────

  /** 初始化 AI Agent */
  private async _initAgent(page: Page, options?: Record<string, unknown>): Promise<void> {
    const { PlaywrightAgent } = await import('@midscene/web/playwright');

    const modelConfig = this._buildModelConfig(options);

    this._agent = new PlaywrightAgent(page, {
      modelConfig: Object.keys(modelConfig).length > 0 ? modelConfig : undefined,
      generateReport: true,
    });

    this._aiInitialized = true;
    console.log('[MidsceneExecutor] AI Agent initialized');
  }

  /** 从环境变量和 options 构建 modelConfig */
  private _buildModelConfig(options?: Record<string, unknown>): Record<string, string> {
    const config: Record<string, string> = {};

    // 优先使用 options 中的 modelConfig
    if (options?.modelConfig && typeof options.modelConfig === 'object') {
      Object.assign(config, options.modelConfig);
      return config;
    }

    // 从环境变量读取
    if (process.env.MIDSCENE_MODEL_NAME) config.MIDSCENE_MODEL_NAME = process.env.MIDSCENE_MODEL_NAME;
    if (process.env.MIDSCENE_MODEL_API_KEY) config.MIDSCENE_MODEL_API_KEY = process.env.MIDSCENE_MODEL_API_KEY;
    if (process.env.MIDSCENE_MODEL_BASE_URL) config.MIDSCENE_MODEL_BASE_URL = process.env.MIDSCENE_MODEL_BASE_URL;
    if (process.env.MIDSCENE_MODEL_FAMILY) config.MIDSCENE_MODEL_FAMILY = process.env.MIDSCENE_MODEL_FAMILY;

    return config;
  }

  /** 确保 AI Agent 已初始化 */
  private _ensureAIInitialized(): void {
    if (!this._aiInitialized || !this._agent) {
      throw new Error('AI Agent not initialized. Call init() or initWithAI() first.');
    }
  }

  /**
   * AI 操作统一执行包装器
   * 处理错误、日志、路由回调
   * 🔜 Phase 5: 自愈装饰器将在这里添加重试逻辑
   */
  private async _executeAI(
    action: string,
    fn: () => Promise<unknown>,
  ): Promise<ExecutionResult> {
    // 🔜 Phase 3: Router 拦截点
    await this.onBeforeAction?.(action, {});

    try {
      console.log(`[MidsceneExecutor] AI Executing: ${action}`);
      const data = await fn();
      const result: ExecutionResult = { success: true, data };

      // 🔜 Phase 3: Router 分发点
      await this.onAfterAction?.(action, result);

      console.log(`[MidsceneExecutor] AI ${action} completed successfully`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const result: ExecutionResult = { success: false, error: errorMessage };

      // 🔜 Phase 3: Router 分发点（失败也要通知）
      await this.onAfterAction?.(action, result);

      // 🔜 Phase 5: 自愈能力 — 在这里可以添加重试逻辑
      // if (this._shouldRetry(action, error)) {
      //   return this._retryWithSelfHealing(action, fn);
      // }

      console.error(`[MidsceneExecutor] AI ${action} failed:`, errorMessage);
      return result;
    }
  }
}
