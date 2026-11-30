import {expect,test} from '@playwright/test';

test('guides a listening and speaking session, resumes after reload, and revisits a wrong answer',async ({page}) => {
  await page.route('**/lesson-audio/*',route => route.abort());
  await page.goto('/#deck');
  await page.getByRole('link',{name:'Luyện 15 phút',exact:true}).click();
  await page.getByRole('button',{name:'Bắt đầu buổi học'}).click();
  const hearBoth = async () => {
    await page.getByRole('button',{name:'Mình đã nghe đoạn 1'}).click();
    await page.getByRole('button',{name:'Đoạn 2',exact:true}).click();
    await page.getByRole('button',{name:'Mình đã nghe đoạn 2'}).click();
  };
  await expect(page.getByText('The main entrance is closed',{exact:false})).toHaveCount(0);
  await hearBoth();
  await page.getByRole('radio',{name:'To cancel the study session'}).check();
  await page.getByRole('button',{name:'Chốt câu trả lời'}).click();
  await expect(page.getByText('Chưa đúng.',{exact:false})).toHaveCount(0);
  await page.getByRole('button',{name:'Mở bản chép và đáp án'}).click();
  await expect(page.getByText('Chưa đúng.',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Xong phần nghe'}).click();
  await page.reload();
  await expect(page.getByText('Bước 2/3 · Diễn đạt')).toBeVisible();
  await expect(page.getByText('In 60–90 seconds, explain why the meeting point changed',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Chỉ bấm giờ'}).click();
  const timer = page.locator('[data-output=practice-timer]');
  await timer.click(); await page.locator('[data-output=stop]').click();
  await expect(page.getByText('Tự kiểm tra trước lượt 2')).toBeVisible();
  await timer.click(); await page.locator('[data-output=stop]').click();
  await expect(page.getByText('Đã hoàn thành hai lượt')).toBeVisible();
  page.once('dialog',dialog => dialog.accept());
  await page.getByRole('button',{name:'Sang phần ôn thẻ'}).click();
  await expect(page.getByText('Bước 3/3 · Ôn thẻ')).toBeVisible();
  await page.getByRole('button',{name:'Kết thúc buổi học'}).click();
  await expect(page.getByText('Đã kết thúc buổi học')).toBeVisible();
  await page.goto('/#log');
  await page.getByLabel('Chọn câu để làm lại').selectOption('listening:library-opening-v1');
  await hearBoth();
  await page.getByRole('radio',{name:'To change where they will meet'}).check();
  await page.getByRole('button',{name:'Chốt câu trả lời'}).click();
  await page.getByRole('button',{name:'Mở bản chép và đáp án'}).click();
  await page.getByRole('button',{name:'Đánh dấu đã ôn'}).click();
  await expect(page.getByText('Chưa có câu cần ôn.')).toBeVisible();
});

test('saves a writing focus locally without calling Gemini',async ({page}) => {
  let calls = 0;
  await page.route('**/writing-feedback',route => {calls++; return route.abort();});
  await page.goto('/#studio');
  const goal = page.getByLabel('Một lỗi muốn tránh ở bài sau');
  await goal.fill('Give one concrete example.');
  await page.getByRole('button',{name:'Lưu mục tiêu viết'}).click();
  await page.reload();
  await expect(goal).toHaveValue('Give one concrete example.');
  expect(calls).toBe(0);
});
