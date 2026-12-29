// Vercel function: the Gemini key stays on the server. Only signed-in users of your app can call it.
const SUPABASE_URL = 'https://qyefvuaigaviicbqapxt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_LRhO7ZEvafa1S3754a0mPQ_vhP3V7jT';
const PROMPT = 'Identify each separate food in this meal photo (it may be Filipino). Reply with a JSON array only: [{"name":"food and estimated serving size","ing":"likely main ingredients, comma separated","q":1,"kcal":0,"p":0,"c":0,"f":0}]. Values are per serving, in kcal and grams. Return [] if there is no food.';

module.exports = async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  try {
    if (req.method !== 'POST') return fail(405, 'Use POST.');
    const user = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_KEY, authorization: req.headers.authorization || '' }
    });
    if (!user.ok) return fail(401, 'Please sign in again.');
    const key = process.env.GEMINI_API_KEY;
    if (!key) return fail(500, 'GEMINI_API_KEY is not set in Vercel.');
    const image = req.body && req.body.image;
    if (typeof image !== 'string' || !image || image.length > 3e6) return fail(400, 'Photo is missing or too large.');
    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: image } }, { text: PROMPT }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (r.status === 429) return fail(429, 'The free limit is used up for now. Try later or enter the food manually.');
    const j = await r.json();
    if (!r.ok) return fail(502, 'Food recognition failed: ' + (j.error?.message || r.status));
    const text = j.candidates[0].content.parts.map(p => p.text || '').join('');
    res.status(200).json({ items: JSON.parse(text) });
  } catch (e) {
    fail(502, 'Could not analyze that photo. Try again or enter the food manually.');
  }
};
