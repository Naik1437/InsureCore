import {test,expect,type Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';
async function signIn(page:Page,role:string){
  await page.goto('/'); await page.getByLabel('Email address').fill(role+'@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026'); await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();
}
async function signOut(page:Page){await page.getByRole('button',{name:'Sign out'}).click();await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible()}
async function claims(page:Page){await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Claims',exact:true}).click();await expect(page.getByRole('heading',{name:'Claims',exact:true})).toBeVisible()}
async function openClaim(page:Page,ref:string){await page.getByLabel('Search records').fill(ref);await page.getByRole('button',{name:'Open record'}).click()}
async function submit(page:Page,name:string){const r=page.waitForResponse(x=>x.url().includes('/v1/claims/')&&x.request().method()==='POST');await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();return r}
test('policyholder appeal follows claim rejection and persists',async({page})=>{
  test.setTimeout(90000);
  const ref='APPEAL-'+randomUUID().slice(0,8).toUpperCase();
  await signIn(page,'policyholder'); await claims(page);
  await page.getByRole('button',{name:'Submit claim'}).click();
  const form=page.getByRole('dialog');
  await expect(form.locator('select[name="policy_id"] option').nth(1)).toHaveCount(1);
  const policy=await form.locator('select[name="policy_id"] option').nth(1).getAttribute('value');
  expect(policy).toBeTruthy();
  await form.locator('select[name="policy_id"]').selectOption(policy!);
  await page.getByLabel('Incident reference').fill(ref);
  await page.getByLabel('Cause of loss').fill('fire');
  await page.getByLabel('Claim amount (INR)').fill('900.00');
  await page.getByLabel('What happened').fill('Synthetic windshield damage review');
  const created=page.waitForResponse(r=>r.url().endsWith('/v1/claims')&&r.request().method()==='POST');
  await form.getByRole('button',{name:'Submit claim'}).click(); expect((await created).status()).toBe(201);
  await openClaim(page,ref);
  await page.getByRole('button',{name:'Upload evidence'}).click();
  await page.getByLabel('Evidence file').setInputFiles({name:'appeal.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
  const upload=await submit(page,'Upload evidence'); expect(upload.status()).toBe(202);
  const downloadLink=page.getByRole('link',{name:'Download'});
  await expect(downloadLink).toBeVisible({timeout:15000});
  const downloadResponse=page.waitForResponse(r=>r.url().includes('/documents/')&&r.request().method()==='GET');
  const fileDownload=page.waitForEvent('download'); await downloadLink.click();
  expect((await downloadResponse).status()).toBe(200);
  expect((await fileDownload).suggestedFilename()).toBe('appeal.pdf');
  await signOut(page); await signIn(page,'claims'); await claims(page); await openClaim(page,ref);
  await page.getByRole('button',{name:'Assign to me'}).click(); await expect(page.getByRole('dialog')).toBeVisible();
  const assigned=await submit(page,'Assign to me'); expect(assigned.status()).toBe(200);
  await page.getByRole('button',{name:'Assess claim'}).click();
  const decision=page.getByRole('dialog'); await decision.locator('select[name="decision"]').selectOption('rejected');
  await page.getByLabel('Decision or change notes').fill('Synthetic exclusion applies');
  const rejected=await submit(page,'Assess claim'); expect(rejected.status()).toBe(200);
  await signOut(page); await signIn(page,'policyholder'); await claims(page); await openClaim(page,ref);
  await expect(page.getByRole('button',{name:'Appeal decision'})).toBeVisible();
  await page.getByRole('button',{name:'Appeal decision'}).click();
  const appealDialog=page.getByRole('dialog');
  const appealNote=page.getByLabel('Decision or change notes');
  await expect(appealDialog).toBeVisible();
  await page.keyboard.press('Tab');
  expect(await appealDialog.evaluate(element=>element.contains(document.activeElement))).toBe(true);
  expect(await appealNote.evaluate(element=>(element as HTMLTextAreaElement).checkValidity())).toBe(false);
  await appealNote.fill('Please review attached evidence again');
  const appeal=await submit(page,'Appeal decision'); expect(appeal.status()).toBe(200);
  await expect(page.getByRole('region',{name:'Record details'}).locator('dl').getByText('Appealed',{exact:true})).toBeVisible();
});
