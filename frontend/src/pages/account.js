import { useEffect, useState } from 'react';
import api from '../utils/api';
import Link from 'next/link';

export default function Account() {
  const [link,setLink] = useState(null);
  const [message,setMessage] = useState('');
  useEffect(() => {
    const [purpose,token] = location.hash.slice(1).split('=');
    if (token) setLink({purpose,token});
  }, []);
  async function submit(event) {
    event.preventDefault();
    try {
      const form = Object.fromEntries(new FormData(event.currentTarget));
      await api.post('/api/auth/account/'+(link?'confirm':'reset'), {...form,...link});
      setMessage(link?'Done. Sign in to continue.':'If registered, you will receive an email shortly.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Invalid or expired link. Check the password requirements.');
    }
  }
  return <form onSubmit={submit} className="form-page panel stack">
    <span className="eyebrow">Account</span>
    <h1>{link?.purpose==='verify'?'Verify email':'Reset password'}</h1>
    {!link && <label>Email<input name="email" type="email" required/></label>}
    {link?.purpose==='reset' && <label>New password (8 to 72 characters with uppercase, lowercase and a number)
      <input name="password" type="password" required minLength={8} maxLength={72}/></label>}
    <button className="btn btn-primary">{link?'Confirm':'Send reset link'}</button>
    <p role="status">{message}</p><Link href="/login">Sign in</Link>
  </form>;
}
