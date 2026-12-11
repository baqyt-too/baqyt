module.exports = async function portal(req,res) {
  const incoming = new URL(req.url,'http://localhost');
  const route = incoming.searchParams.get('portalRoute') || incoming.pathname.slice(5);
  if (!/^[a-zA-Z0-9_/-]+$/.test(route)) {
    res.statusCode = 404;
    return res.end();
  }
  req.url = '/api/' + route;
  if (!process.env.DATABASE_URL && process.env.VERCEL) {
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    if (req.method === 'GET' && route === 'state') {
      const {seed} = await import('../server/database.mjs');
      const {projectState} = await import('../server/policy.mjs');
      const data = projectState(seed(), null);
      data.readOnly = true;
      return res.end(JSON.stringify({data,user:null}));
    }
    res.statusCode = 503;
    return res.end(JSON.stringify({error:'SERVICE_UNAVAILABLE'}));
  }
  const {handle} = await import('../server/handler.mjs');
  return handle(req,res);
}
