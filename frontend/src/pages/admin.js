import { useEffect, useState } from 'react';
import { useAuth } from '../utils/AuthContext';
import api from '../utils/api';

export default function Admin() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [members, setMembers] = useState(null);
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState('');
  async function load() {
    try {
      const [people, recent] = await Promise.all([
        api.get('/api/users', {params:{page}}), api.get('/api/comments/moderation/recent')
      ]);
      setMembers(people.data.data);
      setComments(recent.data.comments);
    } catch { setMessage('Unable to load dashboard'); }
  }
  useEffect(() => { if (user?.role === 'admin') load(); }, [user, page]);
  if (user?.role !== 'admin') return <p>Administrator access required</p>;
  async function perform(action) {
    try { await action(); setMessage('Changes saved'); await load(); }
    catch { setMessage('Action failed'); }
  }
  return <main className="container-narrow" style={{paddingBlock:36}}>
    <h1>Administration</h1><p role="status">{message}</p>
    <h2>Members ({members?.pagination.total})</h2>
    {members?.users.map(person => <p key={person.id} style={{display:'flex',justifyContent:'space-between',paddingBlock:8}}>
      @{person.username}
      {person.role === 'admin' ? 'Administrator' :
        <select aria-label={'Role for '+person.username} value={person.role}
          onChange={e => perform(() => api.patch('/api/users/'+person.id+'/role',{role:e.target.value}))}>
          {['reader','contributor','editor'].map(role => <option key={role}>{role}</option>)}
        </select>}
    </p>)}
    <button className="btn btn-ghost" disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
    <button className="btn btn-ghost" disabled={page>=members?.pagination.totalPages} onClick={()=>setPage(page+1)}>Next</button>
    <h2>Recent comments</h2>
    {comments.map(comment => <section key={comment.id} style={{paddingBlock:16}}>
      <strong>@{comment.author_username}</strong><p>{comment.body}</p>
      <button className="btn btn-ghost" onClick={()=>confirm('Remove this comment?') &&
        perform(()=>api.delete('/api/comments/'+comment.id))}>Remove</button>
    </section>)}
  </main>;
}
