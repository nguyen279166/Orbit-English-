import { connectDatabase } from '../src/infra/database.js';

const db = connectDatabase();
try {
  const lessons = [
    { slug:'small-habits', title:'Small habits, big changes', level:'B1', topic:'Everyday habits',
      transcript:'I used to wait for a free hour to practise English. Now I listen for five minutes while I make coffee. The habit is small enough that I can keep it even on busy days. I sometimes carry on for longer, but I never make that a rule. I just want to show up every day.',
      question:'Why did the speaker choose a five-minute habit?', answer:'It is short enough to keep even on busy days.' },
    { slug:'unexpected-detour', title:'The unexpected detour', level:'B1', topic:'Travel',
      transcript:'We set off early to visit a museum, only to find that our train had been cancelled. Rather than wait at the station, we rented bikes and followed the river. We never made it to the museum, but we came across a cafe with live music. It turned out to be the best part of the trip.',
      question:'What did the friends do instead of waiting for the train?', answer:'They rented bikes, followed the river, and found a cafe.' },
    { slug:'quiet-code-review', title:'A useful code review', level:'B2', topic:'Backend work',
      transcript:'I used to take code review personally. A teammate changed my mind by pointing out that a good review is less about finding fault and more about making assumptions visible. When I proposed a new API endpoint, she asked what would happen if a client retried the request. We realised the same action could run twice. We added a test that made the problem obvious, then changed the implementation. The review saved us from fixing the same bug under pressure later.',
      question:'Which assumption did the reviewer make visible?', answer:'The implementation assumed the client would only send the request once.' },
    { slug:'designing-for-focus', title:'Designing for focus', level:'B2', topic:'Digital life',
      transcript:'I used to assume that distractions were a matter of discipline. But whenever I hit a difficult task, I would reach for whatever was within arm’s reach. Moving my phone to another room added enough friction to break that pattern. It did not make the task easier, but it gave me a moment to decide whether I really needed a break. Sometimes a small change in the environment does more than another promise to try harder.',
      question:'How did moving the phone change the speaker’s behaviour?', answer:'It added friction and gave the speaker time to decide whether to take a break.' },
  ];
  await db.$transaction(lessons.map(({slug,...data}) => db.lesson.upsert({where:{slug},create:{slug,...data},update:data})));
} finally {
  await db.$disconnect();
}
