import { expect, test } from '@playwright/test';

for (const [label, hash] of [['Studio', '#studio'], ['Nhặt từ', '#capture']]) {
  test(`opens the study source guide by keyboard and navigates to ${label}`, async ({page}) => {
    await page.setViewportSize({width: 375, height: 812});
    await page.route('**/api/v1/**', route => route.fulfill({status: 503, json: {error: 'OFFLINE'}}));
    const toggle = page.getByText('Học từ đâu?', {exact: true});
    const guide = page.locator('details').filter({has: toggle});
    const lesson = page.getByRole('link', {name: 'Making a decision (British Council, B1)'});
    const coursebook = page.getByRole('link', {name: /American Empower Intermediate/});
    await page.goto('/#deck');
    await expect(guide).not.toHaveAttribute('open');
    await page.getByRole('link', {name: 'Luyện 15 phút', exact: true}).focus();
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Space');
    await expect(guide).toHaveAttribute('open', '');
    await expect(lesson).toHaveAttribute('href', 'https://learnenglish.britishcouncil.org/free-resources/listening/b1/making-decision');
    await expect(coursebook).toHaveAttribute('href', 'https://www.cambridge.org/cambridgeenglish/catalog/adult-courses/american-empower/american-empower-intermediate-b1-students-book-digital-pack');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (let i = 0; i < (hash === '#studio' ? 3 : 4); i++) await page.keyboard.press('Tab');
    await expect(guide.getByRole('link', {name: label, exact: true})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    await expect(page.getByRole('main')).toBeFocused();
  });
}
