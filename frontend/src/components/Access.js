import {useState} from 'react';
import {useRouter} from 'next/router';
import Link from 'next/link';
import {Eye,EyeOff,ArrowRight} from 'lucide-react';
import {useAuth} from '../utils/AuthContext';

export default function Access({create=false}){
  const {login,register}=useAuth();
  const router=useRouter();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [visible,show]=useState(false);
  async function submit(e){
    e.preventDefault();setBusy(true);setError('');
    const form=Object.fromEntries(new FormData(e.currentTarget));
    try{
      if(create)await register(form);
      await login(form.email,form.password);
      const next=router.query.next;
      await router.push(typeof next==='string'&&/^\/(?![\/\\])/.test(next)?next:'/');
    }catch(err){
      setError(err.response?.data?.errors?.map(e=>e.message).join('. ')||err.response?.data?.message||'Please try again.');
    }finally{setBusy(false);}
  }
  return <main className="access panel">
    <div className="print" aria-hidden="true"/>
    <form className="stack" onSubmit={submit}>
      <span className="eyebrow">InkSpace</span>
      <h1>{create?'Create an account':'Welcome back'}</h1>
      {error&&<div role="alert" className="alert alert-error">{error}</div>}
      {create&&<><label>Full name<input autoComplete="name" name="fullName" required placeholder="Your name"/></label>
        <label>Username<input autoComplete="username" name="username" required placeholder="Your handle"/></label></>}
      <label>Email address<input autoComplete="email" name="email" type="email" required placeholder="you@example.com"/></label>
      <div className="password">
        <label>Password<input autoComplete={create?'new-password':'current-password'} type={visible?'text':'password'} name="password" required placeholder="Enter password"/></label>
        <button type="button" className="icon" aria-label={visible?'Hide password':'Show password'} onClick={()=>show(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
      </div>
      {create?<small>Use at least 8 characters with uppercase, lowercase and a number.</small>:<Link href="/account">Forgot password?</Link>}
      <button className="btn btn-primary" disabled={busy}>{busy?'Please wait…':create?'Create account':'Sign in'}<ArrowRight/></button>
      <p>{create?'Already a member? ':'New to InkSpace? '}<Link href={create?'/login':'/register'}>{create?'Sign in':'Create an account'}</Link></p>
    </form>
  </main>;
}
