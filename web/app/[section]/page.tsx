import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import Workspace from '../workspace';
const sections=['quotes','policies','claims','products','customers','reports','audit','notifications'];
// WCAG 2.4.2: every workspace section has its own descriptive document title.
export async function generateMetadata({params}:{params:Promise<{section:string}>}):Promise<Metadata>{
  const {section}=await params;
  return {title:`${section[0].toUpperCase()}${section.slice(1)} | InsureCore`};
}
export default async function Page({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!sections.includes(section)) notFound();
  return <Workspace section={section}/>;
}
