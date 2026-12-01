// Teste ponta a ponta contra os emuladores do Docker (Auth :2302, Firestore :2303,
// Storage :2304, Functions :2305): login Google sintético, OAuth (registro, PKCE,
// consentimento, token) e chamadas MCP agindo como o usuário.
// Uso: pnpm --filter ./functions test:e2e
import { createHash, randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:2303';
const BASE = process.env.MCP_BASE_URL ?? 'http://127.0.0.1:2305/nossamudanca/southamerica-east1/mcp';
const AUTH = 'http://127.0.0.1:2302/identitytoolkit.googleapis.com/v1';
const REDIRECT = 'http://127.0.0.1:3334/callback';
const assert = (ok, message) => { if (!ok) throw new Error('FALHOU: ' + message); };

async function googleUser(email) {
  const claims = JSON.stringify({ sub: 'sub-' + email, email, email_verified: true, name: 'Teste' });
  const res = await fetch(`${AUTH}/accounts:signInWithIdp?key=fake`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestUri: 'http://localhost', returnSecureToken: true, postBody: `providerId=google.com&id_token=${encodeURIComponent(claims)}` }),
  });
  const body = await res.json();
  assert(res.ok, 'login no Auth Emulator: ' + JSON.stringify(body));
  return { uid: body.localId, idToken: body.idToken };
}

async function connect(idToken) {
  const client = await (await fetch(BASE + '/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: 'e2e', token_endpoint_auth_method: 'none' }),
  })).json();
  assert(client.client_id, 'registro dinâmico');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const authorize = new URL(BASE + '/authorize');
  Object.entries({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, code_challenge: challenge,
    code_challenge_method: 'S256', state: 's1', scope: 'mcp', resource: BASE + '/mcp' }).forEach(([k, v]) => authorize.searchParams.set(k, v));
  const login = await fetch(authorize, { redirect: 'manual' });
  const flow = new URL(login.headers.get('location')).searchParams.get('flow');
  assert(flow, 'authorize redireciona para o login');
  const complete = await fetch(BASE + '/mcp/complete', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: new URL(BASE).origin },
    body: JSON.stringify({ flow, idToken, consent: true }),
  });
  const done = await complete.json();
  assert(complete.ok, 'consentimento: ' + JSON.stringify(done));
  const code = new URL(done.redirect).searchParams.get('code');
  const token = await (await fetch(BASE + '/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT,
      client_id: client.client_id, resource: BASE + '/mcp' }),
  })).json();
  assert(token.access_token, 'troca do código: ' + JSON.stringify(token));
  let id = 0;
  return async (method, params = {}) => {
    const res = await fetch(BASE + '/mcp', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    });
    const body = await res.json();
    assert(!body.error, method + ': ' + JSON.stringify(body.error));
    return body.result;
  };
}

const call = (rpc) => async (name, args = {}) => {
  const result = await rpc('tools/call', { name, arguments: args });
  return { ...result, json: result.isError ? null : JSON.parse(result.content.at(-1).text) };
};

