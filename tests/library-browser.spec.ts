import {expect,test} from '@playwright/test';
import {excerpt,lesson} from './personal-lesson-fixture.js';

test('previews consent, saves a personal reading, and checks source evidence after reload', async ({page}) => {
  const sent:unknown[] = [];
  await page.route('**/lessons/generate',route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({json:{lesson}});
  });
  await page.goto('/#library');
  await page.getByRole('button',{name:'Tạo bài học từ văn bản'}).click();
  await page.getByLabel('Đoạn văn nguồn').fill(excerpt);
  await page.getByLabel('URL nguồn').fill('https://example.org/story');
  await page.getByRole('button',{name:'Xem nội dung sẽ gửi'}).click();
  expect(sent).toEqual([]);
  await page.getByRole('button',{name:'Đồng ý và tạo bằng Gemini'}).click();
  await expect(page.getByRole('heading',{name:'Xem trước bài học'})).toBeVisible();
  expect(sent).toEqual([{excerpt,level:'B1',consent:true}]);
  await page.getByRole('button',{name:'Lưu bài',exact:true}).click();
  await expect(page.getByText('Đã lưu bài vào thư viện.')).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:/A greener playground/}).click();
  const question = page.getByRole('group',{name:lesson.questions[0].prompt});
  await question.getByRole('radio',{name:'Twelve'}).check();
  await question.getByRole('button',{name:'Kiểm tra đáp án'}).click();
  await expect(question.getByRole('status')).toContainText(lesson.questions[0].evidence);
  await expect(question.getByRole('status')).toContainText('Đúng!');
});
