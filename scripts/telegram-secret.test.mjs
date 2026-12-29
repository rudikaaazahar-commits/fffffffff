import assert from "node:assert/strict";
import test from "node:test";
import { deriveWebhookSecret } from "../api/telegram-secret.mjs";

test("derives a stable Telegram-compatible webhook secret from the bot token", () => {
  const secret = deriveWebhookSecret("test-bot-token");

  assert.equal(secret, deriveWebhookSecret("test-bot-token"));
  assert.notEqual(secret, "test-bot-token");
  assert.match(secret, /^[A-Fa-f0-9]{64}$/);
});
