import { createClient, type Client, type Transaction } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

export type Db = ReturnType<typeof drizzle>;
/** Banco ou transação: funções que aceitam este tipo podem rodar dentro de `db.transaction`. */
export type DbOrTx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Mutex de acesso ao SQLite neste processo.
 *
 * Por que existe: no libsql local, `client.transaction()` entrega a conexão
 * atual à transação e abre OUTRA conexão para as demais consultas, com
 * busy_timeout = 0. Assim, qualquer escrita de outra requisição feita enquanto
 * uma transação está aberta (entre seus `await`s) falhava na hora com
 * SQLITE_BUSY, e um commit podia falhar com "SQL statements in progress".
 *
 * Solução: cada statement avulso e cada transação INTEIRA passam por esta fila.
 * Como o libsql local executa cada statement de forma síncrona, serializar custa
 * pouco, e elimina a disputa pelo arquivo dentro do processo.
 *
 * Regra para quem escreve código: dentro de `db.transaction(async (tx) => …)`,
 * use SEMPRE `tx`, nunca `getDb()`. Uma consulta fora da transação esperaria o
 * lock que a própria transação segura (o timeout abaixo transforma isso em erro
 * explícito em vez de travar para sempre).
 */
const LOCK_TIMEOUT_MS = 15_000;
let queue: Promise<void> = Promise.resolve();

function acquire(): Promise<() => void> {
  let release!: () => void;
  const released = new Promise<void>(r => (release = r));
  const previous = queue;
  queue = previous.then(() => released);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          "[DB] Tempo esgotado aguardando o lock do banco (possível uso de getDb() dentro de transação)"
        )
      );
    }, LOCK_TIMEOUT_MS);
    previous.then(() => {
      clearTimeout(timer);
      let done = false;
      resolve(() => {
        if (!done) {
          done = true;
          release();
        }
      });
    });
  });
}

async function locked<T>(fn: () => Promise<T>): Promise<T> {
  const release = await acquire();
  try {
    return await fn();
  } finally {
    release();
  }
}

/** Envolve o Client: statements avulsos e transações inteiras passam pelo mutex. */
function withLock(client: Client): Client {
  return new Proxy(client, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;

      if (prop === "transaction") {
        return async (...args: unknown[]): Promise<Transaction> => {
          const release = await acquire();
          let tx: Transaction;
          try {
            tx = await (
              value as (...a: unknown[]) => Promise<Transaction>
            ).apply(target, args);
          } catch (err) {
            release();
            throw err;
          }
          // Libera o lock quando a transação termina, de qualquer forma.
          for (const end of ["commit", "rollback", "close"] as const) {
            const original = tx[end].bind(tx) as (...a: unknown[]) => unknown;
            (tx as unknown as Record<string, unknown>)[end] = async (
              ...a: unknown[]
            ) => {
              try {
                return await original(...a);
              } finally {
                release();
              }
            };
          }
          return tx;
        };
      }

      if (
        prop === "execute" ||
        prop === "batch" ||
        prop === "executeMultiple" ||
        prop === "migrate"
      ) {
        return (...args: unknown[]) =>
          locked(() =>
            (value as (...a: unknown[]) => Promise<unknown>).apply(target, args)
          );
      }
      return value.bind(target);
    },
  });
}

/** URL do banco (arquivo local por padrão). */
function databaseUrl() {
  return process.env.DATABASE_URL || "file:./sqlite.db";
}

/** Banco em arquivo local (um processo) ou remoto (Turso/libSQL, várias instâncias)? */
export function isLocalDatabase(url = databaseUrl()): boolean {
  return url.startsWith("file:") || url === ":memory:";
}

let _db: Db | null = null;
let _client: Client | null = null;

/**
 * Conexão única (lazy). Lê DATABASE_URL na primeira chamada.
 * - foreign_keys=ON: os ON DELETE CASCADE do schema dependem disso (o libsql já
 *   ativa por padrão; deixamos explícito).
 * - journal_mode=WAL: leitores externos (backups, scripts) não bloqueiam o app.
 *   A configuração fica gravada no arquivo do banco.
 * - Banco remoto (libsql://… do Turso, com DATABASE_AUTH_TOKEN): o servidor
 *   isola as transações, então o mutex local não é necessário (nem ajudaria
 *   entre instâncias).
 */
export async function getDb(): Promise<Db | null> {
  if (!_db) {
    const url = databaseUrl();
    const local = isLocalDatabase(url);
    const client = createClient({
      url,
      authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
    });
    _client = local ? withLock(client) : client;
    await _client.execute("PRAGMA foreign_keys = ON");
    if (local) await _client.execute("PRAGMA journal_mode = WAL");
    _db = drizzle(_client);
  }
  return _db;
}

/** Verificação usada pelo /healthz. */
export async function pingDb(): Promise<boolean> {
  try {
    await getDb();
    await _client!.execute("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

/** Escapa curingas do LIKE para que a busca trate % e _ como texto. */
export function escapeLike(term: string) {
  return term.replace(/[\\%_]/g, c => `\\${c}`);
}

/** Apenas para testes: descarta a conexão para que DATABASE_URL seja relido. */
export function resetDbForTests() {
  _client?.close();
  _client = null;
  _db = null;
}
