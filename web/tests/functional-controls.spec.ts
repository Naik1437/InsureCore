import {test,expect,type Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';

async function signIn(page:Page,role:string){
  await page.goto('/');
  await page.getByLabel('Email address').fill(role+'@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();
}
async function signOut(page:Page){
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
}
async function section(page:Page,name:string){
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name,exact:true}).click();
  await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
}
test('admin CRUD, quote search/filter/details and underwriter rejection persist end to end',async({page})=>{
  test.setTimeout(90000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(!/\/v1\/auth\/refresh$/.test(r.url()))errors.push(`${r.method()} ${r.url()}`)});
  const suffix=randomUUID().replace(/-/g,'').slice(0,8);
  const code='qa-'+suffix, name='QA Product '+suffix, customer='QA Customer '+suffix;
  const email=`qa-${suffix}@insurecore.test`, reference='UI-'+suffix.toUpperCase();
  await signIn(page,'admin');
  await section(page,'Products');
  await page.getByRole('button',{name:'Create product'}).click();
  const productForm=page.getByRole('dialog').locator('form');
  await productForm.getByLabel('Product code').fill(code);
  await productForm.getByLabel('Product name').fill(name);
  await productForm.getByLabel('Covered causes').fill('fire, theft');
  await productForm.getByLabel('Excluded causes').fill('war');
  await productForm.getByLabel('Base rate (e.g. 0.025)').fill('0.020000');
  await productForm.getByLabel('Deductible (INR)').fill('250');
  const productResponse=page.waitForResponse(r=>r.url().endsWith('/v1/products')&&r.request().method()==='POST');
  await productForm.getByRole('button',{name:'Create product'}).click();
  expect((await productResponse).status()).toBe(201);
  await expect(page.getByRole('row').filter({hasText:code})).toBeVisible();

  await section(page,'Policyholders');
  await page.getByRole('button',{name:'Add policyholder'}).click();
  const customerForm=page.getByRole('dialog').locator('form');
  await customerForm.getByLabel('Full name').fill(customer);
  await customerForm.getByLabel('Email').fill(email);
  await customerForm.getByLabel('Temporary password').fill('Synthetic!Password2026');
  await customerForm.getByLabel('Synthetic identity reference').fill('SYN-'+suffix.toUpperCase());
  const customerResponse=page.waitForResponse(r=>r.url().endsWith('/v1/customers')&&r.request().method()==='POST');
  await customerForm.getByRole('button',{name:'Add policyholder'}).click();
  expect((await customerResponse).status()).toBe(201);
  await expect(page.getByRole('row').filter({hasText:customer})).toBeVisible();

  await signOut(page);
  await signIn(page,'agent');
  await section(page,'Quotes');
  await page.getByRole('button',{name:'Request quote'}).click();
  const quoteForm=page.getByRole('dialog').locator('form');
  const customerId=await quoteForm.locator('select[name="customer_id"] option').filter({hasText:customer}).getAttribute('value');
  const productId=await quoteForm.locator('select[name="product_id"] option').filter({hasText:name}).getAttribute('value');
  expect(customerId).toBeTruthy(); expect(productId).toBeTruthy();
  await quoteForm.locator('select[name="customer_id"]').selectOption(customerId!);
  await quoteForm.locator('select[name="product_id"]').selectOption(productId!);
  await page.getByLabel('Sum insured (INR)').fill('100000');
  await page.getByLabel('Risk profile').selectOption('standard');
  const quoteResponse=page.waitForResponse(r=>r.url().endsWith('/v1/quotes')&&r.request().method()==='POST');
  await quoteForm.getByRole('button',{name:'Request quote'}).click();
  const createdQuote=await (await quoteResponse).json() as {id:string};
  expect((await quoteResponse).status()).toBe(201);
  await expect(page.getByRole('status').filter({hasText:'Changes saved'})).toBeVisible();

  await signOut(page);
  await signIn(page,'underwriter');
  await section(page,'Quotes');
  const filterResponse=page.waitForResponse(r=>r.url().includes('/v1/quotes?')&&r.url().includes('status=pending'));
  await page.getByLabel('Filter by status').selectOption('pending');
  await filterResponse;
  await page.getByLabel('Search records').fill(createdQuote.id);
  await expect(page.getByRole('row').filter({hasText:customer})).toBeVisible();
  await expect(page.getByRole('button',{name:'Previous'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Next'})).toBeDisabled();
  await page.getByRole('button',{name:'Open record'}).click();
  await expect(page.getByRole('region',{name:'Record details'})).toBeVisible();
  await page.getByRole('button',{name:'Close record'}).click();
  await expect(page.getByRole('region',{name:'Record details'})).toHaveCount(0);
  await page.getByRole('button',{name:'Open record'}).click();
  await page.getByRole('button',{name:'Record decision'}).click();
  const decision=page.getByRole('dialog');
  await decision.locator('select[name="decision"]').selectOption('declined');
  await decision.getByLabel('Decision or change notes').fill('Synthetic risk exceeds appetite');
  const decisionResponse=page.waitForResponse(r=>r.url().endsWith('/decision')&&r.request().method()==='POST');
  await decision.getByRole('button',{name:'Record decision'}).click();
  expect((await decisionResponse).status()).toBe(200);
  await page.getByLabel('Filter by status').selectOption('declined');
  await expect(page.getByRole('row').filter({hasText:customer})).toBeVisible();
  await expect(page.getByRole('row').filter({hasText:customer}).getByText('Declined')).toBeVisible();
  expect(errors).toEqual([]);
});
