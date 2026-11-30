import './study-lab.css';
import {newCardSchema} from '@orbit/contracts';

const api = '/api/v1';
const pendingKey = 'orbit:pending-review:v1';
const grades = [
  ['again', 'Quên', 'Chưa nhớ'], ['hard', 'Khó', 'Nhớ vất vả'],
  ['good', 'Tốt', 'Nhớ đúng'], ['easy', 'Dễ', 'Nhớ ngay'],
];
let pendingReview;
let reviewFlight;
let idSequence = 0;
const mounts = new WeakMap();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function hook(node, name) {
  node.dataset.study = name;
  return node;
}

function button(text, name, action, primary = false) {
  const node = hook(el('button', primary ? 'sl-button sl-primary' : 'sl-button', text), name);
  node.type = 'button';
  if (action) node.addEventListener('click', action);
  return node;
}

function labeled(text, control) {
  const label = el('label', 'sl-field');
  label.append(el('span', '', text), control);
  return label;
}

function live(name) {
  const node = hook(el('p', 'sl-status'), name);
  node.setAttribute('role', 'status');
  return node;
}

function english(tag, className, text) {
  const node = el(tag, className, text);
  node.lang = 'en';
  return node;
}

function disclosure(label, name, contents) {
  const detail = el('details', 'sl-disclosure');
  detail.append(hook(el('summary', '', label), name), ...contents);
  return detail;
}

async function request(path, body) {
  const response = await fetch(`${api}${path}`, {
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
    ...(body && {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}),
  });
  if (!response.ok) throw Object.assign(new Error(`Study API: ${response.status}`), {status: response.status});
  return response.json();
}

function readPending() {
  if (pendingReview !== undefined) return pendingReview;
  try {
    const entry = JSON.parse(sessionStorage.getItem(pendingKey));
    if (typeof entry?.id === 'string' && typeof entry.body?.requestId === 'string'
      && Number.isInteger(entry.body.version) && grades.some(([grade]) => grade === entry.body.grade)) {
      return (pendingReview = entry);
    }
  } catch { /* In-memory retry still works when storage is unavailable. */ }
  return (pendingReview = null);
}

function rememberPending(entry) {
  pendingReview = entry;
  try {
    if (entry) sessionStorage.setItem(pendingKey, JSON.stringify(entry));
    else sessionStorage.removeItem(pendingKey);
  } catch { /* In-memory retry still works when storage is unavailable. */ }
}

function sendReview(entry, onStudyChanged) {
  if (reviewFlight?.entry === entry) return reviewFlight.result;
  const result = (async () => {
    try {
      const {review} = await request(`/cards/${encodeURIComponent(entry.id)}/reviews`, entry.body);
      if (!review || !Number.isInteger(review.version)) {
        throw new Error('Unconfirmed review');
      }
      rememberPending(null);
      // Progress refresh failure must not undo or re-submit a confirmed review.
      void Promise.resolve().then(() => onStudyChanged?.()).catch(error => {
        console.error('Could not refresh study progress', error);
      });
      return 'success';
    } catch (error) {
      if (error.status === 409) {
        rememberPending(null);
        return 'stale';
      }
      if ([400, 401, 403, 404, 405, 422].includes(error.status)) {
        rememberPending(null);
        return 'rejected';
      }
      return 'retry';
    } finally {
      reviewFlight = null;
    }
  })();
  reviewFlight = {entry, result};
  return result;
}

function selectionFrom(transcript) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!transcript.contains(range.startContainer) || !transcript.contains(range.endContainer)) return null;
  const term = range.toString().trim();
  if (!term) return null;
  const before = document.createRange();
  before.selectNodeContents(transcript);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length + range.toString().length - range.toString().trimStart().length;
  const end = start + term.length;
  const text = transcript.textContent;
  const segments = globalThis.Intl?.Segmenter
    ? Array.from(new Intl.Segmenter('en', {granularity: 'sentence'}).segment(text))
    : Array.from(text.matchAll(/[^.!?]+[.!?]*|[.!?]+/gu), match => ({index: match.index, segment: match[0]}));
  const context = segments.filter(({index, segment}) => index < end && index + segment.length > start);
  return {term, sentence: context.map(({segment}) => segment).join('').trim() || term};
}

