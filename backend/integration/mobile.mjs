import { chromium } from '../../.tools/browser/node_modules/playwright-core/index.mjs';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [user, password] = readFileSync(0, 'utf8').trim().split(/\r?\n/);
import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';
process.env.API_PROXY_TARGET = 'http://127.0.0.1:8014';
const vite = await createServer({
  root: '../frontend',
  server: { port: 5174, strictPort: true },
});
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(35000);
const button = (name) => p.getByRole('button', { name, exact: true });
const wait = async () => {
  await p.locator('.busy,.pending').first().waitFor({ state: 'hidden' });
  if (await button('重试').isVisible()) {
    await button('重试').click();
    await p.locator('.busy,.pending').first().waitFor({ state: 'hidden' });
  }
};
const click = async (name) => {
  await button(name).first().click();
  if (await p.locator('.confirmBox').isVisible())
    await p.locator('.confirmBox button').last().click();
  await wait();
  console.log('OK', name);
};
const layout = async (name) => {
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.screenshot({ path: '../.tools/browser/' + name + '.png' });
};
async function checkSheet() {
  assert(
    await p
      .locator('.sheet')
      .last()
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        el.scrollTop = el.scrollHeight;
        const list = el.querySelector('.exerciseList');
        if (list) list.scrollTop = list.scrollHeight;
        return (
          r.bottom < innerHeight &&
          r.width <=
            document.querySelector('.calendar').getBoundingClientRect().width +
              1 &&
          el.scrollWidth <= el.clientWidth &&
          el.lastElementChild.getBoundingClientRect().bottom <= innerHeight
        );
      }),
  );
}
p.on('pageerror', (e) => console.log('page error', e.name));
p.on('response', (r) => {
  if (r.status() >= 400) console.log('response', r.status());
});
p.on('dialog', (d) => d.accept());
try {
  await p.goto('http://127.0.0.1:5174/');
  await p.getByLabel('账号').fill(user);
  await p.getByLabel('密码').fill(password);
  await click('登录');
  if (await button('登录').isVisible()) await click('登录');
  await button('模板库').waitFor();
  await button('按当前数值补全').waitFor();
  await layout('review');
  await click('按当前数值补全');
  await button('按当前数值补全').waitFor({ state: 'hidden' });
  await layout('calendar');
  await click('＋ 新建训练');
  await click('＋ 添加动作');
  await p.getByPlaceholder('搜索名称或别名').fill('平板卧推');
  await p.locator('.pick .grow').first().click();
  assert(
    await p.locator('.selection').evaluate((el) => {
      const bottom = el.getBoundingClientRect().bottom;
      return (
        el.parentElement.getBoundingClientRect().bottom - bottom < 16 &&
        el.previousElementSibling.getBoundingClientRect().bottom <=
          el.getBoundingClientRect().top + 1
      );
    }),
  );
  await click('添加所选 · 1');
  await p.locator('article .grow').first().click();
  await click('＋ 添加组');
  await click('— kg');
  await p.locator('input[type=number]').first().fill('22.5');
  await p.locator('input[type=number]').last().fill('10');
  await p.context().clearCookies();
  await click('保存数值');
  await p.getByLabel('账号').fill(user);
  await p.getByLabel('密码').fill(password);
  await click('登录');
  if (await button('登录').isVisible()) await click('登录');
  await wait();
  await button('22.5 kg').waitFor();
  await click('＋ 添加组');
  assert.equal(await button('确认安排').count(), 0);
  await button('开始训练').waitFor();
  let reads = 0;
  const count = (r) => {
    if (r.method() === 'GET' && r.url().includes('/v1/training')) reads++;
  };
  p.on('request', count);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await p.route(
    '**/api/v1/training',
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  const start = Date.now();
  await button('完成组').first().click();
  await button('适中').click();
  await p.getByText('2 项待保存').waitFor();
  console.log('two optimistic actions ms', Date.now() - start);
  release();
  await wait();
  await button('☺ 适中').waitFor();
  p.off('request', count);
  assert.equal(reads, 0);
  await p.locator('.setMenu summary').first().click();
  await click('复制组');
  assert.deepEqual(
    await p
      .getByRole('spinbutton', { name: /组重量/ })
      .evaluateAll((inputs) => inputs.map((input) => input.value)),
    ['22.5', '22.5', '22.5'],
  );
  await p.locator('.setMenu summary').nth(1).click();
  await click('删除组');
  await p.locator('.setMenu summary').first().click();
  await button('删除组').click();
  assert(
    await p.locator('.confirmBox').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.y + r.height / 2 - innerHeight / 2) < 1;
    }),
  );
  await p.locator('.confirmBox button').first().click();
  await p.locator('.setMenu summary').first().click();
  await click('感受');
  await p.getByText('225 kg', { exact: true }).first().waitFor();
  await layout('detail');
  await click('适中');
  const firstWeight = p.getByRole('spinbutton', {
    name: '第1组重量',
    exact: true,
  });
  await firstWeight.fill('25');
  await firstWeight.press('Enter');
  await wait();
  await p.reload();
  await p.getByText('250 kg', { exact: true }).first().waitFor();
  await click('历史记录');
  await p.getByText('还没有历史成绩').waitFor();
  await click('关闭');
  await click('结束训练');
  await click('更多');
  await click('保存为模板');
  await click('确认保存模板');
  await click('完成编辑');
  await click('模板库');
  await click('使用');
  assert.equal(await button('确认安排').count(), 0);
  await button('开始训练').waitFor();
  await click('开始训练');
  await click('取消开始');
  await click('历史记录');
  await p.getByText('25 kg × 10 次', { exact: true }).waitFor();
  await click('关闭');
  await click('整动作完成');
  assert(await button('撤销完成').first().isVisible());
  await click('结束训练');
  await click('返回');
  await click('复制历史');
  await checkSheet();
  await p.locator('.sheet .tile').first().click();
  await wait();
  await click('＋ 添加动作');
  await p.locator('.pick .grow').nth(4).click();
  await click('添加所选 · 1');
  const cards = p.locator('article');
  const original = await cards.first().getAttribute('id');
  await cards.first().locator('.grow').click();
  const handle = await cards.first().locator('.handle').boundingBox();
  assert.equal(
    await cards
      .first()
      .locator('.handle')
      .evaluate((e) => getComputedStyle(e).touchAction),
    'none',
  );
  const dest = await cards.nth(1).boundingBox();
  await p.mouse.move(handle.x + 10, handle.y + 10);
  await p.mouse.down();
  await p.mouse.move(handle.x + 10, dest.y + 20, { steps: 12 });
  await p.locator('.dragTarget').waitFor();
  assert((await cards.first().boundingBox()).y > handle.y);
  await p.mouse.up();
  assert.equal(await cards.nth(1).getAttribute('id'), original);
  await wait();
  await p.reload();
  await cards.nth(1).waitFor();
  assert.equal(await cards.nth(1).getAttribute('id'), original);
  await click('返回');
  await click('上个月');
  await click('补录训练');
  await click('＋ 添加动作');
  await click('＋ 新建');
  await p.getByLabel('名称', { exact: true }).fill('自建训练动作');
  await click('保存动作');
  await click('添加所选 · 1');
  await p.locator('article .grow').first().click();
  await click('＋ 补录组');
  await p.locator('input[type=number]').first().fill('12.5');
  await p.locator('input[type=number]').last().fill('8');
  await click('保存数值');
  await p.getByText('100 kg', { exact: true }).first().waitFor();
  await click('感受与时间');
  await layout('backfill');
  await click('关闭');
  await click('返回');
  await click('动作库');
  await checkSheet();
  await click('自建');
  await click('自建训练动作详情');
  assert(await p.getByLabel(/主要肌群/).isDisabled());
  await button('关闭').last().click();
  if (await button('关闭').isVisible()) await click('关闭');
  await click('我的');
  await click('退出登录');
  await button('登录').waitFor();
  console.log('mobile passed');
} catch (e) {
  console.log('failed', e.name, e.message.split('\n')[0].slice(0, 90));
  if (!(await p.locator('.login').isVisible())) await layout('failure');
  process.exitCode = 1;
} finally {
  await browser.close();
  await vite.close();
}
