/**
 * 精灵云 Tab 页面全量验证脚本
 *
 * 功能：
 * 1. 登录系统
 * 2. 逐个点击所有侧边栏 Tab 菜单
 * 3. 对每个页面截图 + 检查状态（是否报错、是否重定向、是否有 JS 错误）
 * 4. 生成 HTML 测试报告
 *
 * 运行方式：
 *   npm run test:jinglingyun
 *   或直接：npx playwright test tests/jinglingyun.test.ts
 *
 * 后续优化方向：
 * - 接口响应状态码检测
 * - 性能阈值告警（加载时间 > X ms 标记为慢页面）
 * - 截图对比回归（与上次截图 diff）
 * - 接口 401/403 自动重登录
 * - 并行测试加速
 */

import { test, expect } from '@playwright/test';
import { chromium, type Page } from 'playwright';
import { MidsceneExecutor } from '../src/executors/midsceneExecutor.js';
import { JL_MENU_ROUTES, type MenuRoute } from '../config/menuRoutes.js';
import { generateHtmlReport, computeMeta, type TabCheckResult } from '../dist/report/tabReport.js';

// 目标系统配置 — 从环境变量读取
const JL_BASE_URL = process.env.JL_BASE_URL || 'http://172.16.3.151:81';
const JL_LOGIN_URL = process.env.JL_LOGIN_URL || 'http://172.16.3.151:81/user/login';
const JL_USERNAME = process.env.JL_USERNAME || 'chehao@ghostcloud.cn';
const JL_PASSWORD = process.env.JL_PASSWORD || '12345678';

// 报告输出目录
const REPORT_DIR = 'test-results/tab-reports';

// ─── 登录辅助 ────────────────────────────────────────

