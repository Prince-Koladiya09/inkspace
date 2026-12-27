import { useEffect, useState } from 'react';
import api from '../utils/api';

export default function ArticleActions({ post, user }) {
  const [state,setState] = useState(null);
  const [error,setError] = useState('');
  const base = '/api/library/';
  async function update(kind, active) {
    try {
      await api.put(base + post._id + '/' + kind, {active});
      setState((await api.get(base+'state/'+post._id)).data);
      setError('');
    } catch { setError('Could not update your library.'); }
  }
  useEffect(() => {
    if (user) update('read',true);
  }, [post._id,user?.id]);
  if (!user) return null;
  return <section style={{display:'flex',gap:8,flexWrap:'wrap',marginBlock:24}}>
    {state && ['like','bookmark','follow'].map(kind => {
      if (kind === 'follow' && user.id === post.authorId) return null;
      const on = state.active.includes(kind);
      const labels = {like:(on?'Liked':'Like')+' ('+state.likes+')', bookmark:on?'Saved':'Save',
        follow:on?'Following':'Follow @'+post.authorUsername};
      return <button key={kind} aria-pressed={on} className={'btn '+(on?'btn-primary':'btn-ghost')}
        onClick={()=>update(kind,!on)}>{labels[kind]}</button>;
    })}
    <span role="status">{error}</span>
  </section>;
}
