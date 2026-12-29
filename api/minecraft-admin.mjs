import { execFile } from "node:child_process";
import { chmod, mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const composeActions = Object.freeze({
  create: "create",
  start: "start",
  stop: "stop",
  status: "status"
});

export function isMinecraftCommand(text) {
  return /^\/server(?:@[A-Za-z0-9_]+)?(?:\s|$)/i.test(text.trim());
}

export function parseMinecraftCommand(text) {
  const match = /^\/server(?:@[A-Za-z0-9_]+)?(?:\s+(create|start|stop|status|help))?\s*$/i.exec(text.trim());
  return match ? (match[1] || "help").toLowerCase() : null;
}

export function isMinecraftAdmin(userId, configuredAdminId) {
  return Boolean(configuredAdminId) && String(userId) === String(configuredAdminId);
}

export async function runMinecraftAction(action, env = process.env) {
  if (!Object.hasOwn(composeActions, action)) {
    throw new Error("Unsupported Minecraft action");
  }

  const host = env.MINECRAFT_SSH_HOST || "";
  const user = env.MINECRAFT_SSH_USER || "";
  const privateKey = env.MINECRAFT_SSH_PRIVATE_KEY || "";
  const knownHosts = env.MINECRAFT_SSH_KNOWN_HOSTS || "";

  if (!/^[A-Za-z0-9.-]{1,253}$/.test(host) || !/^[A-Za-z_][A-Za-z0-9_-]{0,31}$/.test(user)) {
    throw new Error("Minecraft VPS host or SSH user is not configured correctly");
  }
  if (!privateKey.includes("PRIVATE KEY") || privateKey.length > 16384) {
    throw new Error("Minecraft SSH private key is missing or invalid");
  }
  if (!knownHosts.trim() || knownHosts.length > 8192) {
    throw new Error("Pinned Minecraft VPS SSH host key is not configured");
  }

  const directory = await mkdtemp(join(tmpdir(), "minecraft-admin-"));
  const keyPath = join(directory, "id_ed25519");
  const knownHostsPath = join(directory, "known_hosts");
  try {
    await writeFile(keyPath, privateKey.endsWith("\n") ? privateKey : `${privateKey}\n`, { mode: 0o600 });
    await chmod(keyPath, 0o600);
    await writeFile(knownHostsPath, knownHosts.endsWith("\n") ? knownHosts : `${knownHosts}\n`, { mode: 0o600 });

    const args = [
      "-T",
      "-i", keyPath,
      "-o", "IdentitiesOnly=yes",
      "-o", "BatchMode=yes",
      "-o", "PasswordAuthentication=no",
      "-o", "StrictHostKeyChecking=yes",
      "-o", `UserKnownHostsFile=${knownHostsPath}`,
      "-o", "GlobalKnownHostsFile=/dev/null",
      "-o", "ConnectTimeout=10",
      `${user}@${host}`,
      composeActions[action]
    ];
    const { stdout } = await execFileAsync("ssh", args, { timeout: 60000, maxBuffer: 16384 });
    return stdout.trim();
  } finally {
    for (const path of [keyPath, knownHostsPath]) {
      try {
        await unlink(path);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    try {
      await rmdir(directory);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}