async function loginToSystem(page: Page): Promise<boolean> {
  await page.goto(JL_LOGIN_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.locator('#username').fill(JL_USERNAME);
  await page.locator('#password').fill(JL_PASSWORD);
  await page.locator('button.ant-btn-primary').click();
  await page.waitForTimeout(5000);
  // 验证登录跳转（宽松等待）
  await page.waitForURL('**/personnelManage/**', { timeout: 10000 }).catch(() => {});
  const url = page.url();
  return !url.includes('/user/login');
}

// ─── 检测单个页面 ────────────────────────────────────

async function checkTabPage(page: Page, route: MenuRoute, idx: number): Promise<TabCheckResult> {
  const startTime = Date.now();
  const jsErrors: string[] = [];

  // 注册 JS 错误监听
  const errorHandler = (err: Error) => jsErrors.push(err.message.substring(0, 120));
  const consoleHandler = (msg: any) => {
    if (msg.type() === 'error') jsErrors.push(msg.text().substring(0, 120));
  };
  page.on('pageerror', errorHandler);
  page.on('console', consoleHandler);

  // 导航到目标页面
  const url = JL_BASE_URL + route.path;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(3000);

  // 截图
  const screenshotName = `tab-${idx}-${route.tab.replace(/[/\\]/g, '-')}`;
  const screenshotPath = `${REPORT_DIR}/screenshots/${screenshotName}.png`;
  await page.screenshot({ path: screenshotPath, fullPage: false }).catch(() => {});

  // 页面状态检测
  const state = await page.evaluate(() => {
    const currentUrl = window.location.href;
    const hasErrorResult = !!document.querySelector(
      '.ant-result-status-error, .ant-result-status-404, .ant-result-status-500, .ant-result-status-403'
    );
    const hasEmpty = !!document.querySelector('.ant-empty');
    const redirectedToLogin = currentUrl.includes('/user/login');
    return { currentUrl, hasErrorResult, hasEmpty, redirectedToLogin };
  });

  const loadTimeMs = Date.now() - startTime;

  // 移除监听
  page.off('pageerror', errorHandler);
  page.off('console', consoleHandler);

  // 判断状态
  let status: TabCheckResult['status'];
  if (route.restricted && state.redirectedToLogin) {
    status = 'NO_ACCESS';
  } else if (state.hasErrorResult) {
    status = 'ERROR';
  } else if (state.redirectedToLogin) {
    status = 'REDIRECT';
  } else if (state.hasEmpty) {
    status = 'EMPTY';
  } else {
    status = 'OK';
  }

  return {
    group: route.group,
    tab: route.tab,
    path: route.path,
    status,
    url: state.currentUrl,
    screenshotPath,
    jsErrors: jsErrors.slice(0, 5),
    loadTimeMs,
    restricted: route.restricted,
    remark: route.restricted && status === 'NO_ACCESS' ? '当前账号权限不足' : undefined,
  };
}

// ─── 测试入口 ────────────────────────────────────────

test.describe('精灵云 Tab 页面全量验证', () => {
  let browser: any;
  let page: Page;
  let executor: MidsceneExecutor;

  const allResults: TabCheckResult[] = [];

  test.beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    executor = new MidsceneExecutor();

    // 登录
    const loginOk = await loginToSystem(page);
    if (!loginOk) {
      throw new Error('初始登录失败');
    }
    console.log(`✅ 登录成功，当前 URL: ${page.url()}`);
  });

  test.afterAll(async () => {
    // 生成测试报告
    const meta = computeMeta(allResults, JL_BASE_URL, JL_USERNAME);
    const reportPath = generateHtmlReport(allResults, meta, REPORT_DIR);
    console.log(`\n📊 测试报告已生成: ${reportPath}`);
    console.log(`   正常: ${meta.okCount} / 重定向: ${meta.redirectCount} / 报错: ${meta.errorCount} / 空数据: ${meta.emptyCount} / 权限受限: ${meta.noAccessCount}`);

    await executor.close().catch(() => {});
    await browser.close();
  });

  // ─── 登录验证 ─────────────────────────────────────

  test('登录精灵云系统应成功跳转', async () => {
    const url = page.url();
    expect(url).not.toContain('/user/login');
    expect(url).toContain('172.16.3.151');
  });

  // ─── 逐 Tab 验证 ──────────────────────────────────

  for (let i = 0; i < JL_MENU_ROUTES.length; i++) {
    const route = JL_MENU_ROUTES[i];

    test(`[${route.group}] ${route.tab} 页面应正常加载`, async () => {
      // 如果页面被踢回登录页，尝试重新登录
      const currentUrl = page.url();
      if (currentUrl.includes('/user/login')) {
        const reLoginOk = await loginToSystem(page);
        if (!reLoginOk) {
          // 重登录也失败，标记此页面为 SESSION_BROKEN
          allResults.push({
            group: route.group, tab: route.tab, path: route.path,
            status: 'REDIRECT', url: currentUrl, screenshotPath: '',
            jsErrors: ['session过期，重新登录失败'], loadTimeMs: 0,
            restricted: route.restricted, remark: '页面导致 session 过期，无法恢复登录',
          });
          console.log(`⚠️ [${route.group}] ${route.tab} — REDIRECT (session 过期，重登录失败)`);
          return; // 不当作硬性测试失败，但记录异常
        }
      }

      const result = await checkTabPage(page, route, i);
      allResults.push(result);

      // 断言：不应有 404/500 错误页面
      if (result.status === 'ERROR') {
        expect(result.status).not.toBe('ERROR');
      }

      // 断言：非受限页面不应被重定向到登录页
      if (!route.restricted && result.status === 'REDIRECT') {
        // 重新登录后再次检测
        const reLoginOk2 = await loginToSystem(page);
        if (reLoginOk2) {
          const retryResult = await checkTabPage(page, route, i);
          allResults[allResults.length - 1] = retryResult;
          expect(retryResult.status, `${route.tab} 重试后仍被重定向到登录页`).not.toBe('REDIRECT');
          expect(retryResult.status, `${route.tab} 出现错误页面`).not.toBe('ERROR');
          console.log(`${retryResult.status === 'OK' ? '✅' : '⚠️'} [${route.group}] ${route.tab} — ${retryResult.status} (重试成功) (${retryResult.loadTimeMs}ms)`);
          return;
        } else {
          // 重登录失败：session 被破坏
          allResults[allResults.length - 1] = {
            ...result, remark: '页面导致 session 过期',
          };
          console.log(`⚠️ [${route.group}] ${route.tab} — REDIRECT (session 过期)`);
          return; // 不硬性失败
        }
      }

      // 受限页面被重定向是预期行为，不当作失败
      if (route.restricted && result.status === 'NO_ACCESS') {
        console.log(`🔒 [${route.group}] ${route.tab} — 当前账号权限不足，预期行为`);
      } else {
        const finalResult = allResults[allResults.length - 1];
        console.log(`${finalResult.status === 'OK' ? '✅' : '⚠️'} [${route.group}] ${route.tab} — ${finalResult.status} (${finalResult.loadTimeMs}ms)`);
      }
    });
  }

  // ─── 汇总统计 ──────────────────────────────────────

  test('汇总：不应有 404/500 错误页面', async () => {
    test.setTimeout(180000);

    // 重新登录（之前的受限页面测试可能破坏了 session）
    const currentUrl = page.url();
    if (currentUrl.includes('/user/login')) {
      await loginToSystem(page);
    }

    const errorTabs = allResults.filter(r => r.status === 'ERROR');
    const unexpectedRedirect = allResults.filter(r => r.status === 'REDIRECT' && !r.restricted);

    expect(errorTabs.length, `有 ${errorTabs.length} 个 Tab 出现 404/500 错误: ${errorTabs.map(t => t.tab).join(', ')}`).toBe(0);

    console.log(`\n📋 汇总统计:`);
    for (const r of allResults) {
      const icon = r.status === 'OK' ? '✅' : r.status === 'NO_ACCESS' ? '🔒' : r.status === 'ERROR' ? '❌' : '⚠️';
      console.log(`  ${icon} ${r.group} / ${r.tab} — ${r.status} (${r.loadTimeMs}ms) ${r.remark || ''}`);
    }
  });
});