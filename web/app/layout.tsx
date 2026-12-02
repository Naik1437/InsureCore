import type {Metadata} from 'next';
import './theme.css';

export const metadata:Metadata={title:'InsureCore | Insurance Operations',description:'Policy and claims operations workspace'};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
