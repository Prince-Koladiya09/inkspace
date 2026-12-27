import {useState,useRef,useEffect} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/router';
import {useAuth} from '../utils/AuthContext';
import {useTheme} from '../utils/ThemeContext';
import {Moon, Sun, Search, PenLine, ChevronDown, LogOut, Settings, UserRound, Bookmark, Files, Shield, Compass} from 'lucide-react';

export function Brand(){
  return <Link href="/" className="brand"><img src="/ink.svg" width="34" height="34" alt=""/>InkSpace</Link>;
}
export function Avatar({name='Reader',src}){
  return <span className="avatar">{src ? <img alt="" src={src}/> : name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()}</span>;
}
export function canWrite(user){ return ['admin','editor','contributor'].includes(user?.role); }

export default function Navbar(){
  const {user,logout,loading}=useAuth();
  const {theme,toggle}=useTheme();
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const search=useRef(null);
  const menu=useRef(null);
  useEffect(()=>{
    function key(e){
      if(e.key==='Escape') {setOpen(false);search.current?.blur();}
      if(e.key==='/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){
        e.preventDefault(); search.current?.focus();
      }
    }
    function outside(e){if(!menu.current?.contains(e.target))setOpen(false);}
    document.addEventListener('keydown',key);
    document.addEventListener('pointerdown',outside);
    return ()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);};
  },[]);
  useEffect(()=>setOpen(false),[router.asPath]);
  const sections=[['/','Discover',Compass],...(user?[['/library','Library',Bookmark]]:[]),
    ...(canWrite(user)?[['/my-posts','My articles',Files]]:[]),
    ...(user?.role==='admin'?[['/admin','Admin',Shield]]:[])];
  return <header className="mast"><div className="wrap row">
    <Brand/>
    <nav className="main-nav">{sections.map(([url,label])=><Link key={url} href={url}
      aria-current={router.pathname===url?'page':undefined}>{label}</Link>)}</nav>
    <form className="quick" role="search" onSubmit={e=>{
      e.preventDefault();const q=search.current.value.trim();
      router.push({pathname:'/search',query:q?{q}:{}});
      search.current.blur();
    }}>
      <Search/><input ref={search} aria-label="Search articles" placeholder="Search articles" defaultValue={router.query.q||''} key={router.query.q||''}/><kbd>/</kbd>
    </form>
    <button className="icon theme" onClick={toggle} aria-label={'Switch to '+(theme==='light'?'dark':'light')+' mode'}>
      {theme==='light'?<Moon/>:<Sun/>}
    </button>
    {!loading && (user ? <>
      {canWrite(user)&&<Link className="btn btn-primary" href="/write"><PenLine/>Write</Link>}
      <div className="userbox" ref={menu}>
        <button aria-expanded={open} aria-label="Account menu" className="userbutton" onClick={()=>setOpen(!open)}>
          <Avatar name={user.full_name||user.username} src={user.avatar_url}/><ChevronDown/>
        </button>
        {open&&<div className="popover panel">
          <div className="who"><strong>{user.full_name||user.username}</strong><small>@{user.username}</small></div>
          {sections.map(([url,label,Icon])=><Link key={url} href={url} onClick={()=>setOpen(false)}><Icon/>{label}</Link>)}
          <Link href={'/u/'+user.username}><UserRound/>Profile</Link>
          <Link href="/settings"><Settings/>Settings</Link>
          <button onClick={async()=>{await logout();setOpen(false);router.push('/');}}><LogOut/>Sign out</button>
        </div>}
      </div>
    </>:<><Link className="login-link" href="/login">Sign in</Link><Link className="btn btn-primary" href="/register">Join free</Link></>)}
  </div></header>;
}
