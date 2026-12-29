import { createHmac } from "node:crypto";

export function deriveWebhookSecret(botToken) {
  return createHmac("sha256", botToken)
    .update("telegram-webhook-secret")
    .digest("hex");
}
