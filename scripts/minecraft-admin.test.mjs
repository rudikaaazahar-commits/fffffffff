import assert from "node:assert/strict";
import test from "node:test";
import {
  isMinecraftAdmin,
  isMinecraftCommand,
  parseMinecraftCommand,
  runMinecraftAction
} from "../api/minecraft-admin.mjs";

test("parses only the supported server commands", () => {
  assert.equal(parseMinecraftCommand("/server"), "help");
  assert.equal(parseMinecraftCommand("/server create"), "create");
  assert.equal(parseMinecraftCommand("/server@my_bot status"), "status");
  assert.equal(parseMinecraftCommand("/server stop"), "stop");
  assert.equal(parseMinecraftCommand("/server run arbitrary"), null);
  assert.equal(isMinecraftCommand("/server unknown"), true);
  assert.equal(isMinecraftCommand("song title"), false);
});

test("restricts server commands to the configured Telegram admin", () => {
  assert.equal(isMinecraftAdmin(123456, "123456"), true);
  assert.equal(isMinecraftAdmin(123456, "654321"), false);
  assert.equal(isMinecraftAdmin(123456, ""), false);
});

test("rejects unknown actions before attempting SSH", async () => {
  await assert.rejects(runMinecraftAction("shell"), /Unsupported Minecraft action/);
});
