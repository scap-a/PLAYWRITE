/**
 * 测试报告生成器
 * 将 Tab 页面验证结果输出为 HTML 报告
 */

import { writeFileSync } from 'fs';
import { resolve } from 'path';

/** 单个 Tab 的检测结果 */
export interface TabCheckResult {
  group: string;
  tab: string;
  path: string;
  status: 'OK' | 'REDIRECT' | 'ERROR' | 'EMPTY' | 'NO_ACCESS';
  url: string;
  screenshotPath?: string;
  jsErrors: string[];
  loadTimeMs: number;
  restricted?: boolean;
  remark?: string;
}

/** 报告元信息 */
export interface ReportMeta {
  timestamp: string;
  baseUrl: string;
  username: string;
  totalTabs: number;
  okCount: number;
  errorCount: number;
  redirectCount: number;
  emptyCount: number;
  noAccessCount: number;
}

/**
 * 生成 HTML 测试报告并写入文件
 */
export function generateHtmlReport(results: TabCheckResult[], meta: ReportMeta, outputDir: string): string {
  const reportPath = resolve(outputDir, `tab-test-report-${meta.timestamp.replace(/[:.]/g, '-')}.html`);

  const statusIcon = (status: string) => {
    switch (status) {
      case 'OK': return '✅';
      case 'ERROR': return '❌';
      case 'REDIRECT': return '⚠️';
      case 'EMPTY': return '📭';
      case 'NO_ACCESS': return '🔒';
      default: return '❓';
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'OK': return '#52c41a';
      case 'ERROR': return '#f5222d';
      case 'REDIRECT': return '#faad14';
      case 'EMPTY': return '#8c8c8c';
      case 'NO_ACCESS': return '#1890ff';
      default: return '#8c8c8c';
    }
  };

  const rows = results.map(r => `
    <tr>
      <td>${r.group}</td>
      <td>${r.tab}</td>
      <td style="color:${statusColor(r.status)}">${statusIcon(r.status)} ${r.status}</td>
      <td><a href="${r.url}" target="_blank">${r.path}</a></td>
      <td>${r.loadTimeMs}ms</td>
      <td>${r.jsErrors.length > 0 ? `<span style="color:#f5222d">${r.jsErrors.join('<br>')}</span>` : '—'}</td>
      <td>${r.restricted ? '🔒 受限' : '—'}</td>
      <td>${r.remark || '—'}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>精灵云 Tab 页面测试报告</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 24px; background: #f5f5f5; }
    h1 { color: #1a1a1a; border-bottom: 2px solid #1890ff; padding-bottom: 8px; }
    .meta { background: #fff; border-radius: 6px; padding: 16px 20px; margin: 16px 0; box-shadow: 0 1px 3px rgba(0,0,0,.1); }
    .meta span { margin-right: 24px; font-size: 14px; color: #595959; }
    .meta strong { color: #262626; }
    .summary { display: flex; gap: 12px; margin: 16px 0; }
    .summary-card { background: #fff; border-radius: 6px; padding: 16px 24px; box-shadow: 0 1px 3px rgba(0,0,0,.1); text-align: center; min-width: 100px; }
    .summary-card .num { font-size: 28px; font-weight: 700; }
    .summary-card .label { font-size: 12px; color: #8c8c8c; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.1); border-radius: 6px; }
    th { background: #fafafa; padding: 10px 12px; text-align: left; font-size: 13px; color: #595959; border-bottom: 1px solid #f0f0f0; }
    td { padding: 10px 12px; font-size: 14px; border-bottom: 1px solid #f0f0f0; }
    tr:hover { background: #e6f7ff; }
    .footer { margin-top: 24px; font-size: 12px; color: #8c8c8c; }
  </style>
</head>
<body>
  <h1>🧪 精灵云 Tab 页面测试报告</h1>

  <div class="meta">
    <span>📅 <strong>${meta.timestamp}</strong></span>
    <span>🌐 <strong>${meta.baseUrl}</strong></span>
    <span>👤 <strong>${meta.username}</strong></span>
    <span>📊 共 <strong>${meta.totalTabs}</strong> 个页面</span>
  </div>

  <div class="summary">
    <div class="summary-card"><div class="num" style="color:#52c41a">${meta.okCount}</div><div class="label">正常</div></div>
    <div class="summary-card"><div class="num" style="color:#faad14">${meta.redirectCount}</div><div class="label">重定向</div></div>
    <div class="summary-card"><div class="num" style="color:#f5222d">${meta.errorCount}</div><div class="label">报错</div></div>
    <div class="summary-card"><div class="num" style="color:#8c8c8c">${meta.emptyCount}</div><div class="label">空数据</div></div>
    <div class="summary-card"><div class="num" style="color:#1890ff">${meta.noAccessCount}</div><div class="label">权限受限</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>分组</th>
        <th>Tab 名称</th>
        <th>状态</th>
        <th>路由路径</th>
        <th>加载耗时</th>
        <th>JS 错误</th>
        <th>权限</th>
        <th>备注</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="footer">
    由 Playwright MCP Hybrid 框架自动生成 | 后续优化方向：接口状态码检测、性能阈值告警、截图对比回归
  </div>
</body>
</html>`;

  writeFileSync(reportPath, html, 'utf-8');
  return reportPath;
}

/**
 * 计算统计汇总
 */
export function computeMeta(results: TabCheckResult[], baseUrl: string, username: string): ReportMeta {
  return {
    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    baseUrl,
    username,
    totalTabs: results.length,
    okCount: results.filter(r => r.status === 'OK').length,
    errorCount: results.filter(r => r.status === 'ERROR').length,
    redirectCount: results.filter(r => r.status === 'REDIRECT').length,
    emptyCount: results.filter(r => r.status === 'EMPTY').length,
    noAccessCount: results.filter(r => r.status === 'NO_ACCESS').length,
  };
}