// POST /game/feedback: what a player writes on the game's own feedback page, sent by the game when they press Send.
//
// The body is plain text, line by line: the first line is JSON (the fields in FIELDS and nothing else), and each line after
// it is a piece of the run's replay, gzip in base64, only when the player switched the replay on. There is no key in the
// game, so anyone can post here; what stands against that is that the route only ever writes. It takes known fields of a known
// shape, a size, a number a sender and a number a day, and answers with nothing but whether it took the note. Nothing here
// reads a note back: that is tools/feedback.mjs, with the studio's own Cloudflare login.
//
// The sender's address is never stored. It is counted under a hash with a random salt made for that day, and the salt and the
// counts go when the day does (sweep), so nothing left can be turned back into an address.

export const LIMITS = {
  words: 1000,                // characters of the player's words
  version: 40,
  code: 1000,                 // the report code (the same limit as the Contact page's field)
  head: 16 * 1024,            // bytes of the first line
  piece: 1_900_000,           // characters of one piece: D1 holds at most 2,000,000 bytes a row
  pieces: 2,                  // so a replay is at most about 2.8 MB zipped, and one note stays near a free Worker's 10 ms of CPU
  senderDay: 10,              // notes one sender may send a day
  everyoneDay: 200,           // notes everyone together may send a day
  replaysHeld: 250_000_000,   // characters of replays held at once: a free D1 database is 500 MB
  replayDays: 90,             // how long a replay is kept
};
const BODY_MOST = LIMITS.head + LIMITS.pieces * (LIMITS.piece + 1);
const FIELDS = ["ref", "kind", "words", "version", "code"];
const KINDS = ["bug", "idea", "thanks"];
const REF_RE = /^[A-HJ-NP-Z2-9]{10}$/;
const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._+ -]*$/;
const CODE_RE = /^trinity-report\/1( [a-z]+=[A-Za-z0-9._+\-,*]+)*$/;

const answer = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const refuse = (status, error) => answer(status, { ok: false, error });

