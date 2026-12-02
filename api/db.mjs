import pg from 'pg';
pg.types.setTypeParser(1082, value => value);
export const pool = new pg.Pool({connectionString:process.env.DATABASE_URL, connectionTimeoutMillis:3000});
export async function transaction(work) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await work(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}
export async function one(db, sql, args = []) {
  return (await db.query(sql,args)).rows[0];
}
export class Problem extends Error {
  constructor(status,message) { super(message); this.status=status; }
}
export async function audit(db, req, action, target) {
  await db.query('INSERT INTO audit(actor_id,action,target_id,request_id) VALUES($1,$2,$3,$4)',
    [req.user.id,action,target,req.id]);
}
export function requireRow(row, message='Record was not found') {
  if (!row) throw new Problem(404,message);
  return row;
}
export function requireState(ok, message) {
  if (!ok) throw new Problem(409,message);
}
export async function service(base, path, data) {
  let response;
  try {
    response = await fetch(new URL(path,base), {
      method:data === undefined ? 'GET' : 'POST', headers:{'Content-Type':'application/json'},
      body: data === undefined ? undefined : JSON.stringify(data), signal:AbortSignal.timeout(3500)
    });
  } catch { throw new Problem(503,'Calculation service is temporarily unavailable'); }
  const value = await response.json();
  if (!response.ok) throw new Problem(response.status === 422 ? 422 : 503,
    typeof value.detail === 'string' && response.status === 422 ? value.detail : 'Calculation could not be completed');
  return value;
}

