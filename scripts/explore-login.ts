import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  console.log('=== Login Test for 精灵云 ===');
  console.log('Account: cheha@ghostcloud.cn');

  // 1. 导航到登录页
  await page.goto('http://172.16.3.151:81/user/login', { waitUntil: 'networkidle', timeout: 30000 });
  console.log('Page:', page.url(), '| Title:', await page.title());

  // 2. 填入账号密码
  await page.fill('#username', 'cheha@ghostcloud.cn');
  await page.fill('#password', '12345678');
  console.log('Filled username and password');

  // 3. 捕获 API 响应
  let responseText = '';
  page.on('response', async res => {
    if (res.url().includes('auth/login')) {
      responseText = await res.text().catch(() => '');
    }
  });

  // 4. 点击登录
  await page.locator('button:has-text("登 录")').click();
  console.log('Clicked login button');

  // 5. 等待跳转
  await page.waitForTimeout(5000);
  const currentUrl = page.url();

  console.log('\nAPI Response:', responseText.substring(0, 300));
  console.log('Current URL:', currentUrl);

  if (!currentUrl.includes('login')) {
    console.log('\n✅ LOGIN SUCCESS!');
    console.log('Redirected to:', currentUrl);
    console.log('Title:', await page.title());
  } else if (responseText.includes('"success":true')) {
    console.log('\n✅ API returned success, but page did not redirect');
    console.log('Trying manual redirect...');
    // API 成功但前端没跳转，手动跳到首页
    await page.goto('http://172.16.3.151:81/', { waitUntil: 'networkidle', timeout: 15000 });
    console.log('After manual redirect:', page.url());
  } else {
    console.log('\n❌ Login failed');
  }

  // 6. 截图
  await page.screenshot({ path: 'login-result-cheha.png', fullPage: true });
  console.log('Screenshot saved');

  // 7. 如果登录成功，探索首页
  if (!page.url().includes('login')) {
    console.log('\n=== Exploring home page ===');

    // 获取导航菜单
    const navItems = await page.evaluate(() => {
      const links = document.querySelectorAll('nav a, .ant-menu-item, [role="menuitem"], .sider a');
      return Array.from(links).map(l => ({
        text: l.textContent?.trim() || '',
        href: l.getAttribute('href') || '',
      })).filter(l => l.text);
    });
    console.log('Navigation items:', JSON.stringify(navItems.slice(0, 20), null, 2));

    // 获取 localStorage 中的 token
    const storage = await page.evaluate(() => {
      return Object.keys(localStorage).map(k => ({
        key: k,
        value: (localStorage.getItem(k) || '').substring(0, 80),
      }));
    });
    console.log('LocalStorage:', JSON.stringify(storage, null, 2));
  }

  await browser.close();
})();