import { expect, test } from '@playwright/test';

test('Studio shows one skill and retains the draft when switching', async ({page}) => {
  await page.goto('/#studio');
  const draft = page.locator('[data-output=draft]');
  await draft.fill('This text stays in the editor when I switch skills.');
  const picker = page.getByRole('group', {name:'Chọn kỹ năng luyện'});
  await picker.getByRole('button', {name:'Nói',exact:true}).click();
  await expect(page.getByRole('region', {name:'Luyện nói'})).toBeVisible();
  await expect(draft).toBeHidden();
  await picker.getByRole('button', {name:'Viết',exact:true}).click();
  await expect(draft).toHaveValue('This text stays in the editor when I switch skills.');
});

test('autosaves a draft and reloads its revision', async ({page}) => {
  await page.goto('/#studio');
  const draft = page.locator('[data-output=draft]');
  await expect(draft).toBeEnabled();
  const saved = page.waitForResponse(r => r.url().endsWith('/output/draft') && r.request().method() === 'PUT');
  const prompt = page.locator('[data-output=writing-prompt]');
  await prompt.fill('Describe a habit that helps you work.');
  await draft.fill('I review my notes before I start work.');
  expect((await saved).ok()).toBe(true);
  await page.locator('[data-output=save-revision]').click();
  await expect(page.locator('[data-output=revision-text]')).toContainText('I review my notes');
  await page.reload();
  await expect(draft).toHaveValue('I review my notes before I start work.');
  await expect(prompt).toHaveValue('Describe a habit that helps you work.');
  await expect(page.locator('[data-output=revision-prompt]')).toContainText('Describe a habit that helps you work.');
  await expect(page.locator('[data-output=revision-text]')).toContainText('I review my notes');
});

test('writing feedback sends nothing before confirmation and does not change the draft', async ({page}) => {
  const submitted: unknown[] = [];
  const text = 'I updated the tests. Please review the changes.';
  const prompt = 'Summarize the testing changes and request sign-off.';
  await page.route('**/api/v1/output/writing-feedback', async route => {
    submitted.push(route.request().postDataJSON());
    await route.fulfill({json:{feedback:{summary:'Bài viết rõ.',taskResponse:'Nên xin xác nhận.',coherence:'Trình tự hợp lý.',priorities:[{
      quote:'Please review the changes.',suggestion:'Could you sign off on the changes?',reason:'Nêu rõ yêu cầu xác nhận.',
    }]}}});
  });
  await page.goto('/#studio');
  const draft = page.locator('[data-output=draft]');
  await expect(draft).toBeEnabled();
  await draft.fill('An earlier draft.');
  await page.locator('[data-output=request-feedback]').click();
  await draft.fill(text);
  await page.locator('[data-output=writing-prompt]').fill(prompt);
  await expect(page.locator('[data-output=confirm-feedback]')).toBeDisabled();
  expect(submitted).toEqual([]);
  await page.locator('[data-output=request-feedback]').click();
  expect(submitted).toEqual([]);
  await expect(page.locator('[data-output=feedback-preview]')).toHaveText(text);
  await expect(page.locator('[data-output=feedback-prompt]')).toHaveText(prompt);
  await page.locator('[data-output=confirm-feedback]').click();
  await expect(page.getByText('Could you sign off on the changes?', {exact:true})).toBeVisible();
  expect(submitted).toEqual([{text,prompt,consent:true}]);
  await expect(draft).toHaveValue(text);
  const focus = page.getByRole('textbox',{name:'Một lỗi muốn tránh ở bài sau'});
  await focus.fill('Distinguish a review from an approval.');
  await page.getByRole('button',{name:'Nói',exact:true}).click();
  await expect(focus).toBeHidden();
  await page.getByRole('button',{name:'Viết',exact:true}).click();
  await expect(focus).toHaveValue('Distinguish a review from an approval.');
  await expect(page.locator('[data-output=feedback-result]')).toBeVisible();
  expect(submitted).toHaveLength(1);
  await page.getByRole('button',{name:'Viết tự do'}).click();
  await expect(page.locator('[data-output=feedback-status]')).toContainText('bản thảo cũ');
});