export async function handleGameFeedback(request, env, mail) {
  if (request.method !== "POST") return refuse(405, "method");
  // A browser always says which page a post comes from; the game never does. So no web page can post here for its visitor.
  if (request.headers.get("Origin")) return refuse(403, "origin");
  const said = Number(request.headers.get("Content-Length"));
  if (!(said > 0)) return refuse(411, "length");
  if (said > BODY_MOST) return refuse(413, "size");

  // Counted before the body is read, so a refused note costs a sender's turn too and a flood is cheap to turn away.
  const day = new Date().toISOString().slice(0, 10);
  if (!(await takeTurn(env, day, request.headers.get("CF-Connecting-IP") || ""))) return refuse(429, "rate");

  const body = await readUpTo(request, BODY_MOST);
  if (body === null) return refuse(413, "size");
  const [head, ...pieces] = body.split("\n");
  if (head.length > LIMITS.head) return refuse(413, "size");
  const note = readNote(head);
  if (typeof note === "string") return refuse(400, note);
  if (pieces.length > LIMITS.pieces || pieces.some((piece) => piece.length > LIMITS.piece)) return refuse(413, "size");
  // H4sI is the first three bytes of every gzip file. The rest is kept as opaque text: reading megabytes through would take a free
  // Worker's whole CPU time, and tools/feedback.mjs, the one reader, unzips it or refuses it.
  if (pieces.length && (!pieces[0].startsWith("H4sI") || pieces.some((piece) => !piece))) return refuse(400, "replay");

  // Full of replays: the words are still taken, and the game is told the replay was not.
  const size = pieces.reduce((sum, piece) => sum + piece.length, 0);
  let kept = pieces.length > 0;
  if (kept) {
    const held = await env.DB.prepare("SELECT COALESCE(SUM(size), 0) AS n FROM replay_pieces").first();
    kept = held.n + size <= LIMITS.replaysHeld;
  }

  // One batch is one transaction: a note is in whole or not at all. The same note sent again (the game heard no answer the first
  // time) is the same ref, and changes nothing.
  const writes = [
    env.DB.prepare(
      `INSERT INTO messages (email, message, kind, report_code, source, version, ref) VALUES ('', ?, ?, ?, 'game', ?, ?)
       ON CONFLICT DO NOTHING`
    ).bind(note.words, note.kind, note.code, note.version, note.ref),
  ];
  if (kept)
    pieces.forEach((piece, at) =>
      writes.push(env.DB.prepare("INSERT INTO replay_pieces (ref, piece, size, data) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(note.ref, at, piece.length, piece)));
  const [row] = await env.DB.batch(writes);
  if (row.meta.changes > 0) await mail(note, kept);
  return answer(200, { ok: true, replay: kept ? "kept" : pieces.length ? "full" : "none" });
}

// The note of the first line, or the name of what is wrong with it. A field it does not know is a refusal, not a thing to keep.
function readNote(head) {
  let data;
  try {
    data = JSON.parse(head);
  } catch {
    return "body";
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) return "body";
  if (Object.keys(data).some((key) => !FIELDS.includes(key))) return "field";
  if (FIELDS.some((key) => typeof data[key] !== "string")) return "field";
  if (!REF_RE.test(data.ref)) return "ref";
  if (!KINDS.includes(data.kind)) return "kind";
  if (data.version.length > LIMITS.version || !VERSION_RE.test(data.version)) return "version";
  if (data.code !== "" && (data.code.length > LIMITS.code || !CODE_RE.test(data.code))) return "code";
  // Kept as the player wrote it, less the control characters a terminal or a mail would act on; line breaks stay.
  const words = data.words.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").trim();
  if (!words) return "words";
  if (words.length > LIMITS.words) return "size";
  return { ref: data.ref, kind: data.kind, words, version: data.version, code: data.code };
}

// One more note from this sender today, and from everyone: false once either is past its number.
async function takeTurn(env, day, address) {
  await env.DB.prepare("INSERT INTO game_days (day, salt) VALUES (?, ?) ON CONFLICT DO NOTHING").bind(day, crypto.randomUUID()).run();
  const { salt } = await env.DB.prepare("SELECT salt FROM game_days WHERE day = ?").bind(day).first();
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt} ${network(address)}`)));
  const sender = [...bytes.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const mine = await env.DB.prepare(
    "INSERT INTO game_senders (day, sender, n) VALUES (?, ?, 1) ON CONFLICT (day, sender) DO UPDATE SET n = n + 1 RETURNING n"
  ).bind(day, sender).first();
  if (mine.n > LIMITS.senderDay) return false;
  const all = await env.DB.prepare("UPDATE game_days SET n = n + 1 WHERE day = ? RETURNING n").bind(day).first();
  return all.n <= LIMITS.everyoneDay;
}

// An IPv6 home holds a whole /64, so its first four groups are the sender; an IPv4 address is one.
function network(address) {
  if (!address.includes(":")) return address;
  const [left, right = ""] = address.toLowerCase().split("::");
  const front = left ? left.split(":") : [];
  const back = right ? right.split(":") : [];
  const groups = address.includes("::") ? [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back] : front;
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

// The body as text, or null when it is longer than it may be, whatever its length header said.
async function readUpTo(request, most) {
  if (!request.body) return "";
  const parts = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return new Blob(parts).text();
}

// Once a day (wrangler.toml's cron): replays past their days go, and so do the counts and salts of every day before this one.
export async function sweep(env, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const oldest = new Date(now.getTime() - LIMITS.replayDays * 86_400_000).toISOString().slice(0, 19) + "Z";
  await env.DB.batch([
    env.DB.prepare("DELETE FROM replay_pieces WHERE created_at < ?").bind(oldest),
    env.DB.prepare("DELETE FROM game_senders WHERE day < ?").bind(today),
    env.DB.prepare("DELETE FROM game_days WHERE day < ?").bind(today),
  ]);
}
