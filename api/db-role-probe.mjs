import assert from 'node:assert/strict';
import pg from 'pg';

const role=process.argv[2];
assert.ok(['app','migrator','worker'].includes(role),'Specify app, migrator, or worker');
const client=new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try {
  const actual=(await client.query('SELECT current_user')).rows[0].current_user;
  assert.equal(actual,`insurecore_${role}`,'Connection uses the expected least-privilege role');
  if(role==='app') {
    await client.query('SELECT id FROM products LIMIT 1');
    const sequence=(await client.query("SELECT pg_get_serial_sequence('audit','id') AS name")).rows[0].name;
    assert.equal(await client.query('SELECT has_sequence_privilege($1,$2,\'UPDATE\') AS allowed',[actual,sequence]).then(result=>result.rows[0].allowed),false,'Runtime app cannot administer sequence values');
    for(const [sql,codes] of [
      ['CREATE TABLE public.runtime_probe(id int)',['42501']],
      ['CREATE ROLE runtime_probe',['42501']],
      // The immutable-audit trigger can reject UPDATE before table privileges are checked.
      ['UPDATE audit SET action=action WHERE false',['42501','P0001']],
    ]) await assert.rejects(client.query(sql),error=>codes.includes(error.code));
  } else if(role==='worker') {
    await client.query('SELECT id FROM documents LIMIT 1');
    await client.query('UPDATE documents SET status=status WHERE false');
    assert.equal((await client.query("SELECT has_column_privilege($1,'public.sms_deliveries','notification_id','SELECT') AS allowed",[actual])).rows[0].allowed,true,'Worker can read only the SMS conflict key');
    assert.equal((await client.query("SELECT has_column_privilege($1,'public.sms_deliveries','destination','SELECT') AS allowed",[actual])).rows[0].allowed,false,'Worker cannot read SMS destinations');
    await assert.rejects(client.query('UPDATE payments SET attempts=attempts WHERE false'),error=>error.code==='42501');
    await assert.rejects(client.query('CREATE TABLE public.worker_probe(id int)'),error=>error.code==='42501');
  } else {
    await client.query('BEGIN');
    await client.query('CREATE TABLE public.migration_probe(id int)');
    await client.query('DROP TABLE public.migration_probe');
    await client.query('ROLLBACK');
    await assert.rejects(client.query('CREATE ROLE migration_probe'),error=>error.code==='42501');
  }
  console.log(`database role ${role}: least-privilege checks passed`);
} finally { await client.end(); }
