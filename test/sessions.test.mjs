import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSessions } from "../server/sessions.mjs";

test("Сессия переживает перезапуск, но не выход, смену ключа или истечение срока", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "minepanel-"));
  const file = join(dir, "sessions.json");
  const key = "test-only";
  let time = 1000;
  const now = () => time;
  const req = { headers: {} };
  const res = {
    setHeader(name, value) {
      req.headers.cookie = value.split(";")[0];
    },
  };
  const sessions = createSessions(key, file, now);
  sessions.update(req, res, true);
  t.after(() => {
    unlinkSync(file);
    rmdirSync(dir);
  });
  assert(
    !readFileSync(file, "utf8").includes(req.headers.cookie.split("=")[1]),
  );
  assert(createSessions(key, file, now).valid(req));
  assert(!createSessions("different", file, now).valid(req));
  const old = { headers: { ...req.headers } };
  sessions.update(req, res, false);
  assert(!createSessions(key, file, now).valid(old));
  sessions.update(req, res, true);
  time += 7 * 24 * 3600 * 1000;
  assert(!sessions.valid(req));
});
