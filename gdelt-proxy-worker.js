/* OPTIONAL — only needed if browsers block direct GDELT requests.
   Free Cloudflare Workers proxy: it forwards the search to GDELT and adds the
   permission header (CORS) that lets your website read the answer.
   No API key is involved. Paste this into a new Cloudflare Worker, deploy it,
   then put the worker address in SEARCH_PROXY at the top of script.js. */

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "https://abebeabiot.github.io",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Content-Type": "application/json; charset=utf-8"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const incoming = new URL(request.url);
    const target = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    for (const key of ["query", "mode", "format", "maxrecords", "timespan", "sort"]) {
      const value = incoming.searchParams.get(key);
      if (value) target.searchParams.set(key, value);
    }

    try {
      const upstream = await fetch(target.toString(), { headers: { "User-Agent": "VerifyEthiopia/2.0" } });
      return new Response(await upstream.text(), { status: upstream.status, headers: cors });
    } catch {
      return new Response("Upstream error", { status: 502, headers: cors });
    }
  }
};
