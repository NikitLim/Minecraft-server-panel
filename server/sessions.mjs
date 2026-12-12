import { createHmac, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const lifetime = 7 * 24 * 60 * 60;
const attributes = "HttpOnly; SameSite=Strict; Path=/api/console";

/** После перезапуска восстанавливаем только хеши действующих сессий. */
export function createSessions(
  key,
  file = new URL("../.env.sessions.json", import.meta.url),
  now = Date.now,
) {
  let entries = [];
  try {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    entries = saved.filter((item) => item.expires > now());
  } catch (error) {
    if (error.code !== "ENOENT")
      console.warn("Не удалось восстановить сессии консоли.");
  }

  /** Смена ключа автоматически делает старые токены недействительными. */
  function digest(token) {
    return createHmac("sha256", key).update(token).digest("hex");
  }

  function current(req) {
    const token = req.headers.cookie?.match(
      /(?:^|;\s*)minepanel_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    return token ? digest(token) : null;
  }

  function valid(req) {
    const id = current(req);
    return entries.some((item) => item.id === id && item.expires > now());
  }

  /** При входе заменяем сессию браузера, при выходе удаляем её на сервере. */
  function update(req, res, login) {
    const old = current(req);
    const next = entries.filter(
      (item) => item.id !== old && item.expires > now(),
    );
    const token = login ? randomBytes(32).toString("hex") : "";
    if (login)
      next.push({ id: digest(token), expires: now() + lifetime * 1000 });
    const saved = next.slice(-32);
    writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
    entries = saved;
    res.setHeader(
      "Set-Cookie",
      `minepanel_session=${token}; Max-Age=${login ? lifetime : 0}; ${attributes}`,
    );
  }
  return { valid, update };
}
