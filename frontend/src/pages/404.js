import Link from 'next/link';
import {ArrowLeft} from 'lucide-react';
export default function NotFound(){
  return <main className="wrap panorama lost"><div className="eyebrow">Error 404</div>
    <h1>Page <em>not found</em></h1>
    <Link href="/" className="btn btn-primary"><ArrowLeft/>Back to the journal</Link>
  </main>;
}
