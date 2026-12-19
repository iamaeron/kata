import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import { better } from 'better-drizzle';
import postgres from 'postgres';
import * as schema from './schema';

// No connection is opened until a query runs. Guest editing needs no database.
export const sqlClient = postgres(process.env.DATABASE_URL || 'postgres://localhost/kata', {
	max: 5, idle_timeout: 10, connect_timeout: 10, prepare: false
});
export const db = drizzle(sqlClient, { schema });
// 0.2.x uses a schema option, unlike the newer Drizzle 1.x release line.
export const repositories = better(db, { schema });
