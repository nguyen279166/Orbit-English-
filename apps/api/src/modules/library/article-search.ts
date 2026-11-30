import {articleSearchResultSchema, articleSearchSchema} from '@orbit/contracts';
import type {RequestHandler} from 'express';

export function articleSearch():RequestHandler {
  let searching = false;
  return async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const input = articleSearchSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({error:'INVALID_ARTICLE_QUERY'});
    if (searching) return res.status(429).json({error:'ARTICLE_SEARCH_BUSY'});
    const url = new URL('https://en.wikipedia.org/w/rest.php/v1/search/page');
    url.search = new URLSearchParams({q:input.data.query,limit:'8'}).toString();
    const abort = new AbortController();
    const closed = () => { if (!res.writableEnded) abort.abort(); };
    res.once('close',closed);
    searching = true;
    try {
      const result = await fetch(url,{redirect:'error',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(6000)]),
        headers:{Accept:'application/json','User-Agent':'OrbitEnglish/0.1 (https://github.com/nguyen279166/Orbit-English-)'}});
      if (result.status === 429) return res.status(429).json({error:'ARTICLE_SEARCH_RATE_LIMITED'});
      if (!result.ok) throw new Error('Article search failed');
      const payload = await result.json();
      const output = articleSearchResultSchema.parse({articles:payload?.pages});
      if (!abort.signal.aborted) res.json(output);
    } catch {
      if (!abort.signal.aborted) res.status(502).json({error:'ARTICLE_SEARCH_UNAVAILABLE'});
    } finally {
      searching = false;
      res.off('close',closed);
    }
  };
}
