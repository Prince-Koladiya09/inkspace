import {ChevronLeft,ChevronRight,BookOpen} from 'lucide-react';

export function Heading({label,title,children}){
  return <div className="heading"><div><span className="eyebrow">{label}</span><h1>{title}</h1></div>{children}</div>;
}
export function Empty({children,icon:Icon=BookOpen}){
  return <div className="empty panel"><Icon/>{children}</div>;
}
export function Pager({page,pages,setPage}){
  if(!(pages>1))return null;
  return <div className="pager row">
    <button className="btn btn-ghost" disabled={page<=1} onClick={()=>setPage(page-1)}><ChevronLeft/>Previous</button>
    <span>{page} of {pages}</span>
    <button className="btn btn-ghost" disabled={page>=pages} onClick={()=>setPage(page+1)}>Next<ChevronRight/></button>
  </div>;
}
export function Loading(){
  return <div role="status" aria-label="Loading" className="skeleton"/>;
}
