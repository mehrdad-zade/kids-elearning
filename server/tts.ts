import { execFile } from "node:child_process";
import { promisify } from "node:util";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TTS_DIR } from "./db.ts";

const run = promisify(execFile);
const inflight = new Map<string, Promise<string>>();

/** Synthesize `text` with macOS `say` and return a cached .m4a path. */
export function synthesize(text: string, voice: string, rate: number): Promise<string> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 2000);
  const r = Math.max(60, Math.min(400, Math.round(rate) || 160));
  const key = crypto.createHash("sha1").update(`${voice}|${r}|${clean}`).digest("hex");
  const file = path.join(TTS_DIR, `${key}.m4a`);
  if (fs.existsSync(file)) return Promise.resolve(file);
  const existing = inflight.get(key);
  if (existing) return existing;

  const p = (async () => {
    const tmp = path.join(TTS_DIR, `${key}.${process.pid}.${Date.now()}.tmp.m4a`);
    const args = ["-r", String(r), "-o", tmp, "--file-format=m4af", "--data-format=aac"];
    if (voice) args.unshift("-v", voice);
    // "--" so text beginning with "-" is not parsed as a flag
    args.push("--", clean || " ");
    await run("say", args, { timeout: 30000 });
    fs.renameSync(tmp, file);
    return file;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export interface Voice {
  name: string;
  locale: string;
}

const NOVELTY = new Set(["Bad News", "Bahh", "Bells", "Boing", "Bubbles", "Cellos", "Good News", "Jester", "Organ", "Superstar", "Trinoids", "Whisper", "Wobble", "Zarvox", "Albert", "Fred", "Junior", "Ralph", "Kathy"]);

let voiceCache: Voice[] | null = null;
export async function listVoices(): Promise<Voice[]> {
  if (voiceCache) return voiceCache;
  const { stdout } = await run("say", ["-v", "?"]);
  voiceCache = stdout
    .split("\n")
    .map((line) => line.match(/^(.+?)\s+([a-z]{2}_[A-Z]{2}|[a-z]{2}-[A-Z]{2})\s+#/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ name: m[1].trim(), locale: m[2] }))
    .filter((v) => v.locale.startsWith("en") && !NOVELTY.has(v.name))
    .filter((v, i, all) => all.findIndex((x) => x.name === v.name) === i);
  return voiceCache;
}
