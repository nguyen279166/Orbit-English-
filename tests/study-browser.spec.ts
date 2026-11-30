import { expect, test, type Response } from '@playwright/test';

const studyPath = '/api/v1/study';
const completionsPath = `${studyPath}/completions`;

function isResponseFor(response: Response, method: string, path: string) {
  return response.request().method() === method && new URL(response.url()).pathname === path;
}

test('completes a study mission, restores it on reload, and accepts an exact replay', async ({ page }) => {
  // Run against the isolated browser-test database with no completions for today.
  const [initialGet] = await Promise.all([
    page.waitForResponse(response => isResponseFor(response, 'GET', studyPath)),
    page.goto('/#library'),
  ]);
  expect(initialGet.ok()).toBe(true);
  const initial = await initialGet.json();
  expect(initial.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  const [completion] = await Promise.all([
    page.waitForResponse(response => isResponseFor(response, 'POST', completionsPath)),
    page.getByRole('button',{name:'Đánh dấu đã học'}).click(),
  ]);
  expect(completion.ok()).toBe(true);
  const payload = completion.request().postDataJSON();
  expect(payload).toEqual({ studyDate: initial.today, track: 'listen' });
  const saved = {
    today: initial.today,
    entries: { ...initial.entries, [initial.today]: { listen: true } },
  };
  expect(await completion.json()).toEqual(saved);
  await expect(page.getByText('Đã ghi vào nhật ký.',{exact:true})).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  const [reloadGet] = await Promise.all([
    page.waitForResponse(response => isResponseFor(response, 'GET', studyPath)),
    page.reload(),
  ]);
  expect(reloadGet.ok()).toBe(true);
  expect(await reloadGet.json()).toEqual(saved);
  await page.locator('[data-nav=log]:visible').click();
  const studyDateLabel = await page.evaluate(
    studyDate => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' })
      .format(new Date(`${studyDate}T12:00:00`)),
    initial.today as string,
  );
  const studyDay = page.locator('main li').filter({ hasText: studyDateLabel });
  await expect(studyDay).toHaveCount(1);
  await expect(studyDay).toContainText('Nghe · Đọc');

  // The finished lesson no longer offers a completion action, so replay its request from the page.
  const replay = await page.evaluate(async ({ path, body }) => {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { ok: response.ok, status: response.status, state: await response.json() };
  }, { path: completionsPath, body: payload });
  expect(replay.ok, `Replay POST returned HTTP ${replay.status}`).toBe(true);
  expect(replay.state).toEqual(saved);
});
