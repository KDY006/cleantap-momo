import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = process.env.FAMILY_TEST_URL;
if (!url) throw new Error('Set FAMILY_TEST_URL to an isolated web deployment for test data.');

class Client {
  cookie = '';

  async send(path, method = 'GET', body, extraHeaders = {}) {
    const response = await fetch(new URL('/api/v1/' + path, url), {
      method,
      headers: {
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const cookie = response.headers.get('set-cookie');
    if (cookie) this.cookie = cookie.split(';')[0];
    return { status: response.status, body: await response.json(), cookie };
  }
}

function expect(response, status) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  return response.body;
}

function invited(body) {
  return new URL(body.path, url).hash.slice('#invite='.length);
}

const elder = new Client();
const otherElder = new Client();
const companion = new Client();
const otherCompanion = new Client();
const guest = new Client();
const recycled = new Client();
const requestId = randomUUID();
const harmlessTestLink = 'https://cap-nhat-vneid.example/VNeID_v2.apk?marker=only-local';
const advisoryQuery = 'app gửi tiền nhận lãi mỗi ngày uy tín';
expect(await guest.send('settings'), 401);
expect(await guest.send('analyze-url', 'POST', { url: harmlessTestLink, request_id: requestId }), 401);

const started = await elder.send('family-session', 'POST');
const elderProfile = expect(started, 201);
assert.match(started.cookie, /httponly/i);
assert.match(started.cookie, /samesite=lax/i);
assert.equal(elderProfile.connected, false);
assert.equal(elderProfile.protection_level, 'STRICT');
assert.ok(Date.parse(elderProfile.expires_at) - Date.now() > 23 * 60 * 60 * 1000);
assert.equal(expect(await elder.send('settings'), 200).role, 'ELDER');
expect(await elder.send('companion/alerts'), 403);
expect(await elder.send('settings', 'PATCH', { protection_level: 'BASIC' }), 403);
expect(await otherElder.send('family-session', 'POST'), 201);

const alone = expect(await elder.send('analyze-url', 'POST', { url: harmlessTestLink, request_id: requestId }), 200);
assert.equal(alone.risk_level, 'HIGH');
assert.equal(alone.alert_delivery, 'UNPAIRED');
assert.equal(alone.alert_created, false);

const stale = invited(expect(await elder.send('family-session/invite', 'POST'), 200));
const currentInvite = expect(await elder.send('family-session/invite', 'POST'), 200);
assert.ok(Date.parse(currentInvite.expires_at) - Date.now() <= 10 * 60 * 1000);
const invite = invited(currentInvite);
expect(await guest.send('family-session/join', 'POST', { invite: stale }), 410);
expect(await elder.send('family-session/join', 'POST', { invite }), 409);
expect(await companion.send('family-session/join', 'POST', { invite }), 200);
expect(await guest.send('family-session/join', 'POST', { invite }), 410);
assert.equal(expect(await elder.send('settings'), 200).connected, true);
assert.equal(expect(await companion.send('settings'), 200).role, 'COMPANION');

const secondInvite = invited(expect(await otherElder.send('family-session/invite', 'POST'), 200));
expect(await otherCompanion.send('family-session/join', 'POST', { invite: secondInvite }), 200);

const high = expect(await elder.send('analyze-url', 'POST', { url: harmlessTestLink, request_id: requestId }), 200);
assert.equal(high.alert_delivery, 'SENT');
assert.ok(high.alert_id);
const highAgain = expect(await elder.send('analyze-url', 'POST', { url: harmlessTestLink, request_id: requestId }), 200);
assert.equal(highAgain.alert_id, high.alert_id);
assert.equal(expect(await companion.send('companion/alerts'), 200).alerts[0].target_value, 'https://cap-nhat-vneid.example');
expect(await companion.send('companion/resolve', 'POST', { alert_id: high.alert_id, status: 'MARKED_SAFE' }), 409);
expect(await otherCompanion.send('companion/resolve', 'POST', { alert_id: high.alert_id, status: 'CONFIRMED_SCAM' }), 409);
expect(await otherElder.send('alerts/' + high.alert_id), 404);
assert.deepEqual(expect(await otherCompanion.send('companion/alerts'), 200).alerts, []);
expect(await companion.send('companion/resolve', 'POST', { alert_id: high.alert_id, status: 'CONFIRMED_SCAM' }), 200);
assert.equal(expect(await elder.send('alerts/' + high.alert_id), 200).status, 'CONFIRMED_SCAM');

const medium = expect(await elder.send('analyze-search', 'POST', { query: advisoryQuery, request_id: randomUUID() }), 200);
assert.equal(medium.analysis.risk_level, 'MEDIUM');
assert.equal(medium.search_performed, false);
assert.equal(medium.alert_created, false);
assert.ok(medium.alert_receipt);
const payload = { receipt: medium.alert_receipt, target_value: advisoryQuery };
expect(await elder.send('companion/request-help', 'POST', { ...payload, target_value: 'Nội dung mẫu khác' }), 409);
const [firstHelp, sameHelp] = await Promise.all([
  elder.send('companion/request-help', 'POST', payload), elder.send('companion/request-help', 'POST', payload),
]);
const helpId = expect(firstHelp, 200).alert.id;
assert.equal(expect(sameHelp, 200).alert.id, helpId);
expect(await elder.send('analyze-search', 'POST', { query: advisoryQuery, approved_alert_id: helpId }), 403);
expect(await companion.send('companion/resolve', 'POST', { alert_id: helpId, status: 'MARKED_SAFE' }), 200);
assert.equal(expect(await elder.send('analyze-search', 'POST', { query: advisoryQuery, approved_alert_id: helpId }), 200).search_performed, true);

// Test hardened cross-site TTS guard, Brand/Punycode blocks, Image QR Layer 1, Vishing & Elder recent alerts
expect(await guest.send('tts', 'POST', { text: 'Xin chào' }, { 'sec-fetch-site': 'cross-site' }), 403);
const brandPhish = expect(await elder.send('analyze-url', 'POST', { url: 'https://vpb-xacthuc.top/login', request_id: randomUUID() }), 200);
assert.equal(brandPhish.source, 'BRAND_IMPERSONATION');
assert.equal(brandPhish.risk_level, 'HIGH');
const punycodePhish = expect(await elder.send('analyze-url', 'POST', { url: 'https://xn--vi-9qa.xyz/otp', request_id: randomUUID() }), 200);
assert.equal(punycodePhish.source, 'BRAND_IMPERSONATION');
assert.equal(punycodePhish.risk_level, 'HIGH');

const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
expect(await elder.send('analyze-image', 'POST', { image_base64: tinyPng, mime_type: 'image/gif', request_id: randomUUID() }), 400);
const qrApkImage = expect(await elder.send('analyze-image', 'POST', {
  image_base64: tinyPng,
  mime_type: 'image/png',
  qr_text: harmlessTestLink,
  request_id: randomUUID(),
}), 200);
assert.equal(qrApkImage.analysis.risk_level, 'HIGH');
assert.equal(qrApkImage.source, 'RULE_LAYER_1');
assert.equal(qrApkImage.alert_created, true);

const vishingReqId = randomUUID();
const vishingFirst = expect(await elder.send('alerts/vishing', 'POST', { scenario: 'AUTHORITY_THREAT', request_id: vishingReqId }), 200);
const vishingRetry = expect(await elder.send('alerts/vishing', 'POST', { scenario: 'AUTHORITY_THREAT', request_id: vishingReqId }), 200);
assert.equal(vishingFirst.alert_created, true);
assert.equal(vishingRetry.alert_id, vishingFirst.alert_id);
expect(await companion.send('alerts/vishing', 'POST', { scenario: 'AUTHORITY_THREAT', request_id: randomUUID() }), 403);

const elderAlerts = expect(await elder.send('alerts'), 200).alerts;
assert.ok(elderAlerts.some((item) => item.id === helpId && item.status === 'MARKED_SAFE'));
assert.ok(elderAlerts.some((item) => item.id === vishingFirst.alert_id && item.category === 'VISHING_CALL_SCAM'));
expect(await companion.send('alerts'), 403);

expect(await companion.send('settings', 'PATCH', { protection_level: 'BASIC' }), 200);
assert.equal(expect(await elder.send('settings'), 200).protection_level, 'BASIC');
expect(await elder.send('family-session/invite', 'DELETE'), 200);
expect(await companion.send('companion/alerts'), 401);
expect(await elder.send('alerts/' + helpId), 404);
assert.deepEqual(expect(await elder.send('alerts'), 200).alerts, []);
assert.equal(expect(await elder.send('settings'), 200).protection_level, 'STRICT');

const freshInvite = invited(expect(await elder.send('family-session/invite', 'POST'), 200));
expect(await recycled.send('family-session/join', 'POST', { invite: freshInvite }), 200);
assert.deepEqual(expect(await recycled.send('companion/alerts'), 200).alerts, []);
console.log('PASS: session, invite rotation, one-time pairing, consent role, family isolation, HIGH lock, idempotent alerts, approval, protection modes, image QR, vishing, elder recent alerts, and disconnect.');
