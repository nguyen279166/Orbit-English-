import { expect, test } from 'vitest';
import type { Lesson } from '../apps/web/src/zip/types/orbit.js';
import { filterLessons } from '../apps/web/src/zip/utils/studyLogic.js';

const lesson: Lesson = {
  id: 'planning', code: 'B1-01', title: 'Weekly planning', topicVi: 'Đặt mục tiêu',
  level: 'B1', durationSec: 30, summaryVi: '',
  transcript: [{id: '1', startSec: 0, endSec: 30, speaker: 'Alex', text: 'We will carry on tomorrow.'}],
  highlights: [{id: '1', lineId: '1', phrase: 'keep going', suggestedMeaningVi: '', usageNoteVi: ''}],
  question: {prompt: '', options: [], correctIndex: 0, explanationVi: ''},
};

test('finds Vietnamese topics with or without accents and ignores extra whitespace', () => {
  expect(filterLessons([lesson], '  DAT   muc tieu ', 'ALL')).toEqual([lesson]);
  expect(filterLessons([lesson], 'Đặt mục tiêu', 'B1')).toEqual([lesson]);
});

test('finds phrases in transcripts, whole readings and highlights', () => {
  expect(filterLessons([lesson], 'carry on', 'B1')).toEqual([lesson]);
  expect(filterLessons([lesson], 'keep going', 'ALL')).toEqual([lesson]);
  const reading = {...lesson, transcript: [], transcriptText: 'Check the weather before you leave.'};
  expect(filterLessons([reading], 'check the weather', 'ALL')).toEqual([reading]);
});

test('keeps title, code and CEFR filtering intact', () => {
  expect(filterLessons([lesson], 'weekly', 'ALL')).toEqual([lesson]);
  expect(filterLessons([lesson], 'b1-01', 'ALL')).toEqual([lesson]);
  expect(filterLessons([lesson], '', 'B1')).toEqual([lesson]);
  expect(filterLessons([lesson], 'carry on', 'B2')).toEqual([]);
  expect(filterLessons([lesson], 'unrelated', 'ALL')).toEqual([]);
});
