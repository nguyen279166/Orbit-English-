import { connectDatabase } from './infra/database.js';
import { createApp } from './app.js';

const port = Number(process.env.API_PORT ?? '4317');
const origin = process.env.WEB_ORIGIN ?? 'http://127.0.0.1:5173';
const db = connectDatabase();
const server = createApp(db, {origin, port}).listen(port, '127.0.0.1', () => {
  console.log(`Orbit API: http://127.0.0.1:${port}`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => { server.close(() => { void db.$disconnect(); }); });
}
