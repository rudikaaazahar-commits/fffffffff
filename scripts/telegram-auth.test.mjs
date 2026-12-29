import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { validateTelegramInitData } from "../api/auth.mjs";

const token = "123456:example-token";

function makeInitData(authDate = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    user: JSON.stringify({ id: 42, first_name: "Test" })
  });
  const checkString = [...params.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", secret).update(checkString).digest("hex"));
  return params.toString();
}

test("accepts valid, recent Telegram initData", () => {
  assert.deepEqual(validateTelegramInitData(makeInitData(), token), { id: 42, first_name: "Test" });
});

test("rejects altered, expired, and invalid Telegram initData", () => {
  const altered = new URLSearchParams(makeInitData());
  altered.set("user", JSON.stringify({ id: 99 }));

  assert.equal(validateTelegramInitData(altered.toString(), token), null);
  assert.equal(validateTelegramInitData(makeInitData(Math.floor(Date.now() / 1000) - 86401), token), null);
  assert.equal(validateTelegramInitData(makeInitData(Math.floor(Date.now() / 1000) + 60), token), null);
  assert.equal(validateTelegramInitData("not-valid", token), null);
});
