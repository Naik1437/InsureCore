import {test,expect,type Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const pass='DemoInsure!2026';
async function login(page:Page,role:string){await page.goto('/');await page.getByLabel('Email address').fill(role+'@insurecore.test');await page.getByLabel('Password').fill(pass);await page.getByRole('button',{name:'Sign in'}).click();await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible()}
async function logout(page:Page){await page.getByRole('button',{name:'Sign out'}).click();await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible()}
async function nav(page:Page,name:string){await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name,exact:true}).click();await expect(page.getByRole('heading',{name,exact:true})).toBeVisible()}
async function open(page:Page){await page.getByRole('button',{name:'Open record'}).click()}
async function save(page:Page,name:string){const r=page.waitForResponse(x=>x.url().includes('/v1/')&&x.request().method()==='POST');await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();return r}

test('underwriter rejects an agent quote through the required-note dialog and persists the result',async({page})=>{
  test.setTimeout(60000);
  await login(page,'agent'); await nav(page,'Quotes');
  await page.getByRole('button',{name:'Request quote'}).click();
  const quoteDialog=page.getByRole('dialog');
  await quoteDialog.locator('select[name="customer_id"]').selectOption({index:1});
  await quoteDialog.locator('select[name="product_id"]').selectOption({index:1});
  await quoteDialog.locator('input[name="sum_insured"]').fill('123456');
  await quoteDialog.locator('select[name="risk"]').selectOption('standard');
  const created=await save(page,'Request quote'); expect(created.status()).toBe(201);
  const quote=await created.json() as {id:string};
  await logout(page); await login(page,'underwriter'); await nav(page,'Quotes');
  const search=page.waitForResponse(r=>r.url().includes('/v1/quotes?')&&r.url().includes(quote.id));
  await page.getByLabel('Search records').fill(quote.id); await search; await open(page);
  await page.getByRole('button',{name:'Record decision'}).click();
  const decision=page.getByRole('dialog');
  const note=page.getByLabel('Decision or change notes');
  await decision.locator('select[name="decision"]').selectOption('declined');
  expect(await note.evaluate(el=>(el as HTMLTextAreaElement).checkValidity())).toBe(false);
  await page.keyboard.press('Tab'); await expect(decision.locator(':focus')).toHaveCount(1);
  await note.fill('Synthetic eligibility boundary rejected');
  const recorded=await save(page,'Record decision'); expect(recorded.status()).toBe(200);
  const result=page.waitForResponse(r=>r.url().includes('/v1/quotes?')&&r.url().includes(quote.id));
  await page.getByLabel('Search records').fill(quote.id);
  const persisted=await (await result).json() as {items:Array<{id:string;status:string}>};
  expect(persisted.items.find(item=>item.id===quote.id)?.status).toBe('declined');
  await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText('Declined');
});

