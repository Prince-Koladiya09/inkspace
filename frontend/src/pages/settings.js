import { useState } from 'react';
import { useAuth } from '../utils/AuthContext';
import api from '../utils/api';

export default function Settings() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  if (!user) return <p className="container-narrow">Sign in to edit your profile.</p>;
  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api.patch('/api/users/me', { ...fields, avatarUrl: fields.avatarUrl || null });
      window.location.assign('/u/' + user.username);
    } catch { setMessage('Check your profile details and try again.'); }
  }
  return <main className="form-page panel">
    <span className="eyebrow">Account</span>
    <h1>Profile settings</h1>
    {user.is_verified ? <p>Email verified</p> :
      <button className="btn btn-ghost" onClick={()=>api.post('/api/auth/account/verify')
        .then(()=>setMessage('Check your email for a verification link.'))
        .catch(()=>setMessage('Unable to request email.'))}>Verify email</button>}
    <form onSubmit={save} style={{display:'grid',gap:20,marginBlock:24}}>
      <label>Display name<input name="fullName" defaultValue={user.full_name} required minLength={2} maxLength={100}/></label>
      <label>About you<textarea name="bio" defaultValue={user.bio} maxLength={500}/></label>
      <label>Avatar URL<input type="url" name="avatarUrl" defaultValue={user.avatar_url}/></label>
      <button className="btn btn-primary">Save profile</button>
      <p role="status">{message}</p>
    </form>
  </main>;
}
