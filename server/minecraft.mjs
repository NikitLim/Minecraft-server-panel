import { createConnection } from "node:net";

// Minecraft кодирует длину пакета группами по 7 бит.
function varInt(value) {
  const bytes = [];
  do {
    const byte = value & 127;
    value >>>= 7;
    bytes.push(value ? byte | 128 : byte);
  } while (value);
  return Buffer.from(bytes);
}

/** Читает число из TCP-потока. Неполные данные дойдут в следующем фрагменте. */
function readInt(buffer, offset) {
  let value = 0;
  for (let shift = 0; shift < 35; shift += 7) {
    if (offset >= buffer.length) return null;
    const byte = buffer[offset++];
    value += (byte & 127) * 2 ** shift;
    if (!(byte & 128)) return { value, offset };
  }
  throw new Error("Слишком длинное число");
}

/** Запрашивает статус Java Edition без входа игрока на сервер. */
function statusRequest(host, port) {
  const name = Buffer.from(host);
  const address = Buffer.alloc(2);
  address.writeUInt16BE(port);
  const handshake = Buffer.concat([
    Buffer.of(0),
    varInt(-1),
    varInt(name.length),
    name,
    address,
    Buffer.of(1),
  ]);
  return Buffer.concat([varInt(handshake.length), handshake, Buffer.of(1, 0)]);
}

/** Возвращает число игроков отдельно от списка, который может быть неполным. */
export function parseStatus(bytes) {
  const frame = readInt(bytes, 0);
  if (!frame) return null;
  const end = frame.offset + frame.value;
  if (end > 1024 * 1024) throw new Error("Слишком большой пакет");
  if (bytes.length < end) return null;
  const length = readInt(bytes, frame.offset + 1);
  if (
    bytes[frame.offset] !== 0 ||
    !length ||
    length.offset + length.value !== end
  )
    throw new Error("Некорректный пакет");
  const { players, version } = JSON.parse(
    bytes.toString("utf8", length.offset, end),
  );
  if (typeof version?.name !== "string") throw new Error("Нет версии");
  const count = players?.online;
  const limit = players?.max;
  return {
    version: version.name,
    online: Number.isSafeInteger(count) && count >= 0 ? count : null,
    maxPlayers: Number.isSafeInteger(limit) && limit > 0 ? limit : null,
    players: Array.isArray(players?.sample)
      ? players.sample
          .map((player) => player?.name)
          .filter((name) => typeof name === "string")
      : [],
  };
}

/** Замер включает подключение и получение полного ответа со статусом. */
export function queryMinecraft(host, port) {
  const request = statusRequest(host, port);
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const socket = createConnection({ host, port });
    const timeout = setTimeout(
      () => socket.destroy(new Error("Таймаут Minecraft")),
      4000,
    );
    let bytes = Buffer.alloc(0);
    socket.once("connect", () => socket.write(request));
    socket.once("error", reject);
    socket.once("close", () => {
      clearTimeout(timeout);
      reject(new Error("Соединение закрыто"));
    });
    socket.on("data", (chunk) => {
      try {
        bytes = Buffer.concat([bytes, chunk]);
        const status = parseStatus(bytes);
        if (!status) return;
        resolve({
          ...status,
          responseMs: Math.round(performance.now() - start),
        });
        socket.destroy();
      } catch (error) {
        socket.destroy(error);
      }
    });
  });
}
