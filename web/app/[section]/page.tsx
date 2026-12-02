import {notFound} from 'next/navigation';
import Workspace from '../workspace';
const sections=['quotes','policies','claims','products','customers','reports','audit','notifications'];
export default async function Page({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!sections.includes(section)) notFound();
  return <Workspace section={section}/>;
}
