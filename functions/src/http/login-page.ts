import { FIREBASE_WEB_CONFIG } from '../config.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.4.0';

/** JSON seguro dentro de <script type=application/json>. */
const embed = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/**
 * Tela de consentimento do OAuth: login Google pelo Firebase Auth do app e envio do
 * ID token para /mcp/complete (mesma origem). No emulador conecta o Auth Emulator.
 */
export function loginPage(options: { emulator: boolean }): string {
  const boot = { config: FIREBASE_WEB_CONFIG, emulator: options.emulator };
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nossa Mudança · Autorizar IA</title>
<style>
  body { font-family: system-ui, sans-serif; background: #f6f3ee; color: #2b2622; display: grid; place-items: center; min-height: 100vh; margin: 0; }
  main { background: #fff; border-radius: 16px; padding: 32px; max-width: 420px; box-shadow: 0 8px 30px rgba(0,0,0,.08); }
  h1 { font-size: 1.3rem; margin-top: 0; }
  button { font: inherit; padding: 12px 18px; border-radius: 10px; border: 0; background: #c2410c; color: #fff; cursor: pointer; width: 100%; }
  button:disabled { opacity: .5; cursor: default; }
  .muted { color: #6b625a; font-size: .9rem; word-break: break-all; }
  .error { color: #b91c1c; }
</style>
</head>
<body>
<main>
  <h1>Autorizar acesso às suas mudanças</h1>
  <p id="client">Carregando…</p>
  <p class="muted" id="redirect"></p>
  <p>A IA poderá ler e editar caixas, itens e fotos das mudanças em que você é membro, agindo como você.</p>
  <button id="go" disabled>Entrar com Google e autorizar</button>
  <p id="status" class="muted"></p>
</main>
<script id="boot" type="application/json">${embed(boot)}</script>
<script type="module">
import { initializeApp } from '${SDK}/firebase-app.js';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithPopup } from '${SDK}/firebase-auth.js';
const boot = JSON.parse(document.getElementById('boot').textContent);
const flow = new URLSearchParams(location.search).get('flow') || '';
const $ = (id) => document.getElementById(id);
const fail = (message) => { $('status').textContent = message; $('status').className = 'error'; };
const auth = getAuth(initializeApp(boot.config));
if (boot.emulator) connectAuthEmulator(auth, 'http://' + location.hostname + ':2302', { disableWarnings: true });
try {
  const response = await fetch('flow?flow=' + encodeURIComponent(flow));
  if (!response.ok) throw new Error();
  const info = await response.json();
  $('client').textContent = '"' + info.clientName + '" quer acessar o Nossa Mudança.';
  $('redirect').textContent = 'Retorno: ' + info.redirectUri;
  $('go').disabled = false;
} catch { $('client').textContent = ''; fail('Solicitação inválida ou expirada. Reinicie a conexão na IA.'); }
$('go').addEventListener('click', async () => {
  $('go').disabled = true;
  $('status').className = 'muted';
  $('status').textContent = 'Aguardando login…';
  try {
    const credential = await signInWithPopup(auth, new GoogleAuthProvider());
    const idToken = await credential.user.getIdToken(true);
    const response = await fetch('complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flow, idToken, consent: true }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || 'Acesso negado.');
    $('status').textContent = 'Autorizado! Voltando para a IA…';
    location.assign(body.redirect);
  } catch (error) { fail(error.message || 'Falha no login.'); $('go').disabled = false; }
});
</script>
</body>
</html>`;
}
