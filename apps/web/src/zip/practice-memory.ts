import {useSyncExternalStore} from 'react';
import {z} from 'zod';

const questionSchema = z.object({prompt:z.string(),options:z.array(z.string()),correctIndex:z.number().int(),explanationVi:z.string(),evidence:z.string().optional()});
const mistakeSchema = z.object({id:z.string(),skill:z.enum(['Nghe','Đọc']),question:questionSchema});
const schema = z.object({mistakes:z.array(mistakeSchema),writingFocus:z.string()});
export type Mistake = z.infer<typeof mistakeSchema>;
const key = 'orbit:practice-memory:v1';
const event = 'orbit:practice-memory';
const empty = {mistakes:[],writingFocus:''};
let temporary:string|null = null;
function snapshot() {
  if (temporary !== null) return temporary;
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}
function read(raw:string) {
  try { return schema.parse(JSON.parse(raw)); } catch { return empty; }
}
function subscribe(callback:() => void) {
  window.addEventListener(event,callback);
  window.addEventListener('storage',callback);
  return () => {window.removeEventListener(event,callback); window.removeEventListener('storage',callback);};
}
function update(next:z.infer<typeof schema>) {
  const raw = JSON.stringify(next);
  try {localStorage.setItem(key,raw); temporary = null;} catch {temporary = raw;}
  window.dispatchEvent(new Event(event));
  return temporary === null;
}

export function usePracticeMemory() { return read(useSyncExternalStore(subscribe,snapshot)); }
export function rememberMistake(item:Mistake) {
  const data = read(snapshot());
  update({...data,mistakes:[item,...data.mistakes.filter(existing => existing.id !== item.id)].slice(0,60)});
}
export function clearMistake(id:string) {
  const data = read(snapshot());
  update({...data,mistakes:data.mistakes.filter(item => item.id !== id)});
}
export function saveWritingFocus(text:string) { return update({...read(snapshot()),writingFocus:text.trim().slice(0,500)}); }
