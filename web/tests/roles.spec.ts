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
  page.on('pageerror',error=>errors.push(error.message));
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
  }
  expect(errors).toEqual([]);
});