function makePlayer(text, isActive) {
  const row = el('div', 'sl-audio');
  const status = live('audio-status');
  let voiceLine;
  let play;
  const speech = window.speechSynthesis;
  const stop = button('Dừng', 'stop', () => reset('Đã dừng phát.'));
  stop.disabled = true;

  function reset(message) {
    if (voiceLine) {
      voiceLine = null;
      speech.cancel();
    }
    play.disabled = !speech || !window.SpeechSynthesisUtterance;
    stop.disabled = true;
    status.textContent = message;
  }

  play = button('Nghe bài', 'listen', () => {
    if (!isActive()) return;
    const localVoices = speech.getVoices().filter(voice => voice.localService && /^en(?:-|_|$)/i.test(voice.lang));
    const voice = localVoices.find(item => /^en-US$/i.test(item.lang)) ?? localVoices[0];
    if (!voice) {
      status.textContent = 'Chưa tìm thấy giọng tiếng Anh trên thiết bị. Hãy thử lại hoặc mở bản chép lời.';
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.9;
    const finish = message => {
      if (voiceLine !== utterance) return;
      voiceLine = null;
      reset(message);
    };
    utterance.onend = () => finish('Đã phát xong.');
    utterance.onerror = () => finish('Không phát được. Hãy thử lại hoặc mở bản chép lời.');
    voiceLine = utterance;
    play.disabled = true;
    stop.disabled = false;
    status.textContent = 'Đang phát bằng giọng trên thiết bị…';
    try { speech.speak(utterance); }
    catch { finish('Không phát được. Bạn vẫn có thể mở bản chép lời.'); }
  }, true);
  const supported = Boolean(speech && window.SpeechSynthesisUtterance);
  reset(supported ? 'Giọng đọc thiết bị (dự phòng).' : 'Thiết bị không hỗ trợ đọc. Bạn vẫn có thể mở bản chép lời.');
  row.append(play, stop, status);
  return {row, stop: () => reset('Đã dừng phát.')};
}

function cardForm(lesson, isActive) {
  const form = hook(el('form', 'sl-form'), 'card-form');
  const term = hook(english('input'), 'card-term');
  const meaning = hook(el('input'), 'card-meaning');
  const sentence = hook(english('textarea'), 'card-sentence');
  const status = live('card-status');
  const save = button('Lưu thẻ', 'save-card', null, true);
  const fields = {term, meaning, sentence};
  save.type = 'submit';
  term.placeholder = 'e.g. follow up';
  sentence.rows = 3;
  for (const field of Object.values(fields)) {
    field.required = true;
    field.addEventListener('input', () => field.setCustomValidity(''));
  }
  form.append(
    el('h3', 'sl-subhead', 'Tạo thẻ từ vựng'),
    el('p', 'sl-copy', 'Dùng cụm từ trong bản chép lời hoặc tự nhập cụm từ, nghĩa và câu ví dụ.'),
    labeled('Từ / cụm từ', term), labeled('Nghĩa', meaning), labeled('Câu ngữ cảnh', sentence),
  );
  const actions = el('div', 'sl-actions');
  actions.append(save, status);
  form.append(actions);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled) return;
    for (const field of Object.values(fields)) {
      field.setCustomValidity(field.value.trim() ? '' : 'Vui lòng nhập nội dung.');
    }
    if (!form.reportValidity()) return;
    const input = newCardSchema.safeParse({lessonSlug: lesson.slug, term: term.value, meaning: meaning.value, sentence: sentence.value});
    if (!input.success) {
      for (const issue of input.error.issues) {
        const field = fields[issue.path[0]];
        if (field && issue.code === 'too_big') field.setCustomValidity(`Tối đa ${issue.maximum} ký tự.`);
      }
      status.textContent = 'Hãy kiểm tra độ dài của cụm từ, nghĩa và câu ngữ cảnh.';
      form.reportValidity();
      return;
    }
    save.disabled = true;
    form.setAttribute('aria-busy', 'true');
    for (const field of Object.values(fields)) field.readOnly = true;
    status.textContent = 'Đang lưu thẻ…';
    try {
      const {card} = await request('/cards', input.data);
      if (!card) throw new Error('Missing card');
      if (!isActive()) return;
      form.reset();
      status.textContent = 'Đã lưu thẻ. Bạn có thể mở Ôn thẻ để luyện tập.';
    } catch (error) {
      if (!isActive()) return;
      status.textContent = error.status === 409
        ? 'Thẻ này đã có trong bộ từ vựng. Không tạo thêm thẻ trùng.'
        : error.status === 400 || error.status === 422
          ? 'Không lưu được thẻ. Hãy kiểm tra nội dung hoặc rút ngắn các mục rồi thử lại.'
          : 'Chưa xác nhận được việc lưu. Nội dung vẫn còn để bạn thử lại.';
    } finally {
      save.disabled = false;
      form.removeAttribute('aria-busy');
      for (const field of Object.values(fields)) field.readOnly = false;
    }
  });
  return {form, use(selection) {
    if (save.disabled) return false;
    if (!selection) {
      status.textContent = 'Hãy bôi đen một cụm từ trong bản chép lời hoặc nhập cụm từ trực tiếp.';
      return false;
    }
    term.value = selection.term;
    sentence.value = selection.sentence;
    term.setCustomValidity('');
    sentence.setCustomValidity('');
    status.textContent = 'Đã điền cụm từ và câu ngữ cảnh. Hãy bổ sung hoặc kiểm tra nghĩa.';
    meaning.focus();
    return true;
  }};
}

