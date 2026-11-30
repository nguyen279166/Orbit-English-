import { z } from 'zod';

const format = {
  type:'object', properties:{phonetic:{type:'string'},exampleEn:{type:'string'}},
  required:['phonetic','exampleEn'], additionalProperties:false,
};
const output = z.object({phonetic:z.string(),exampleEn:z.string()});
const localModel = z.object({details:z.object({format:z.literal('gguf')}),remote_host:z.string().optional(),remote_model:z.string().optional()});

export async function generateVocabulary(term: string, missing: {phonetic:boolean;exampleEn:boolean}, signal?: AbortSignal) {
  const model = process.env.ORBIT_VOCAB_MODEL?.trim();
  if (!model || /cloud/i.test(model)) return null;
  try {
    const request = {method:'POST', headers:{'Content-Type':'application/json'}, redirect:'error' as const,
      signal:AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])])};
    const inspection = await fetch('http://127.0.0.1:11434/api/show',{...request,body:JSON.stringify({model})});
    if (!inspection.ok) return null;
    const metadata = localModel.safeParse(await inspection.json());
    if (!metadata.success || metadata.data.remote_host || metadata.data.remote_model) return null;
    const response = await fetch('http://127.0.0.1:11434/api/generate', {
      ...request,
      body:JSON.stringify({model,stream:false,format,options:{temperature:0,num_predict:200},
        system:'You help an English learner. For the supplied English term, write a short natural English example using the exact term and give its General American IPA between slashes. Only fill requested fields; use empty strings for fields not requested or where unsure. Return JSON only.',
        prompt:JSON.stringify({term,missing}),
      }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const result = output.safeParse(JSON.parse(body.response));
    if (!result.success) return null;
    const phonetic = result.data.phonetic.trim();
    const exampleEn = result.data.exampleEn.trim();
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]");
    return {
      phonetic:missing.phonetic && /^\/[^/\x00-\x1f]{1,118}\/$/.test(phonetic) ? phonetic : '',
      exampleEn:missing.exampleEn && exampleEn.length <= 400 && !/[\x00-\x1f]/.test(exampleEn) && /[.!?]$/.test(exampleEn)
        && new RegExp(`\\b${escapedTerm}\\b`, 'i').test(exampleEn) ? exampleEn : '',
    };
  } catch { return null; }
}
