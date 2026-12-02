import {readdir,readFile} from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import {pool,transaction} from './db.mjs';
try {
  await transaction(async db=>{
    await db.query("SELECT pg_advisory_xact_lock(172297)");
    await db.query("CREATE TABLE IF NOT EXISTS schema_migrations(filename text PRIMARY KEY)");
    const directory=new URL('./db/',import.meta.url);
    for(const filename of (await readdir(directory)).filter(f=>f.endsWith('.sql')).sort()) {
      const inserted=await db.query("INSERT INTO schema_migrations VALUES($1) ON CONFLICT DO NOTHING RETURNING filename",[filename]);
      if(inserted.rowCount) await db.query(await readFile(new URL(filename,directory),'utf8'));
    }
    if(process.env.DEMO_MODE==='true') {
      const hash=await bcrypt.hash(process.env.DEMO_PASSWORD||'DemoInsure!2026',12);
      for(const [role,name] of Object.entries({policyholder:'Maya Desai',agent:'Arjun Mehta',underwriter:'Isha Rao',
        claims:'Dev Shah',finance:'Leena Thomas',admin:'Rohan Sen'})) {
        await db.query('INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING',
          [role+'@insurecore.test',name,hash,role]);
      }
      await db.query(`INSERT INTO products(code,name,coverage,exclusions,base_rate,deductible) VALUES
        ('home','Home Protect',ARRAY['fire','theft','storm'],ARRAY['war','flood'],0.025,500),
        ('motor','Motor Comprehensive',ARRAY['collision','theft','fire'],ARRAY['wear','war'],0.035,1500),
        ('business','Business Shield',ARRAY['fire','theft','flood'],ARRAY['war','wear'],0.018,2500) ON CONFLICT(code) DO NOTHING`);
    }
  });
} finally { await pool.end(); }