function mountLibrary(root, isActive, preferredLesson) {
  const layout = el('div', 'sl-library');
  const index = el('section', 'sl-index sl-panel');
  const detail = el('section', 'sl-lesson sl-panel');
  const search = hook(el('input'), 'search');
  search.type = 'search';
  search.placeholder = 'Tiêu đề hoặc chủ đề';
  const level = hook(el('select'), 'level');
  const topic = hook(el('select'), 'topic');
  const options = (select, initial, values) => {
    const option = (label, value) => Object.assign(el('option', '', label), {value});
    select.replaceChildren(option(initial, ''), ...values.map(value => option(value, value)));
  };
  options(level, 'Mọi cấp độ', ['B1', 'B2']);
  options(topic, 'Mọi chủ đề', []);
  const filters = el('div', 'sl-filters');
  filters.append(labeled('Tìm bài học', search), labeled('Cấp độ', level), labeled('Chủ đề', topic));
  const count = live('library-status');
  const list = hook(el('ul', 'sl-list'), 'lessons');
  const retry = button('Thử tải lại', 'retry-lessons', () => load(true));
  retry.hidden = true;
  index.append(el('h2', 'sl-kicker', 'Danh mục bài học'), filters, count, retry, list);
  layout.append(index, detail);
  root.append(layout);

  let lessons = [];
  let selected;
  let activeAudio;
  let loaded = false;

  function open(lesson, moveFocus) {
    if (lesson === selected) {
      if (moveFocus) detail.querySelector('h2')?.focus();
      return;
    }
    activeAudio?.stop();
    activeAudio = null;
    selected = lesson;
    if (!lesson) {
      detail.replaceChildren(el('h2', 'sl-subhead', 'Không có bài để mở'), el('p', 'sl-copy', 'Hãy đổi bộ lọc hoặc thử tải lại thư viện.'));
      return;
    }
    const badges = el('div', 'sl-meta');
    badges.append(el('span', 'sl-tag', lesson.level), el('span', 'sl-topic', lesson.topic));
    const title = english('h2', 'sl-lesson-title', lesson.title);
    title.tabIndex = -1;
    activeAudio = makePlayer(lesson.transcript, isActive);
    const transcript = hook(english('p', 'sl-transcript', lesson.transcript), 'transcript');
    const {form, use} = cardForm(lesson, () => isActive() && selected === lesson);
    let selectedText;
    transcript.addEventListener('pointerdown', () => { selectedText = null; });
    transcript.addEventListener('pointerup', () => { selectedText = selectionFrom(transcript); });
    const selectPhrase = button('Dùng cụm từ đã chọn', 'use-selection', () => {
      if (use(selectionFrom(transcript) ?? selectedText)) selectedText = null;
    });
    selectPhrase.addEventListener('pointerdown', () => {
      selectedText = selectionFrom(transcript) ?? selectedText;
    });
    const transcriptBox = disclosure('Mở bản chép lời', 'toggle-transcript', [
      transcript, el('p', 'sl-copy', 'Bôi đen một cụm từ để tự điền câu chứa cụm từ đó.'), selectPhrase,
    ]);
    const check = el('div', 'sl-check');
    check.append(el('h3', 'sl-kicker', '02 / Kiểm tra nghe hiểu'), english('p', 'sl-question', lesson.question),
      disclosure('Xem đáp án', 'toggle-answer', [english('p', 'sl-context', lesson.answer)]));
    detail.replaceChildren(badges, title, el('p', 'sl-kicker', '01 / Nghe & đọc'), activeAudio.row, transcriptBox, check, form);
    if (moveFocus) title.focus();
  }

  function filter() {
    if (!loaded) return;
    const query = search.value.trim().toLocaleLowerCase('vi');
    const visible = lessons.filter(lesson => (!level.value || lesson.level === level.value)
      && (!topic.value || lesson.topic === topic.value)
      && `${lesson.title} ${lesson.topic}`.toLocaleLowerCase('vi').includes(query));
    // Keep a lesson (and any unsaved card) open while browsing other results.
    if (!selected && visible.length) open(visible[0], false);
    count.textContent = visible.length ? `${visible.length} bài học` : 'Không tìm thấy bài phù hợp.';
    list.replaceChildren(...visible.map(lesson => {
      const item = el('li');
      const pick = button('', 'lesson', () => {
        open(lesson, true);
        list.querySelector('[aria-current]')?.removeAttribute('aria-current');
        pick.setAttribute('aria-current', 'true');
      });
      pick.classList.add('sl-pick');
      pick.dataset.lessonSlug = lesson.slug;
      if (lesson === selected) pick.setAttribute('aria-current', 'true');
      pick.append(english('span', 'sl-pick-title', lesson.title), el('span', 'sl-pick-meta', `${lesson.level} / ${lesson.topic}`));
      item.append(pick);
      return item;
    }));
  }

  async function load(moveFocus = false) {
    retry.hidden = true;
    count.textContent = 'Đang tải thư viện…';
    if (moveFocus) { count.tabIndex = -1; count.focus(); }
    detail.replaceChildren(el('p', 'sl-copy', 'Đang tải bài học…'));
    index.setAttribute('aria-busy', 'true');
    for (const input of [search, level, topic]) input.disabled = true;
    try {
      const data = await request('/lessons');
      if (!isActive()) return;
      if (!Array.isArray(data.lessons)) throw new Error('Missing lessons');
      lessons = data.lessons;
      loaded = true;
      options(topic, 'Mọi chủ đề', [...new Set(lessons.map(lesson => lesson.topic).filter(Boolean))].sort());
      for (const input of [search, level, topic]) input.disabled = false;
      if (lessons.length) {
        const preferred = lessons.find(item => item.slug === preferredLesson);
        if (preferred) open(preferred, false);
        filter();
      }
      else {
        count.textContent = 'Thư viện chưa có bài học.';
        detail.replaceChildren(el('h2', 'sl-subhead', 'Chưa có bài học'));
      }
    } catch {
      if (!isActive()) return;
      count.textContent = 'Không tải được bài học. Hãy kiểm tra kết nối rồi thử lại.';
      detail.replaceChildren(el('h2', 'sl-subhead', 'Thư viện chưa kết nối'));
      retry.hidden = false;
    } finally { index.removeAttribute('aria-busy'); }
  }

  search.addEventListener('input', filter);
  level.addEventListener('change', filter);
  topic.addEventListener('change', filter);
  // Stop playback when a route hides this view, including a retained mount.
  const visibility = new MutationObserver(() => {
    if (!isActive() || root.closest('[hidden]')) activeAudio?.stop();
  });
  for (let node = root.parentElement; node; node = node.parentElement) {
    visibility.observe(node, {attributes: true, attributeFilter: ['hidden'], childList: true});
  }
  void load();
  return () => {
    visibility.disconnect();
    activeAudio?.stop();
  };
}

