// Optional Cloudflare Pages Function. This fixed URL only serves the three local stops.
export async function onRequestGet() {
  const url = 'https://www.wienerlinien.at/ogd_realtime/monitor?diva=60200951&diva=60201735&diva=60200607';
  const response = await fetch(url, {cf: {cacheEverything: true, cacheTtl: 15}});
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    return new Response('Monitor unavailable', {status:502});
  }
  return new Response(response.body, {
    headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=15'}
  });
}
