import {z} from 'zod';

export const articleSearchSchema = z.strictObject({query:z.string().trim().min(2).max(180)});
export const articleSearchResultSchema = z.object({articles:z.array(z.object({
  id:z.number().int().positive(),title:z.string().trim().min(1).max(512),description:z.string().trim().max(500).nullable(),
})).max(8)});

export function articleUrl(id:number) {
  return `https://en.wikipedia.org/?curid=${id}`;
}
