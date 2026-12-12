import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createConsole } from "../server/console.mjs";

test("Журнал требует ключ, а отправка команд недоступна даже с ключом", async (t) => {
  const key = "test-only-key-for-log-access";
  const handler = createConsole({ MC_SSH: "fake", CONSOLE_KEY: key });
  const app = createServer((req, res) => handler(req, res, req.url));
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  t.after(() => app.close());
  const url = "http://127.0.0.1:" + app.address().port + "/api/console/";
  const options = {
    method: "POST",
    headers: {
      authorization: "Bearer " + key,
      origin: new URL(url).origin,
      "content-type": "application/json",
    },
    body: JSON.stringify({ command: "list" }),
  };
  assert.equal((await fetch(url + "logs")).status, 401);
  assert.equal((await fetch(url + "logs", options)).status, 405);
  assert.equal((await fetch(url + "command", options)).status, 404);
  assert.equal(
    (await fetch(url + "command", { headers: options.headers })).status,
    404,
  );
  assert.equal(
    (
      await fetch(url + "session", {
        ...options,
        headers: { ...options.headers, origin: "http://example.test" },
      })
    ).status,
    403,
  );
  assert.deepEqual(await (await fetch(url + "session")).json(), {
    active: false,
  });
});
