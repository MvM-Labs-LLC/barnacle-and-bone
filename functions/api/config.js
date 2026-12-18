// GET /api/config — public client config (the Google OAuth client ID is not a secret)
export async function onRequestGet(context) {
  return new Response(JSON.stringify({ googleClientId: context.env.GOOGLE_CLIENT_ID || '' }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
