import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

test('captures executed browser JavaScript coverage on a real workspace',async({page},testInfo)=>{
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.startPreciseCoverage',{callCount:false,detailed:false});
  await page.goto('/');
  await page.getByLabel('Email address').fill('policyholder@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:'Policyholder portal'})).toBeVisible();
  await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Quotes',exact:true}).click();
  await page.getByRole('button',{name:'Request quote'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button',{name:'Cancel'}).click();
  const {result}=await cdp.send('Profiler.takePreciseCoverage');
  const scripts=result.filter((script:{url:string})=>script.url.includes('/_next/static/'));
  const functions=scripts.flatMap((script:{functions:{ranges:{count:number}[]}[]})=>script.functions);
  const executed=functions.filter(fn=>fn.ranges.some(range=>range.count>0)).length;
  const evidence={scope:'Next.js scripts loaded by policyholder quote workflow',scripts:scripts.length,
    functions: functions.length,executedFunctions:executed,
    functionExecutionPercent:functions.length?Number((100*executed/functions.length).toFixed(1)):0};
  await writeFile(testInfo.outputPath('frontend-coverage.json'),JSON.stringify(evidence,null,2)+'\n');
  await page.screenshot({path:testInfo.outputPath('policyholder-quotes.png'),fullPage:true});
  await cdp.send('Profiler.stopPreciseCoverage');
  await cdp.send('Profiler.disable');
  expect(scripts.length).toBeGreaterThan(0);
  expect(executed).toBeGreaterThan(0);
});