test('real pagination, empty search and policy status filter',async({page})=>{
  test.setTimeout(90000); const suffix=randomUUID().slice(0,8);
  await login(page,'agent');
  const seeded=await page.evaluate(async suffix=>{
    const [products,customers]=await Promise.all(['/api/v1/products','/api/v1/customers'].map(url=>fetch(url).then(r=>r.json())));
    const product_id=products.items[0].id, customer_id=customers.items[0].id;
    const out=await Promise.all(Array.from({length:21},(_,i)=>fetch('/api/v1/quotes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id,customer_id,sum_insured:String(110000+i),risk:'standard'})}).then(async r=>({status:r.status,body:await r.json()}))));
    return out;
  },suffix);
  expect(seeded.every(r=>r.status===201)).toBe(true);
  const target=(seeded[0] as {body:{id:string}}).body.id;
  await logout(page); await login(page,'underwriter'); await nav(page,'Quotes');
  await expect(page.getByRole('button',{name:'Next'})).toBeEnabled();
  const next=page.waitForResponse(r=>r.url().includes('/v1/quotes?')&&r.url().includes('page=2'));
  await page.getByRole('button',{name:'Next'}).click(); await next;
  await expect(page.getByText('Page 2')).toBeVisible(); await expect(page.getByRole('button',{name:'Previous'})).toBeEnabled();
  const previous=page.waitForResponse(r=>r.url().includes('/v1/quotes?')&&r.url().includes('page=1'));
  await page.getByRole('button',{name:'Previous'}).click(); await previous; await expect(page.getByText('Page 1')).toBeVisible();
  await page.getByLabel('Filter by status').selectOption('pending');
  await page.getByLabel('Search records').fill(target);
  await expect(page.getByRole('row')).toHaveCount(2);
  await page.getByLabel('Search records').fill('NO-SUCH-QUOTE-'+suffix);
  await expect(page.getByRole('heading',{name:'No records found'})).toBeVisible();
  await nav(page,'Policies');
  const filtered=page.waitForResponse(r=>r.url().includes('/v1/policies?')&&r.url().includes('status=expired'));
  await page.getByLabel('Filter by status').selectOption('expired'); await filtered;
  await expect(page.getByRole('heading',{name:'No records found'})).toBeVisible();
});

test('agent endorsement, underwriter approval and renewal update policy records',async({page})=>{
  test.setTimeout(90000); const suffix=randomUUID().slice(0,8);
  await login(page,'agent'); await nav(page,'Quotes'); await page.getByRole('button',{name:'Request quote'}).click();
  const form=page.getByRole('dialog');
  const p=await form.locator('select[name="product_id"] option').nth(1).getAttribute('value');
  const c=await form.locator('select[name="customer_id"] option').nth(1).getAttribute('value');
  await form.locator('select[name="product_id"]').selectOption(p!); await form.locator('select[name="customer_id"]').selectOption(c!);
  await page.getByLabel('Sum insured (INR)').fill('135000'); await page.getByLabel('Risk profile').selectOption('standard');
  const quoteRes=await save(page,'Request quote'); expect(quoteRes.status()).toBe(201); const quote=await quoteRes.json();
  await logout(page); await login(page,'underwriter'); await nav(page,'Quotes'); await page.getByLabel('Search records').fill(quote.id); await open(page);
  await page.getByRole('button',{name:'Record decision'}).click(); await page.getByRole('dialog').locator('select[name="decision"]').selectOption('approved'); await page.getByLabel('Decision or change notes').fill('Synthetic renewal workflow '+suffix);
  expect((await save(page,'Record decision')).status()).toBe(200);
  await logout(page); await login(page,'agent'); await nav(page,'Quotes'); await page.getByLabel('Search records').fill(quote.id); await open(page);
  await page.getByRole('button',{name:'Issue policy'}).click(); await page.getByLabel('Effective date').fill(new Date().toISOString().slice(0,10));
  const issue=await save(page,'Issue policy'); expect(issue.status()).toBe(201); const policy=await issue.json();
  await nav(page,'Policies'); await page.getByLabel('Search records').fill(policy.id); await open(page);
  await page.getByRole('button',{name:'Request endorsement'}).click(); await page.getByLabel('Decision or change notes').fill('Synthetic coverage increase '+suffix); await page.getByLabel('New sum insured (INR)').fill('145000');
  expect((await save(page,'Request endorsement')).status()).toBe(201);
  await logout(page); await login(page,'underwriter'); await nav(page,'Policies'); await page.getByLabel('Search records').fill(policy.id); await open(page);
  await page.getByRole('button',{name:'Review endorsement'}).click(); await page.getByRole('dialog').locator('select[name="decision"]').selectOption('approved'); await page.getByLabel('Decision or change notes').fill('Synthetic amendment approved');
  expect((await save(page,'Review endorsement')).status()).toBe(200);
  await logout(page); await login(page,'agent'); await nav(page,'Policies'); await page.getByLabel('Search records').fill(policy.id); await open(page);
  await expect(page.getByText(/1,45,000/)).toBeVisible();
  await page.getByRole('button',{name:'Renew policy'}).click();
  const renew=await save(page,'Renew policy'); expect(renew.status()).toBe(201); const renewed=await renew.json() as {id:string};
  await expect(page.getByRole('status').filter({hasText:'Changes saved'})).toBeVisible();
  const persisted=page.waitForResponse(r=>r.url().includes('/v1/policies?')&&r.url().includes(renewed.id));
  await page.getByLabel('Search records').fill(renewed.id);
  const listing=await (await persisted).json(); expect(listing.items.some((item:{id:string})=>item.id===renewed.id)).toBe(true);
});

test('admin audit, form native validation, keyboard and toast dismissal',async({page})=>{
  await login(page,'admin'); const audit=page.waitForResponse(r=>r.url().endsWith('/v1/audit')&&r.status()===200); await nav(page,'Audit trail'); await audit;
  await expect(page.getByRole('table')).toContainText(/quote\.created|policy\.renewed/);
  const notices=page.waitForResponse(r=>r.url().endsWith('/v1/notifications')&&r.status()===200);
  await page.getByRole('link',{name:'Notifications'}).click(); await notices;
  await expect(page.getByRole('heading',{name:'Notifications'})).toBeVisible();
  await nav(page,'Products'); await page.getByRole('button',{name:'Create product'}).click();
  const dialog=page.getByRole('dialog'), form=dialog.locator('form');
  await expect(form.evaluate(f=>(f as HTMLFormElement).checkValidity())).resolves.toBe(false);
  let submitted=false; page.on('request',r=>{if(r.url().includes('/v1/products')&&r.method()==='POST')submitted=true});
  await dialog.getByRole('button',{name:'Create product'}).click(); await expect.poll(()=>submitted).toBe(false);
  await page.keyboard.press('Tab'); await expect(dialog.locator(':focus')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Cancel'}).click(); await expect(dialog).toBeHidden();
  await page.getByRole('button',{name:'Create product'}).click();
  const suffix=randomUUID().slice(0,8), code='qa-'+suffix;
  await page.getByLabel('Product code').fill(code); await page.getByLabel('Product name').fill('Keyboard Product '+suffix);
  await page.getByLabel('Covered causes').fill('fire'); await page.getByLabel('Excluded causes').fill('war'); await page.getByLabel('Base rate (e.g. 0.025)').fill('0.020000'); await page.getByLabel('Deductible (INR)').fill('100');
  expect((await save(page,'Create product')).status()).toBe(201);
  await expect(page.getByRole('status').filter({hasText:'Changes saved'})).toBeVisible();
  await page.getByRole('button',{name:'Dismiss'}).click(); await expect(page.getByRole('status').filter({hasText:'Changes saved'})).toHaveCount(0);
});

test('administrator retries a failed synthetic document and worker restores it',async({page})=>{
  const fixture=process.env.RETRY_CLAIM_REF||execFileSync('docker',['compose','exec','-T','db','psql','-U','insurecore','-d','insurecore','-qAtc',
    "WITH target AS (SELECT id FROM documents WHERE status='ready' ORDER BY created_at DESC LIMIT 1) UPDATE documents d SET status='failed' FROM target t, claims c WHERE d.id=t.id AND c.id=d.claim_id RETURNING c.incident_ref"],{encoding:'utf8'}).trim().split(/\r?\n/)[0];
  const claimRef=fixture;
  expect(claimRef,'preceding lifecycle browser tests must create synthetic ready evidence').toBeTruthy();
  await login(page,'admin'); await nav(page,'Claims');
  const filtered=page.waitForResponse(response=>{
    if(!response.url().includes('/v1/claims?')||response.status()!==200)return false;
    return new URL(response.url()).searchParams.get('q')===claimRef;
  });
  await page.getByLabel('Search records').fill(claimRef!); await filtered;
  const claimRow=page.getByRole('row').filter({hasText:claimRef!});
  await expect(claimRow).toBeVisible(); await claimRow.getByRole('button',{name:'Open record'}).click();
  const details=page.getByRole('region',{name:'Record details'});
  await expect(details.getByText('Failed',{exact:true})).toBeVisible();
  const retry=details.getByRole('button',{name:'Retry'});
  await retry.click(); const dialog=page.getByRole('dialog'); await expect(dialog.getByRole('heading',{name:'Retry evidence'})).toBeVisible();
  const response=page.waitForResponse(r=>r.url().includes('/retry')&&r.request().method()==='POST');
  await dialog.getByRole('button',{name:'Retry evidence'}).click(); expect((await response).status()).toBe(200);
  await expect(details.getByText('Ready',{exact:true})).toBeVisible({timeout:20000});
  await expect(details.getByRole('link',{name:'Download'})).toBeVisible();
});

test('claims status filters and remaining role forms enforce required fields and keyboard focus',async({page})=>{
  await login(page,'claims'); await nav(page,'Claims');
  for(const status of ['submitted','review','approved','rejected','appealed','settled']){
    const response=page.waitForResponse(r=>r.url().includes('/v1/claims?')&&r.url().includes('status='+status)&&r.status()===200);
    await page.getByLabel('Filter by status').selectOption(status); await response;
  }
  await logout(page); await login(page,'policyholder'); await nav(page,'Claims');
  await page.getByRole('button',{name:'Submit claim'}).click();
  let dialog=page.getByRole('dialog'), form=dialog.locator('form');
  await expect(form.evaluate(f=>(f as HTMLFormElement).checkValidity())).resolves.toBe(false);
  await page.keyboard.press('Tab'); await expect(dialog.locator(':focus')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await logout(page); await login(page,'agent'); await nav(page,'Quotes');
  await page.getByRole('button',{name:'Request quote'}).click(); dialog=page.getByRole('dialog'); form=dialog.locator('form');
  await expect(form.evaluate(f=>(f as HTMLFormElement).checkValidity())).resolves.toBe(false);
  await page.keyboard.press('Tab'); await expect(dialog.locator(':focus')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await logout(page); await login(page,'admin'); await nav(page,'Policyholders');
  await page.getByRole('button',{name:'Add policyholder'}).click(); dialog=page.getByRole('dialog'); form=dialog.locator('form');
  await expect(form.evaluate(f=>(f as HTMLFormElement).checkValidity())).resolves.toBe(false);
  await page.keyboard.press('Tab'); await expect(dialog.locator(':focus')).toHaveCount(1);
});
