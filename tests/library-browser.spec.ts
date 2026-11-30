import {expect,test} from '@playwright/test';
import {excerpt,lesson} from './personal-lesson-fixture.js';

test('filters and opens a lesson by keyboard in the narrow Library', async ({page}) => {
  await page.setViewportSize({width:375,height:800});
  await page.goto('/#library');
  const filter = page.getByRole('group',{name:'Lọc trình độ CEFR'}).getByRole('button',{name:'B2',exact:true});
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed','true');
  const firstLesson = page.locator('[data-lesson-slug]').first();
  await firstLesson.press('Enter');
  await expect(firstLesson).toHaveAttribute('aria-current','true');
  await expect(page.locator('.oe-library-title')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const back = page.getByRole('button',{name:'Về danh sách bài'});
  await expect(back).toBeFocused();
  await back.press('Enter');
  await expect(firstLesson).toBeFocused();
});

test('finds a Wikipedia article and fills its source without sending anything to Gemini', async ({page}) => {
  const queries:unknown[] = [];
  const generation:unknown[] = [];
  await page.route('**/lessons/search',route => {
    queries.push(route.request().postDataJSON());
    return route.fulfill({json:{articles:[{id:610845,title:'Urban forestry',description:'Care of trees in urban environments'}]}});
  });
  await page.route('**/lessons/generate',route => {generation.push(route.request().postDataJSON()); return route.abort();});
  await page.goto('/#library');
  await page.getByRole('button',{name:'Khám phá',exact:true}).click();
  await page.getByLabel('Tiêu đề hoặc từ khóa').fill(' urban trees ');
  expect(queries).toEqual([]);
  await page.getByRole('button',{name:'Tìm bài',exact:true}).click();
  await expect(page.getByRole('link',{name:'Urban forestry'})).toHaveAttribute('href','https://en.wikipedia.org/?curid=610845');
  expect(queries).toEqual([{query:'urban trees'}]);
  await page.getByRole('button',{name:'Dùng link này'}).click();
  await expect(page.getByLabel('URL nguồn')).toHaveValue('https://en.wikipedia.org/?curid=610845');
  await expect(page.getByLabel('Đoạn văn nguồn')).toBeFocused();
  await expect(page.getByRole('button',{name:'Xem nội dung sẽ gửi'})).toBeDisabled();
  expect(generation).toEqual([]);
});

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