function mountReview(root, isActive, onStudyChanged) {
  const panel = el('section', 'sl-review sl-panel');
  const strip = el('div', 'sl-review-strip');
  const count = hook(el('p', 'sl-kicker', 'Hàng đợi ôn tập'), 'review-count');
  const refresh = button('Tải lại hàng đợi', 'refresh-due', () => load(true));
  strip.append(count, refresh);
  const status = live('review-status');
  status.tabIndex = -1;
  const stage = el('div', 'sl-stage');
  panel.append(strip, stage, status);
  root.append(panel);
  let queue = [];
  let total = 0;
  let busy = false;

  function empty(title, body, action) {
    const head = el('h2', 'sl-subhead', title);
    head.tabIndex = -1;
    stage.replaceChildren(head, el('p', 'sl-copy', body));
    if (action) stage.append(action);
    return head;
  }

  function renderCard(moveFocus = false) {
    refresh.disabled = false;
    const card = queue[0];
    if (!card) {
      count.textContent = '0 thẻ đến hạn';
      const heading = empty(total ? 'Đã ôn hết hàng đợi này' : 'Không có thẻ đến hạn',
        'Tải lại hàng đợi để kiểm tra xem còn thẻ nào đến hạn không.');
      if (moveFocus) heading.focus();
      return;
    }
    count.textContent = `Thẻ ${total - queue.length + 1} / ${total} · Còn ${queue.length}`;
    const face = hook(el('div', 'sl-face'), 'review-card');
    face.dataset.cardId = card.id;
    const term = hook(english('h2', 'sl-term', card.term), 'review-term');
    term.tabIndex = -1;
    face.append(el('p', 'sl-kicker', 'Mặt trước / Từ vựng'), term, english('p', 'sl-context', card.sentence));
    const answer = hook(el('div', 'sl-answer'), 'review-answer');
    answer.id = `sl-review-answer-${++idSequence}`;
    answer.hidden = true;
    answer.append(el('p', 'sl-kicker', 'Mặt sau / Nghĩa'), el('p', 'sl-meaning', card.meaning));
    if (/^[A-Za-z0-9_-]{11}$/.test(card.videoId ?? '')) {
      const source = el('a', 'sl-button', 'Mở video nguồn ↗');
      source.href = `https://www.youtube.com/watch?v=${card.videoId}`;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      answer.append(source);
    }
    const actions = el('div', 'sl-grades');
    actions.setAttribute('aria-label', 'Mức độ ghi nhớ');
    actions.setAttribute('role', 'group');
    for (const [grade, label, hint] of grades) {
      const gradeButton = button(label, 'grade', () => {
        if (busy || readPending()) return;
        const entry = {id: card.id, body: {requestId: crypto.randomUUID(), version: card.version, grade}};
        rememberPending(entry);
        void submit(entry);
      });
      gradeButton.dataset.grade = grade;
      gradeButton.append(el('small', '', hint));
      actions.append(gradeButton);
    }
    answer.append(el('p', 'sl-copy', 'Bạn nhớ cụm từ này đến mức nào?'), actions);
    const reveal = button('Hiện đáp án', 'reveal-card', () => {
      answer.hidden = false;
      reveal.setAttribute('aria-expanded', 'true');
      answer.tabIndex = -1;
      answer.focus();
      reveal.hidden = true;
    }, true);
    reveal.setAttribute('aria-expanded', 'false');
    reveal.setAttribute('aria-controls', answer.id);
    face.append(reveal, answer);
    stage.replaceChildren(face);
    if (moveFocus) term.focus();
  }

  function renderPending(moveFocus = false) {
    const entry = readPending();
    count.textContent = 'Chờ xác nhận lượt ôn';
    refresh.disabled = true;
    const grade = grades.find(([key]) => key === entry.body.grade)[1];
    const retry = button('Thử gửi lại lượt ôn', 'retry-review', () => void submit(entry), true);
    const head = empty('Lượt ôn chưa được xác nhận', `Lựa chọn “${grade}” đã được giữ lại. Thử lại sẽ không ghi thêm lượt ôn trùng.`, retry);
    if (moveFocus) head.focus();
  }

  async function load(moveFocus = false, notice = '') {
    if (busy) return;
    const pending = readPending();
    if (pending) {
      if (reviewFlight?.entry === pending) void submit(pending, moveFocus);
      else renderPending(moveFocus);
      return;
    }
    busy = true;
    refresh.disabled = true;
    panel.setAttribute('aria-busy', 'true');
    count.textContent = 'Hàng đợi ôn tập';
    status.textContent = notice || 'Đang tải thẻ đến hạn…';
    if (moveFocus) status.focus();
    stage.replaceChildren();
    try {
      const {cards} = await request('/cards/due');
      if (!isActive()) return;
      if (!Array.isArray(cards)) throw new Error('Missing due queue');
      queue = cards;
      total = cards.length;
      status.textContent = notice;
      renderCard(moveFocus);
    } catch {
      if (!isActive()) return;
      status.textContent = `${notice ? `${notice} ` : ''}Không tải được thẻ. Hãy thử lại.`;
      const retry = button('Thử tải lại', 'retry-due', () => load(true, notice), true);
      const heading = empty('Chưa tải được hàng đợi', 'Kiểm tra kết nối với máy chủ học tập rồi thử lại.', retry);
      if (moveFocus) heading.focus();
    } finally {
      busy = false;
      refresh.disabled = false;
      panel.removeAttribute('aria-busy');
    }
  }

  async function submit(entry, moveFocus = true) {
    if (busy || readPending() !== entry) return;
    busy = true;
    refresh.disabled = true;
    for (const control of stage.querySelectorAll('button')) control.disabled = true;
    panel.setAttribute('aria-busy', 'true');
    status.textContent = 'Đang ghi lượt ôn…';
    if (moveFocus) status.focus();
    const outcome = await sendReview(entry, onStudyChanged).finally(() => {
      busy = false;
      panel.removeAttribute('aria-busy');
    });
    if (!isActive()) return;
    if (outcome === 'success') {
      if (queue[0]?.id === entry.id) {
        queue.shift();
        status.textContent = 'Đã ghi lượt ôn.';
        renderCard(moveFocus);
      } else void load(moveFocus, 'Đã ghi lượt ôn.');
    } else if (outcome === 'stale') void load(moveFocus, 'Thẻ đã thay đổi. Hàng đợi được tải lại.');
    else if (outcome === 'rejected') void load(moveFocus, 'Máy chủ không chấp nhận lượt ôn này.');
    else {
      status.textContent = 'Mất kết nối hoặc chưa nhận được phản hồi.';
      renderPending(moveFocus);
    }
  }

  void load();
}

