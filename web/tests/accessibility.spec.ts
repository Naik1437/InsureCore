import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function axe(page:Page,label:string){
  const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(violations.map(v=>`${v.id} (${v.impact}) ${v.nodes.length}x: ${v.nodes[0]?.target.join(' ')}`),label+' axe').toEqual([]);
}
// Targeted WCAG checks without extra dependencies: document language, one h1, landmarks,
// accessible names for every interactive control, image alternatives, unique ids and keyboard focus.
const portals=[
  ['policyholder','Policyholder portal'],['agent','Agency workspace'],['underwriter','Underwriting workspace'],
  ['claims','Claims operations'],['finance','Settlement workspace'],['admin','Administration'],
];
async function audit(page:Page) {
  return page.evaluate(()=>{
    const problems:string[]=[];
    const visible=(el:Element)=>{const s=getComputedStyle(el);const r=(el as HTMLElement).getBoundingClientRect();
      return s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0;};
    const name=(el:Element)=>{
      const aria=el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')?.split(' ').map(id=>document.getElementById(id)?.textContent).join(' ');
      if(aria?.trim())return aria.trim();
      const id=el.getAttribute('id');
      const label=(id&&document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent)||el.closest('label')?.textContent;
      if(label?.trim())return label.trim();
      if(el instanceof HTMLInputElement&&['submit','button'].includes(el.type))return el.value;
      return (el.textContent||el.getAttribute('title')||'').trim();
    };
    if(!document.documentElement.lang)problems.push('html lang missing');
    const h1=[...document.querySelectorAll('h1')].filter(visible);
    if(h1.length!==1)problems.push(`expected one visible h1, found ${h1.length}`);
    if(!document.querySelector('main,[role=main]'))problems.push('main landmark missing');
    for(const el of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=tab]'))
      if(visible(el)&&!name(el))problems.push(`unnamed ${el.tagName.toLowerCase()} ${el.outerHTML.slice(0,80)}`);
    for(const img of document.querySelectorAll('img'))if(!img.hasAttribute('alt'))problems.push('img without alt');
    const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);
    for(const id of new Set(ids.filter((id,i)=>ids.indexOf(id)!==i)))problems.push(`duplicate id ${id}`);
    return problems;
  });
}
for(const [role,title] of portals) test(`${role} portal passes targeted accessibility checks`,async({page})=>{
  await page.goto('/');
  await expect(page.getByLabel('Email address')).toBeVisible();
  expect(await audit(page),'sign-in page').toEqual([]);
  await axe(page,'sign-in');
  await page.getByLabel('Email address').fill(role+'@insurecore.test');
  await page.getByLabel('Password').fill('DemoInsure!2026');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('heading',{name:title})).toBeVisible();
  expect(await audit(page),role+' overview').toEqual([]);
  const links=page.getByRole('navigation',{name:'Workspace'}).getByRole('link');
  for(const label of await links.allInnerTexts()){
    await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:label.trim(),exact:true}).click();
    await expect(page.getByRole('heading',{level:1,name:label.trim()==='Overview'?title:label.trim(),exact:true})).toBeVisible();
    expect(await audit(page),`${role} ${label.trim()}`).toEqual([]);
    await axe(page,`${role} ${label.trim()}`);
  }
  await page.keyboard.press('Tab');
  expect(await page.evaluate(()=>document.activeElement&&document.activeElement!==document.body)).toBe(true);
});
