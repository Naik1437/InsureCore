import {test,expect} from '@playwright/test';

test.use({viewport:{width:390,height:844}});
test('policyholder mobile workspace renders without horizontal overflow',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Email address').fill('policyholder@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:'Policyholder portal'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/mobile-policyholder.png',fullPage:true});
});
