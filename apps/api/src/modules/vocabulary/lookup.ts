type Details = { meaning: string; phonetic: string; exampleEn: string };

// Original practice examples, available without a network connection.
const glossary = new Map<string, Details>([
  ['carry on', { meaning: 'tiếp tục', phonetic: '/ˈkæri ɒn/', exampleEn: 'We can carry on after a short break.' }],
  ['connect the dots', { meaning: 'xâu chuỗi các dữ kiện', phonetic: '/kəˈnekt ðə dɒts/', exampleEn: 'The timestamps helped us connect the dots.' }],
  ['drop out', { meaning: 'bỏ học giữa chừng; rút lui', phonetic: '/drɒp aʊt/', exampleEn: 'He decided not to drop out of the course.' }],
  ['walk through', { meaning: 'hướng dẫn hoặc xem xét từng bước', phonetic: '/wɔːk θruː/', exampleEn: 'Let’s walk through the form together.' }],
  ['trade-off', { meaning: 'sự đánh đổi', phonetic: '/ˈtreɪd ɒf/', exampleEn: 'There is a trade-off between cost and speed.' }],
  ['commencement', { meaning: 'lễ tốt nghiệp; sự bắt đầu', phonetic: '/kəˈmensmənt/', exampleEn: 'My family came to the commencement ceremony.' }],
  ['graduation', { meaning: 'sự tốt nghiệp; lễ tốt nghiệp', phonetic: '/ˌɡrædʒuˈeɪʃən/', exampleEn: 'She started her first job after graduation.' }],
  ['front desk', { meaning: 'quầy lễ tân', phonetic: '/ˌfrʌnt ˈdesk/', exampleEn: 'You can collect your visitor pass at the front desk.' }],
  ['set up', { meaning: 'sắp xếp; chuẩn bị; thiết lập', phonetic: '/set ʌp/', exampleEn: 'Could you set up the chairs before the workshop?' }],
  ['drip', { meaning: 'nhỏ giọt; rỉ nước', phonetic: '/drɪp/', exampleEn: 'The tap began to drip again after dinner.' }],
  ['pick up', { meaning: 'đến lấy; đón ai đó', phonetic: '/pɪk ʌp/', exampleEn: 'I’ll pick up my library books on the way home.' }],
  ['breakdown', { meaning: 'bản phân tích chi tiết theo từng mục', phonetic: '/ˈbreɪkdaʊn/', exampleEn: 'Could you send me a breakdown of the delivery costs?' }],
  ['handover note', { meaning: 'ghi chú bàn giao công việc', phonetic: '/ˈhændəʊvə nəʊt/', exampleEn: 'I left a handover note with the next steps for each task.' }],
]);

export function normalizeLookup(term: string) {
  return term.normalize('NFKC').toLowerCase().replace(/’/g, "'").trim().replace(/\s+/g, ' ');
}

function text(value: unknown, limit: number) {
  return typeof value === 'string' && value.trim().length <= limit ? value.trim() : '';
}

async function providerJson(url: string) {
  try {
    const res = await fetch(url, {signal:AbortSignal.timeout(4000), redirect:'error'});
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

export async function lookupTerm(term: string, online: boolean) {
  const local = glossary.get(term);
  if (local) return { ...local, source:'local' };
  const empty = {meaning:'',phonetic:'',exampleEn:''};
  if (!online) return {...empty,source:'none'};
  const encoded = encodeURIComponent(term);
  const [dict, translation] = await Promise.all([
    providerJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`),
    providerJson(`https://api.mymemory.translated.net/get?q=${encoded}&langpair=en%7Cvi`),
  ]);
  const details = {...empty};
  if (Number(translation?.responseStatus) === 200) {
    const meaning = text(translation.responseData?.translatedText, 240);
    if (meaning.toLowerCase() !== term) details.meaning = meaning;
  }
  for (const entry of Array.isArray(dict) ? dict : []) {
    details.phonetic ||= text(entry?.phonetic,120);
    for (const phonetic of Array.isArray(entry?.phonetics) ? entry.phonetics : []) details.phonetic ||= text(phonetic?.text,120);
    for (const meaning of Array.isArray(entry?.meanings) ? entry.meanings : []) {
      for (const def of Array.isArray(meaning?.definitions) ? meaning.definitions : []) details.exampleEn ||= text(def?.example,400);
    }
  }
  return {...details,source:Object.values(details).some(Boolean) ? 'online' : 'none'};
}
