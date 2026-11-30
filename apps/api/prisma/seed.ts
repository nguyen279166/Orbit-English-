import { connectDatabase } from '../src/infra/database.js';
import { starterCards } from './starter-cards.js';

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
    { slug:'weekend-pool-update', title:'A change at the swimming pool', level:'B1', topic:'Local announcements',
      transcript:'Here is an update for anyone coming to the pool on Saturday. The main entrance on King Street will be closed until noon. For morning classes, please use the side door next to the bike racks. The changing rooms will be open as usual. If you are here for the nine o’clock beginners’ class, meet your instructor by the front desk, not by the pool. You do not need to arrive any earlier than usual.',
      question:'Where should someone in the nine o’clock beginners’ class meet the instructor?', answer:'By the front desk, not by the pool.' },
    { slug:'wrong-room-workshop', title:'Checking the room number', level:'B1', topic:'Clarifying instructions',
      transcript:'I was setting up chairs for a workshop when I noticed that the calendar said Room Six, but the sign at reception said Room Nine. I called Eva and said, “Just to check, which room should I set up?” She told me we had moved to Room Nine because the projector in Room Six was broken. I asked if she could update the calendar. Then I left a note on the door of Room Six for anyone who had already seen the old invitation.',
      question:'Why did the speaker leave a note on the door of Room Six?', answer:'So people who had already seen the old invitation would know the workshop had moved.' },
    { slug:'written-message-for-a-repair', title:'A repair request with useful details', level:'B1', topic:'Writing requests',
      transcript:'My first message to the building manager just said that the kitchen tap was broken. Before I sent it, I added that water was dripping even when the tap was turned off. I also explained that the sink still worked and that there was no water on the floor. I offered two times when I could be home and asked which one suited the repair team. The manager booked one of those times without asking me to send another message.',
      question:'What did the writer include to help the manager arrange a visit?', answer:'Two times when the writer could be home.' },
    { slug:'reshaping-the-collection-point', title:'Why the collection point moved', level:'B2', topic:'Community services',
      transcript:'When our library moved book reservations to a shelf beside the entrance, we expected shorter queues. In fact, the queue disappeared at the desk and reappeared in the doorway. People could find their books quickly, but anyone who needed to ask a question stopped right where others were trying to get in. We kept the shelf near the entrance and moved the help desk a few steps further inside. That way, readers in a hurry could still pick up their books without waiting, while others had space to stop and talk.',
      question:'Why did the library move the help desk rather than put the reservations back behind it?', answer:'It wanted to keep pickup quick while giving people who needed help room to stop without blocking the entrance.' },
    { slug:'speaking-up-about-a-deadline', title:'Pushing back on a deadline', level:'B2', topic:'Workplace negotiation',
      transcript:'When my manager asked for the full stock report by Friday, I didn’t want to agree and then miss the deadline. I asked what she needed it for. It turned out that she only needed the totals for a Friday meeting. I said I could send the totals on Thursday, provided we kept Monday as the deadline for the detailed breakdown. She agreed. Asking about the meeting helped me make a useful offer instead of simply asking for more time.',
      question:'What condition did the speaker attach to sending the totals on Thursday?', answer:'Monday had to remain the deadline for the detailed breakdown.' },
    { slug:'writing-a-handover-note', title:'A handover note someone can act on', level:'B2', topic:'Workplace writing',
      transcript:'Before going on leave, I used to write handover notes in the order things had happened. My colleague said they read like a diary. This time I put the decision first. We could confirm the delivery date only after the supplier sent the revised quote. Below that, I explained who to call if the quote hadn’t arrived by noon on Tuesday. I linked to the earlier emails rather than copying them. My colleague could see what needed doing without having to reconstruct the whole conversation.',
      question:'What did the colleague need to check before confirming the delivery date?', answer:'Whether the supplier had sent the revised quote.' },
  ];
  const includeCards = process.argv.includes('--with-cards');
  for (const card of includeCards ? starterCards : []) {
    if (!lessons.some(lesson => lesson.slug === card.lessonSlug && lesson.transcript.includes(card.sentence)) ||
        !card.sentence.toLowerCase().includes(card.term.toLowerCase())) {
      throw new Error(`Invalid context for starter card: ${card.term}`);
    }
  }
  const dueAt = new Date();
  const count = await db.$transaction(async tx => {
    for (const {slug,...data} of lessons) await tx.lesson.upsert({where:{slug},create:{slug,...data},update:data});
    if (!includeCards) return;
    const result = await tx.card.createMany({
      data:starterCards.map(card => ({...card,termKey:card.term.normalize('NFKC').toLowerCase(),dueAt})),
      skipDuplicates:true,
    });
    return result.count;
  });
  if (count !== undefined) console.log(`Starter cards added: ${count} / ${starterCards.length}`);
} finally {
  await db.$disconnect();
}
