import {test,expect} from '@playwright/test';
const roles=[
  ['policyholder','Policyholder portal','Quotes','Request quote'],
  ['agent','Agency workspace','Quotes','Request quote'],
  ['underwriter','Underwriting workspace','Quotes','Search records'],
  ['claims','Claims operations','Claims','Search records'],
  ['finance','Settlement workspace','Claims','Search records'],
  ['admin','Administration','Products','Create product'],
];
for(const [role,title,route,control] of roles) test(role+' uses their workspace',async({page},testInfo)=>{
  const errors:string[]=[];
  const serverErrors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('status of 401 (Unauthorized)'))errors.push(message.text())});
  page.on('requestfailed',request=>errors.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`));
  page.on('response',response=>{const expectedUnauth=response.status()===401&&/\/v1\/auth\/(me|refresh)$/.test(response.url());if(response.status()>=400&&!expectedUnauth)serverErrors.push(`${response.status()} ${response.url()}`)});
  await page.goto('/');
  await page.getByLabel('Email address').fill(role+'@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:title})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath(role+'-overview.png'),fullPage:true});
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:route,exact:true}).click();
  await expect(page.getByRole('heading',{name:route,exact:true})).toBeVisible();
  if(control==='Search records') await expect(page.getByRole('textbox',{name:control})).toBeVisible();
  else {
    await page.getByRole('button',{name:control}).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const dialog=page.getByRole('dialog');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.getByRole('dialog').getByRole('button',{name:'Cancel'}).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await page.locator('header').getByRole('link',{name:'Notifications'}).click();
  await expect(page.getByRole('heading',{name:'Notifications',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
  expect(serverErrors).toEqual([]);
});

test('invalid login shows a safe error and does not enter a workspace',async({page})=>{
  const failed:number[]=[];
  page.on('response',response=>{if(response.url().endsWith('/v1/auth/login'))failed.push(response.status())});
  await page.goto('/');
  await page.getByLabel('Email address').fill('unknown@insurecore.test');
  await page.getByLabel('Password').fill('WrongPassword!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.locator('form').getByRole('alert')).toContainText(/incorrect|try again|too many/i);
  await expect(page.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible();
  expect(failed).toEqual([401]);
});