const db = getFirestore(initializeApp({ projectId: 'nossamudanca' }));
const alice = await googleUser('alice.e2e@example.com');
const bob = await googleUser('bob.e2e@example.com');
const moveRef = db.collection('moves').doc();
await moveRef.set({ name: 'E2E', members: [alice.uid], createdBy: alice.uid, memberProfiles: {} });
try {
  const asAlice = call(await connect(alice.idToken));
  const asBob = call(await connect(bob.idToken));
  const rpc = await connect(alice.idToken);
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '0' } });
  const listed = await rpc('tools/list');
  assert(listed.tools.length > 0, 'tools/list não está vazio');
  for (const tool of listed.tools) {
    const module = tool._meta?.['nossamudanca.web.app/module'];
    assert(['move', 'boxes', 'home', 'truck'].includes(module), 'módulo publicado de ' + tool.name);
    assert(tool.name.startsWith(module + '_'), 'prefixo do módulo no nome ' + tool.name);
  }
  console.log(`tools/list: ${listed.tools.length} ferramentas com prefixo e módulo`);

  const moves = (await asAlice('move_list')).json.moves.map((m) => m.id);
  assert(moves.includes(moveRef.id), 'Alice vê sua mudança');
  assert(!(await asBob('move_list')).json.moves.some((m) => m.id === moveRef.id), 'Bob não vê a mudança');
  const denied = await asBob('boxes_list_boxes', { moveId: moveRef.id });
  assert(denied.isError, 'Bob não lista caixas');

  const box = (await asAlice('boxes_create_box', { moveId: moveRef.id, category: 'Cozinha' })).json;
  const box2 = (await asAlice('boxes_create_box', { moveId: moveRef.id })).json;
  assert(box.code === 'CX-001' && box2.code === 'CX-002', 'sequência CX-001, CX-002');
  const item = (await asAlice('boxes_add_item', { moveId: moveRef.id, boxCode: box.code, name: '2 Pratos', quantity: 2 })).json;
  await asAlice('boxes_update_item', { moveId: moveRef.id, boxCode: box.code, itemId: item.id, description: 'Porcelana' });
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const photo = (await asAlice('boxes_upload_photo', { moveId: moveRef.id, boxCode: box.code, itemId: item.id, base64: png, contentType: 'image/png' })).json;
  const prompts = await rpc('prompts/list');
  assert(prompts.prompts.some((p) => p.name === 'processar_midias_pendentes'), 'prompt listado');
  const prompt = await rpc('prompts/get', { name: 'processar_midias_pendentes', arguments: { moveId: moveRef.id } });
  const promptText = prompt.messages[0].content.text;
  assert(promptText.includes(moveRef.id) && promptText.includes('boxes_list_pending_media'), 'prompt com moveId e ferramenta canônica');
  const pendingMedia = (await asAlice('boxes_list_pending_media', { moveId: moveRef.id })).json.pending;
  assert(pendingMedia.length === 1 && pendingMedia[0].missing.includes('photo_text'), 'boxes_list_pending_media');
  const summary = (await asAlice('move_get', { moveId: moveRef.id })).json;
  assert(!('boxes' in summary) && summary.totals.photos === 1 && summary.totals.pending.photo_text === 1, 'move_get');
  const search = (await asAlice('boxes_search', { moveId: moveRef.id, query: 'Porcelana' })).json;
  assert(search.mode === 'text' && search.fallbackReason === 'no_index' && search.hits[0].boxCode === box.code, 'boxes_search fallback');
  const waiting = (await asAlice('boxes_list_pending_review', { moveId: moveRef.id })).json;
  assert(waiting.boxes.length === 0 && waiting.instructions.some((line) => line.includes('boxes_mark_box_ai_validated')), 'review waits for item media');
  const pending = (await asAlice('boxes_list_photos', { moveId: moveRef.id, onlyWithoutDescription: true })).json.photos;
  assert(pending.length === 1 && pending[0].id === photo.id, 'foto pendente de descrição');
  const image = await fetch(pending[0].url);
  assert(image.ok && image.headers.get('content-type') === 'image/png', 'URL temporária serve a imagem');
  const viewed = await asAlice('boxes_get_photo_image', { path: photo.path });
  assert(viewed.content[0].type === 'image', 'boxes_get_photo_image devolve imagem');
  await asAlice('boxes_set_photo_description', { path: photo.path, description: 'Pilha de pratos brancos' });
  await asAlice('boxes_set_photo_extracted_text', { path: photo.path, text: '' });
  const toReview = (await asAlice('boxes_list_pending_review', { moveId: moveRef.id })).json.boxes;
  assert(toReview.length === 1 && toReview[0].code === box.code, 'boxes_list_pending_review');
  const legacy = (await asAlice('boxes_list_boxes_needing_review', { moveId: moveRef.id })).json;
  assert(legacy.boxes[0]?.code === box.code, 'legacy review alias');
  const validated = await asAlice('boxes_mark_box_ai_validated', { moveId: moveRef.id, boxCode: box.code, expectedContentChangedAt: toReview[0].expectedContentChangedAt });
  assert(validated.json?.aiReview.status === 'validated', 'boxes_mark_box_ai_validated');
  const details = (await asAlice('boxes_get_box', { moveId: moveRef.id, boxCode: box.code })).json;
  assert(details.items[0].photos[0].describedBy === 'ai', 'descrição marcada como ai');
  assert((await asBob('boxes_set_photo_description', { path: photo.path, description: 'x' })).isError, 'Bob não descreve');
  await asAlice('boxes_remove_item', { moveId: moveRef.id, boxCode: box.code, itemId: item.id });
  assert((await fetch(pending[0].url)).status === 404, 'link some após remover a foto');
  const created = (await asAlice('move_create', { name: 'E2E criada', notes: 'teste', origin: { address: 'Rua A' } })).json;
  try {
    assert(created.members[0] === alice.uid, 'move_create inclui o criador');
    const updated = (await asAlice('move_update', { moveId: created.id, destination: { address: 'Rua B' } })).json;
    assert(updated.destination.address === 'Rua B' && updated.origin.address === 'Rua A', 'move_update parcial');
    assert((await asBob('move_update', { moveId: created.id, name: 'x' })).isError, 'Bob não edita');
  } finally {
    await db.recursiveDelete(db.doc('moves/' + created.id));
  }
  await asAlice('boxes_remove_box', { moveId: moveRef.id, boxCode: box2.code });
  const codes = (await asAlice('boxes_list_boxes', { moveId: moveRef.id })).json.boxes.map((b) => b.code);
  assert(codes.includes(box.code) && !codes.includes(box2.code), 'boxes_remove_box some da lista');
  const room = (await asAlice('home_add_room', { moveId: moveRef.id, name: 'Quarto', kind: 'bedroom', x: 0, y: 0, width: 3, depth: 3 })).json;
  const bed = (await asAlice('home_add_furniture', { moveId: moveRef.id, name: 'Cama', kind: 'bed', w: 1.4, d: 1.9, h: 0.5, roomId: room.id })).json;
  await asAlice('home_update_furniture', { moveId: moveRef.id, furnitureId: bed.id, transport: 'none' });
  const plan = (await asAlice('home_get_plan', { moveId: moveRef.id })).json;
  assert(plan.furniture[0].transport === 'none', 'transport alterado');
  const truck = (await asAlice('truck_update_config', { moveId: moveRef.id, preset: 'large', defaultBoxCm: { width: 50, height: 40, depth: 40 } })).json;
  assert(truck.config.preset === 'large', 'preset do caminhão');
  console.log('E2E OK: move', moveRef.id);
} finally {
  await db.recursiveDelete(moveRef);
}
process.exit(0);
