#!/usr/bin/env node
// The game's route (src/game.js) against the real Worker run locally by wrangler, on a store of its own that it makes and deletes:
//   node tools/test-game-feedback.mjs
// It touches nothing live, sends no mail, and takes about half a minute.

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { request } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { LIMITS } from "../src/game.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(dirname(createRequire(import.meta.url).resolve("wrangler/package.json")), "bin", "wrangler.js");
const store = mkdtempSync(join(tmpdir(), "game-feedback-"));
const port = await new Promise((done) => {
  const probe = createServer().listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => done(port));
  });
});
const base = `http://127.0.0.1:${port}`;
const d1 = (...rest) => {
  const run = spawnSync(process.execPath, [bin, "d1", ...rest, "--local", "--persist-to", store], { cwd: root, encoding: "utf8", env: { ...process.env, CI: "1" } });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  return run.stdout;
};
const rows = (sql) => JSON.parse(d1("execute", "projecttrinity-forms", "--json", "--command", sql))[0].results;
const tool = (...rest) => spawnSync(process.execPath, [join(root, "tools", "feedback.mjs"), ...rest, "--local", "--persist-to", store], { encoding: "utf8" });

const note = (over = {}) => ({ ref: "ABCDEFGH23", kind: "bug", words: "It froze.", version: "0.9.1", code: "trinity-report/1 build=0.9.1 seed=4 party=ACTR_asha*,ACTR_bastion", ...over });
let turn = 0;
// Each post comes from a sender of its own unless it names one.
const post = async (head, { lines = [], headers = {}, from = `10.0.${turn >> 8}.${turn++ & 255}`, path = "/game/feedback", method = "POST" } = {}) => {
  const body = method === "POST" ? [typeof head === "string" ? head : JSON.stringify(head), ...lines].join("\n") : undefined;
  // A plain request, as the game's is: fetch would add a browser's headers.
  return new Promise((done, fail) => {
    const sent = request(base + path, { method, headers: { "Content-Type": "text/plain", "CF-Connecting-IP": from,
      ...(body === undefined ? {} : { "Content-Length": Buffer.byteLength(body) }), ...headers } }, (res) => {
      let text = "";
      res.setEncoding("utf8").on("data", (part) => (text += part)).on("end", () => done({ status: res.statusCode, text }));
    });
    sent.on("error", fail).end(body);
  });
};
const refused = async (status, error, ...how) => assert.deepEqual(await post(...how), { status, text: JSON.stringify({ ok: false, error }) }, error);