export function mountStudyLab(host, kind, onStudyChanged, preferredLesson) {
  if (kind !== 'library' && kind !== 'review') throw new TypeError('Unknown study view');
  mounts.get(host)?.();
  const root = el('div', 'study-lab');
  root.dataset.studyLab = kind;
  const header = el('header', 'sl-header');
  const library = kind === 'library';
  header.append(el('p', 'sl-kicker', library ? '01 / INPUT LAB' : '02 / MEMORY LAB'),
    el('h1', 'sl-title', library ? 'Thư viện bài học' : 'Ôn thẻ từ vựng'),
    el('p', 'sl-copy', library ? 'Nghe, đối chiếu bản chép lời và lưu những cụm từ bạn muốn dùng lại.'
      : 'Nhớ lại nghĩa trước khi lật thẻ, rồi chọn mức độ ghi nhớ của bạn.'));
  root.append(header);
  host.replaceChildren(root);
  const isActive = () => root.parentNode === host;
  const dispose = library ? mountLibrary(root, isActive, preferredLesson) : mountReview(root, isActive, onStudyChanged);
  const cleanup = () => {
    if (mounts.get(host) !== cleanup) return;
    dispose?.();
    root.remove();
    mounts.delete(host);
  };
  mounts.set(host, cleanup);
  return cleanup;
}
