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
    page.goto('/'),
  ]);
  expect(initialGet.ok()).toBe(true);
  const initial = await initialGet.json();
  expect(initial.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  const daily = page.locator('#daily');
  await expect(daily).toContainText('0 / 3');
  await page.locator('#launch').click();

  const [completion] = await Promise.all([
    page.waitForResponse(response => isResponseFor(response, 'POST', completionsPath)),
    page.locator('#complete').click(),
  ]);
  expect(completion.ok()).toBe(true);
  const payload = completion.request().postDataJSON();
  expect(payload).toEqual({ studyDate: initial.today, track: 'listen' });
  const saved = {
    today: initial.today,
    entries: { ...initial.entries, [initial.today]: { listen: true } },
  };
  expect(await completion.json()).toEqual(saved);
  await expect(daily).toContainText('1 / 3');

  await page.evaluate(() => localStorage.clear());
  const [reloadGet] = await Promise.all([
    page.waitForResponse(response => isResponseFor(response, 'GET', studyPath)),
    page.reload(),
  ]);
  expect(reloadGet.ok()).toBe(true);
  expect(await reloadGet.json()).toEqual(saved);
  await expect(daily).toContainText('1 / 3');

  await page.locator('[data-nav=log]').click();
  const history = page.locator('#history');
  await expect(history).toBeVisible();
  const studyDateLabel = await page.evaluate(
    studyDate => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' })
      .format(new Date(`${studyDate}T12:00:00`)),
    initial.today as string,
  );
  const studyDay = history.locator('.history-row').filter({ hasText: studyDateLabel });
  await expect(studyDay).toHaveCount(1);
  await expect(studyDay).toContainText('Listening');
  await expect(studyDay).toContainText('1/3');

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