let worker;
try {
  d1("execute", "projecttrinity-forms", "--file=./schema.sql");
  d1("migrations", "apply", "projecttrinity-forms");
  worker = spawn(process.execPath, [bin, "dev", "--local", "--port", String(port), "--ip", "127.0.0.1", "--persist-to", store, "--test-scheduled", "--var", "MAILBOX:nobody@example.com"],
    { cwd: root, stdio: "ignore", env: { ...process.env, CI: "1" } });
  for (let tries = 0; ; tries++) {
    try { await fetch(base + "/game/feedback"); break; } catch (error) {
      if (tries > 80) throw error;
      await new Promise((wait) => setTimeout(wait, 250));
    }
  }

  // Taken: a note, with words a page or a terminal would act on kept as words.
  const words = "<script>alert(1)</script> '); DROP TABLE messages;--\nsecond line\u001b[31m\u202e";
  assert.deepEqual(await post(note({ words })), { status: 200, text: '{"ok":true,"replay":"none"}' });
  // The same note again changes nothing and says yes again.
  assert.deepEqual(await post(note({ words: "other words" }), { lines: ["H4sIAAAA"] }), { status: 200, text: '{"ok":true,"replay":"full"}' });
  // A replay in two pieces comes back byte for byte.
  const tape = Buffer.from(Array.from({ length: 200000 }, (_, i) => `["d",0,0,${i},1,${Math.sin(i)}]`).join("\n"));
  const zipped = gzipSync(tape).toString("base64");
  const half = LIMITS.piece;
  const lines = zipped.match(new RegExp(`.{1,${half}}`, "g"));
  assert.ok(lines.length > 1 && lines.length <= LIMITS.pieces, `the test's replay takes ${lines.length} pieces`);
  assert.deepEqual(await post(note({ ref: "REPLAY2345", kind: "idea" }), { lines }), { status: 200, text: '{"ok":true,"replay":"kept"}' });
  const back = join(store, "back.tapelog");
  const got = tool("replay", "REPLAY2345", back);
  assert.equal(got.status, 0, got.stderr);
  assert.ok(readFileSync(back).equals(tape), "the replay came back changed");

  // Refused, each by its name.
  await refused(400, "body", "not json");
  await refused(400, "body", "[]");
  await refused(400, "field", note({ email: "someone@example.com" }));
  await refused(400, "field", note({ words: 3 }));
  await refused(400, "ref", note({ ref: "short" }));
  await refused(400, "kind", note({ kind: "other" }));
  await refused(400, "version", note({ version: "C:\\Users\\someone" }));
  await refused(400, "code", note({ code: "trinity-report/1 build=<b>" }));
  await refused(400, "words", note({ words: " \n\t " }));
  await refused(400, "size", note({ words: "a".repeat(LIMITS.words + 1) }));
  await refused(400, "replay", note({ ref: "BADTAPE234" }), { lines: ["not a gzip"] });
  await refused(400, "replay", note({ ref: "BADTAPE234" }), { lines: ["H4sI" + "\u30de".repeat(1000)] });  // counted for less than it takes
  await refused(413, "size", note({ ref: "BADTAPE234" }), { lines: ["H4sI" + "A".repeat(LIMITS.piece)] });
  await refused(413, "size", note({ ref: "BADTAPE234" }), { lines: Array(LIMITS.pieces + 1).fill("H4sIAAAA") });
  await refused(413, "size", note(), { lines: Array(LIMITS.pieces + 1).fill("A".repeat(LIMITS.piece)) });
  await refused(403, "origin", note(), { headers: { Origin: "https://projecttrinity.dev" } });

  // Nothing is read back: not by GET, not under the route, not through the site's own routes.
  for (const method of ["GET", "PUT", "DELETE", "OPTIONS"]) assert.equal((await post(null, { method })).status, 405, method);
  for (const path of ["/game/feedback/", "/game/feedback/ABCDEFGH23", "/game", "/messages"]) {
    const res = await post(null, { method: "GET", path });
    assert.ok(res.status >= 400 && !res.text.includes("DROP TABLE"), path);
  }

  // One sender's day, an IPv6 home counted as one; then another sender still gets through.
  for (let i = 0; i < LIMITS.senderDay; i++) assert.equal((await post(note({ ref: "SENDER234" + "ABCDEFGHJK"[i] }), { from: `2001:db8:1:2::${i + 1}` })).status, 200);
  await refused(429, "rate", note({ ref: "SENDER2345" }), { from: "2001:db8:1:2:ffff::9" });
  assert.equal((await post(note({ ref: "SENDER2346" }), { from: "2001:db8:1:3::1" })).status, 200);

  // What stands in the store.
  const kept = rows("SELECT email, name, message, source, version, kind FROM messages WHERE ref = 'ABCDEFGH23'");
  assert.deepEqual(kept, [{ email: "", name: "", message: "<script>alert(1)</script> '); DROP TABLE messages;--\nsecond line [31m", source: "game", version: "0.9.1", kind: "bug" }]);
  assert.ok(!JSON.stringify(rows("SELECT * FROM game_senders")).match(/10\.0\.|2001/), "a sender's address is stored");

  // A sender past their number writes nothing more, and what was refused cost everyone nothing.
  assert.deepEqual(rows(`SELECT MAX(n) AS most, (SELECT n FROM game_days) AS everyone FROM game_senders`), [{ most: LIMITS.senderDay, everyone: 3 + LIMITS.senderDay + 1 }]);

  // Everyone's day, full; and a store full of replays, which still takes the words.
  d1("execute", "projecttrinity-forms", "--command", `UPDATE game_days SET n = ${LIMITS.everyoneDay}`);
  await refused(429, "rate", note({ ref: "ALLFULL234" }));
  d1("execute", "projecttrinity-forms", "--command", `UPDATE game_days SET n = 0;
    INSERT INTO replay_pieces (ref, piece, size, data, created_at) VALUES ('FULLSTORE2', 0, ${LIMITS.replaysHeld}, 'stands for many', '2020-01-01T00:00:00Z')`);
  assert.deepEqual(await post(note({ ref: "NXRXXM2345" }), { lines: ["H4sIAAAA"] }), { status: 200, text: '{"ok":true,"replay":"full"}' });
  assert.deepEqual(rows("SELECT (SELECT COUNT(*) FROM messages WHERE ref = 'NXRXXM2345') AS words, (SELECT COUNT(*) FROM replay_pieces WHERE ref = 'NXRXXM2345') AS replay"), [{ words: 1, replay: 0 }]);

  // The day's sweep: the old replays go, the new one stays.
  assert.equal((await fetch(base + "/__scheduled?cron=17+4+*+*+*")).status, 200);
  assert.deepEqual(rows("SELECT ref, COUNT(*) AS n FROM replay_pieces GROUP BY ref"), [{ ref: "REPLAY2345", n: lines.length }]);

  // Deleted when its player asks, by the number they were shown.
  assert.equal(tool("delete", "REPLAY2345").status, 0);
  assert.deepEqual(rows("SELECT (SELECT COUNT(*) FROM replay_pieces) + (SELECT COUNT(*) FROM messages WHERE ref = 'REPLAY2345') AS n"), [{ n: 0 }]);
  console.log("ok: the game's route holds");
} finally {
  // wrangler's own child goes with it.
  if (worker?.pid) process.platform === "win32" ? spawnSync("taskkill", ["/pid", String(worker.pid), "/t", "/f"]) : worker.kill();
  await new Promise((wait) => setTimeout(wait, 1000));
  rmSync(store, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
