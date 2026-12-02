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
async function open(page:Page,reference:string){
  await page.getByRole('textbox',{name:'Search records'}).fill(reference);
  await page.getByRole('button',{name:'Open record'}).click();
}
async function save(page:Page,name:string){
  await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}
test('moves a quote to a settled claim through role workspaces',async({page})=>{
  test.setTimeout(90000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ref='BROWSER-'+randomUUID();
  await signIn(page,'policyholder');
  await section(page,'Quotes');
  await page.getByRole('button',{name:'Request quote'}).click();
  const products=page.getByLabel('Insurance product');
  await expect(products.locator('option').filter({hasText:'Home Protect'})).toHaveCount(1);
  await products.selectOption({label:(await products.locator('option').filter({hasText:'Home Protect'}).textContent())!});
  await page.getByLabel('Sum insured (INR)').fill('100000');
  await page.getByLabel('Risk profile').selectOption('standard');
  const response=page.waitForResponse(res=>res.url().endsWith('/v1/quotes')&&res.request().method()==='POST');
  await save(page,'Request quote');
  const quote=(await (await response).json()) as {id:string;premium:string};
  expect(quote.premium).toBe('2500.00');
  await signOut(page);
  await signIn(page,'underwriter');
  await section(page,'Quotes');
  await open(page,quote.id);
  await page.getByRole('button',{name:'Record decision'}).click();
  await page.getByRole('dialog').locator('select[name="decision"]').selectOption('approved');
  await page.getByLabel('Decision or change notes').fill('Browser lifecycle underwriting');
  await save(page,'Record decision');
  await page.getByRole('button',{name:'Issue policy'}).click();
  const issue=page.waitForResponse(res=>res.url().endsWith('/issue')&&res.request().method()==='POST');
  await save(page,'Issue policy');
  const policy=(await (await issue).json()) as {id:string};
  await signOut(page);
  await signIn(page,'policyholder');
  await section(page,'Claims');
  await page.getByRole('button',{name:'Submit claim'}).click();
  await page.getByRole('dialog').locator('select[name="policy_id"]').selectOption(policy.id);
  await page.getByLabel('Incident reference').fill(ref);
  await page.getByLabel('Cause of loss').fill('fire');
  await page.getByLabel('Claim amount (INR)').fill('2500.20');
  await page.getByLabel('What happened').fill('Synthetic smoke damage');
  await save(page,'Submit claim');
  await open(page,ref);
  await page.getByRole('button',{name:'Upload evidence'}).click();
  await page.getByLabel('Evidence file').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
  await save(page,'Upload evidence');
  await expect(page.getByRole('link',{name:'Download'})).toBeVisible({timeout:15000});
  await signOut(page);
  await signIn(page,'claims');
  await section(page,'Claims');
  await open(page,ref);
  await page.getByRole('button',{name:'Assign to me'}).click();
  await save(page,'Assign to me');
  await page.getByRole('button',{name:'Assess claim'}).click();
  await page.getByRole('dialog').locator('select[name="decision"]').selectOption('approved');
  await page.getByLabel('Decision or change notes').fill('Synthetic evidence reviewed');
  await save(page,'Assess claim');
  await signOut(page);
  await signIn(page,'finance');
  await section(page,'Claims');
  await open(page,ref);
  await page.getByRole('button',{name:'Record settlement'}).click();
  await save(page,'Record settlement');
  await expect(page.getByText(/Settlement reference/)).toBeVisible();
  await signOut(page);
  await signIn(page,'policyholder');
  await section(page,'Claims');
  await open(page,ref);
  await expect(page.getByRole('row').filter({hasText:ref}).getByText('Settled',{exact:true})).toBeVisible();
  await expect(page.getByText(/Settlement reference/)).toBeVisible();
  expect(errors).toEqual([]);
});
