import { connectDatabase } from '../src/infra/database.js';

const db = connectDatabase();
try {
  await db.lesson.createMany({
    data: [{ slug: 'small-habits', title: 'Small habits, big changes', transcript: 'I used to wait for a free hour to practise English. Now I listen for five minutes while I make coffee. The habit is small enough that I can keep it even on busy days.' }],
    skipDuplicates: true,
  });
} finally {
  await db.$disconnect();
}
