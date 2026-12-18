import test from "node:test";
import assert from "node:assert/strict";
import { endpointPermitido } from "../src/services/push.service.js";

test("aceita só serviços de push conhecidos", () => {
  for (const ok of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QGx",
    "https://wns2-par02p.notify.windows.com/w/?token=abc"
  ]) assert.equal(endpointPermitido(ok), true, ok);

  for (const ruim of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/x",
    "https://fcm.googleapis.com.evil.com/x",
    "https://evil.com/fcm.googleapis.com",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    "nada"
  ]) assert.equal(endpointPermitido(ruim), false, ruim);
});

test("PUSH_HOSTS_EXTRA libera um host a mais (testes locais)", () => {
  process.env.PUSH_HOSTS_EXTRA = "localhost:9443";
  assert.equal(endpointPermitido("https://localhost:9443/p/1"), true);
  assert.equal(endpointPermitido("https://localhost:9444/p/1"), false);
  delete process.env.PUSH_HOSTS_EXTRA;
});
