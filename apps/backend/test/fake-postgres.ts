import { createServer, type AddressInfo, type Socket } from 'node:net';

const message = (type: string, body = '') => {
  const head = Buffer.alloc(5);
  head.write(type);
  head.writeInt32BE(4 + Buffer.byteLength(body), 1);
  return Buffer.concat([head, Buffer.from(body)]);
};
const ready = message('Z', 'I');
const completed = message('C', 'SELECT 0\0');
const canceled = message('E', 'SERROR\0C57014\0Mcanceled\0\0');

// Just enough of the PostgreSQL protocol to accept connections and answer every
// simple query without rows. `hold` leaves queries unanswered; `cancel` answers
// as PostgreSQL does after its statement timeout.
export async function fakePostgres() {
  const sockets = new Set<Socket>();
  const waiting: (() => void)[] = [];
  const state = { hold: false, cancel: false };
  let accepted = 0;
  const server = createServer((socket) => {
    accepted++;
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.once('data', () => {
      socket.write(Buffer.concat([message('R', '\0\0\0\0'), ready]));
      socket.on('data', (data) => {
        if (data[0] !== 'Q'.charCodeAt(0)) return;
        if (state.hold) waiting.shift()?.();
        else
          socket.write(
            Buffer.concat([state.cancel ? canceled : completed, ready]),
          );
      });
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  const { port } = server.address() as AddressInfo;
  return {
    url: `postgres://someone:secret@127.0.0.1:${port}/anything`,
    state,
    accepted: () => accepted,
    heldQuery: () => new Promise<void>((resolve) => waiting.push(resolve)),
    drop: () => sockets.forEach((socket) => socket.destroy()),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
