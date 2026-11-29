import './style.css';
import { mountOrbit } from './orbit.js';

const icons = {
  orbit: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-31 12 12)"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  log: '<path d="M4 19V5m0 14h16M9 15v-4m5 4V8m5 7V4"/>',
  listen: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
  speak: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/>',
  write: '<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  up: '<path d="M6 18 18 6M8 6h10v10"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = (id, size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`;

const packs = [
  {topic:'A SMALL HABIT', title:'Small habits, big changes', audio:'A few months ago, I decided to improve my English by listening to a podcast every morning. At first, I tried to listen for half an hour, but I kept skipping days. So I made the habit smaller. Now I listen for five minutes while I make coffee. Some mornings I carry on for longer, but five minutes is enough. The biggest change is that I no longer have to decide when to practise. Making coffee is my reminder.', listen:'Why did the speaker switch to five minutes? What reminds them to practise?', speak:'Describe a small habit you would like to start. When would you do it, and what could remind you?', write:'Write 4–6 sentences about a habit you tried to build. Explain what helped or what got in the way.'},
  {topic:'A WEEKEND PLAN', title:'The unexpected detour', audio:'Last Saturday, my friend and I planned to visit a museum across town. When we arrived at the station, we found out that our train had been cancelled. Instead of waiting an hour, we rented bikes and followed the river. We never made it to the museum, but we found a tiny cafe with live music. I had been looking forward to seeing the exhibition, yet the detour turned out to be my favourite part of the weekend.', listen:'Why did they change their plans? What did they find instead?', speak:'Describe a time when your plans changed unexpectedly. Did the change make your day better or worse?', write:'Write a short message to a friend about a weekend plan that changed. Explain what happened and how you felt.'},
  {topic:'DIGITAL LIFE', title:'Making room for focus', audio:'I used to keep my phone next to my laptop while I worked. Even when it was silent, I would pick it up whenever a task got difficult. Last week I started leaving it in another room until lunch. I still get distracted sometimes, but reaching for my phone takes more effort now. I thought I needed more discipline, when really I just needed to change what was within reach.', listen:'How did the speaker change their workspace? Why did that help?', speak:'What distracts you most when you study? Explain one change you could make to stay focused.', write:'Write 4–6 sentences giving advice to a friend who checks their phone too often while studying.'},
];
const tracks = [
  {id:'listen', name:'Listening', sub:'Nghe bắt ý chính', desc:'Nghe một đoạn ngắn, bắt ý rồi kiểm tra với transcript.', time:10, color:'mint'},
  {id:'speak', name:'Speaking', sub:'Tập nói thành câu', desc:'Nói về một chủ đề quen thuộc, không cần bấm giờ như đi thi.', time:5, color:'violet'},
  {id:'write', name:'Writing', sub:'Viết một đoạn ngắn', desc:'Tự diễn đạt ý của bạn bằng vài câu tiếng Anh.', time:10, color:'orange'},
];
const STORAGE = 'orbit-english-v1';
let state = { entries:{}, drafts:{} };
try { state = JSON.parse(localStorage.getItem(STORAGE)) ?? state; } catch { /* storage may be disabled */ }
const persist = () => { try { localStorage.setItem(STORAGE, JSON.stringify(state)); return true; } catch { return false; } };
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dateLabel = key => new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium'}).format(new Date(`${key}T12:00:00`));
const now = new Date();
const today = dateKey(now);
const pack = packs[Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)%packs.length];

document.querySelector('#app').innerHTML = `
  <aside class="rail">
    <a class="brand" href="#deck"><span class="brand-icon">${icon('orbit',24)}</span><span>ORBIT<span class="brand-accent">.</span><small>ENGLISH LAB</small></span></a>
    <div class="nav-label">WORKSPACE</div>
    <nav><a href="#deck" data-nav="deck">${icon('grid')} Flight Deck</a><a href="#log" data-nav="log">${icon('log')} Nhật ký học</a></nav>
    <div class="rail-bottom"><div class="local"><i></i> LOCAL MODE</div><div>Tiến độ lưu trên trình duyệt này</div></div>
  </aside>
  <main>
    <header class="topbar"><div><span class="top-muted">WORKSPACE</span><span class="slash">/</span> ENGLISH LAB</div><span class="level"><i></i> NHÓM 2 <b>·</b> B2 THỬ NGHIỆM</span></header>
    <div class="content" id="deck">
      <section class="hero" aria-labelledby="heading">
        <div id="orbit" class="orbit" aria-hidden="true"></div>
        <div class="orbit-tag" aria-hidden="true"><span>✦</span> KÉO ĐỂ XOAY</div>
        <div class="hero-copy"><div class="eyebrow"><span class="dash"></span> YOUR ENGLISH FLIGHT DECK</div>
        <h1>English<br/><em>in orbit.</em></h1><p>Mỗi ngày một nhiệm vụ nhỏ. Luyện nghe, nói và viết theo nhịp của bạn.</p>
        <button class="primary" id="launch">Bắt đầu nhiệm vụ ${icon('arrow')}</button></div>
        <div class="corner" aria-hidden="true">FIG 01 / ORBITAL STUDY</div>
      </section>
      <section class="missions" aria-labelledby="mission-heading">
        <div class="section-head"><div><div class="eyebrow muted">01 / DAILY TRAINING</div><h2 id="mission-heading">Nhiệm vụ hôm nay</h2></div><span class="topic"><i></i> ${pack.topic}</span></div>
        <div class="cards">${tracks.map((t,i)=>`<button class="card ${t.color}" data-track="${t.id}"><span class="card-top"><span class="track-icon">${icon(t.id,22)}</span><span class="card-number">0${i+1} <span class="card-link">${icon('up',16)}</span></span></span><strong>${t.name}</strong><span class="card-sub">${t.sub}</span><span class="card-desc">${t.desc}</span><span class="card-bottom"><span>${t.time} PHÚT</span><span data-status="${t.id}"></span></span></button>`).join('')}</div>
      </section>
      <section class="panel progress" id="progress" aria-labelledby="progress-heading"><div><div class="eyebrow muted">02 / FLIGHT RECORD</div><h2 id="progress-heading">Tiến độ của bạn</h2></div><div id="daily"></div></section>
    </div>
    <div class="content" id="log" hidden><section class="panel log"><div class="eyebrow muted">02 / FLIGHT RECORD</div><h1>Nhật ký học</h1><div id="history"></div><a class="back" href="#deck">← Về Flight Deck</a></section></div>
    <footer>ORBIT ENGLISH <span>✦</span> SMALL STEPS, REAL PRACTICE</footer>
  </main>
  <dialog id="lesson" aria-labelledby="lesson-title"><div class="lesson-shell"><button class="close" aria-label="Đóng bài tập">${icon('x')}</button><div id="lesson-body"></div></div></dialog>`;

const lesson = document.querySelector('#lesson');
const lessonBody = document.querySelector('#lesson-body');
const speech = window.speechSynthesis;
let opened = null;
let utterance;

function sync() {
  const done = state.entries[today] ?? {};
  tracks.forEach(t => {
    document.querySelector(`[data-status=${t.id}]`).innerHTML = done[t.id] ? `${icon('check',14)} ĐÃ XONG` : '';
  });
  const count = tracks.filter(t => done[t.id]).length;
  document.querySelector('#launch').innerHTML = `${count === 3 ? 'Xem lại nhiệm vụ' : count ? 'Tiếp tục nhiệm vụ' : 'Bắt đầu nhiệm vụ'} ${icon('arrow')}`;
  document.querySelector('#daily').innerHTML = `<span class="daily-label"><strong>${count} / 3</strong> nhiệm vụ hôm nay</span><progress value="${count}" max="3" aria-label="Nhiệm vụ hôm nay"></progress>`;
  const days = Object.keys(state.entries).sort().reverse();
  document.querySelector('#history').innerHTML = days.length ? days.map(day => {
    const complete = tracks.filter(t => state.entries[day][t.id]);
    return `<div class="history-row"><strong>${dateLabel(day)}</strong><span>${complete.map(t=>t.name).join(' · ')}</span><span>${complete.length}/3</span></div>`;
  }).join('') : '<p>Chưa có nhiệm vụ nào được ghi lại. Hoàn thành một bài để bắt đầu nhật ký nhé.</p>';
}

function route() {
  const target = location.hash === '#log' ? 'log' : 'deck';
  ['deck','log'].forEach(id => {
    document.getElementById(id).hidden = id !== target;
    const link = document.querySelector(`[data-nav=${id}]`);
    if (id === target) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
  });
  window.scrollTo(0,0);
}

function open(t) {
  opened = t;
  const saved = state.entries[today]?.[t.id];
  lessonBody.innerHTML = `<div class="eyebrow muted">${t.name.toUpperCase()} / ${t.time} PHÚT</div><h2 id="lesson-title">${pack.title}</h2><p class="prompt" lang="en">${pack[t.id]}</p>
    ${t.id === 'listen' ? `<p>Nghe trước, trả lời bằng lời của bạn rồi mở transcript để đối chiếu.</p><div class="audio"><button class="secondary" id="play">▷ Phát audio</button><button class="secondary" id="stop" hidden>Dừng</button><span id="audio-status" role="status">Giọng đọc của thiết bị</span></div><details><summary>Mở transcript</summary><p lang="en">${pack.audio}</p></details>` : ''}
    ${t.id === 'speak' ? '<p>Nói thành tiếng trong 30–60 giây. Nếu bị bí, thử mở đầu bằng “I’d like to…” và thêm một ví dụ. Bài này không thu âm hay chấm điểm.</p>' : ''}
    ${t.id === 'write' ? '<p>Đọc lại một lượt để kiểm tra thì của động từ và cách nối ý. Bản nháp được lưu trên trình duyệt này.</p><label for="draft">Bản nháp của bạn</label><textarea id="draft" lang="en" rows="6" placeholder="Start with what happened…"></textarea>' : ''}
    <div class="lesson-end"><span id="lesson-status" role="status">${saved ? 'Đã ghi vào nhật ký hôm nay.' : ''}</span><button class="primary" id="complete">${saved ? 'Đóng bài' : 'Đánh dấu đã học'} ${icon('check',17)}</button></div>`;
  const draft = document.querySelector('#draft');
  if (draft) {
    draft.value = state.drafts[today] ?? '';
    draft.addEventListener('input', () => {
      state.drafts[today] = draft.value;
      document.querySelector('#lesson-status').textContent = persist() ? 'Đã lưu bản nháp.' : 'Không thể lưu bản nháp trên trình duyệt.';
    });
  }
  const play = document.querySelector('#play');
  if (play) {
    const stop = document.querySelector('#stop');
    const status = document.querySelector('#audio-status');
    play.disabled = !speech;
    if (!speech) status.textContent = 'Trình duyệt không hỗ trợ giọng đọc. Bạn vẫn có thể mở transcript.';
    const idle = message => { play.disabled = false; stop.hidden = true; status.textContent = message; };
    play.addEventListener('click', () => {
      utterance = new SpeechSynthesisUtterance(pack.audio);
      utterance.lang = 'en-US'; utterance.rate = .89;
      const voices = speech.getVoices().filter(v => /^en\b/i.test(v.lang) && v.localService);
      utterance.voice = voices.find(v => v.lang === 'en-US') ?? voices[0] ?? null;
      utterance.onend = () => idle('Đã phát xong.');
      utterance.onerror = () => idle('Không phát được. Bạn có thể mở transcript.');
      play.disabled = false; stop.hidden = false; status.textContent = 'Đang phát…';
      speech.cancel(); speech.speak(utterance);
    });
    stop.addEventListener('click', () => { if (utterance) utterance.onend = utterance.onerror = null; speech.cancel(); idle('Đã dừng.'); });
  }
  document.querySelector('#complete').addEventListener('click', () => {
    if (!saved) {
      if (draft && !draft.value.trim()) { draft.focus(); document.querySelector('#lesson-status').textContent = 'Viết vài câu trước khi đánh dấu đã học nhé.'; return; }
      (state.entries[today] ??= {})[t.id] = true;
      sync();
      if (!persist()) {
        document.querySelector('#lesson-status').textContent = 'Đã đánh dấu, nhưng trình duyệt không lưu được tiến độ.';
        document.querySelector('#complete').onclick = () => lesson.close();
        return;
      }
    }
    lesson.close();
  });
  lesson.showModal();
}

document.querySelector('.close').addEventListener('click', () => lesson.close());
lesson.addEventListener('close', () => { if (opened?.id === 'listen' && speech) { if (utterance) utterance.onend = utterance.onerror = null; speech.cancel(); } opened = null; });
document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => open(tracks.find(t => t.id === button.dataset.track))));
document.querySelector('#launch').addEventListener('click', () => open(tracks.find(t => !state.entries[today]?.[t.id]) ?? tracks[0]));
window.addEventListener('hashchange',route);
sync(); route(); mountOrbit(document.querySelector('#orbit'));
