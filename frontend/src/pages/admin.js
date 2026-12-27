import { useEffect, useState } from 'react';
import { useAuth } from '../utils/AuthContext';
import api from '../utils/api';

import { Users, MessageCircle, Trash2, ShieldCheck, CircleCheck, Mail } from 'lucide-react';
import { Heading, Empty, Pager, Loading } from '../components/Journal';
import { Avatar } from '../components/Navbar';
import Link from 'next/link';

export default function Admin() {
  const { user,loading } = useAuth();
  const [busy,setBusy] = useState(false);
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
  if (loading) return <Loading/>;
  if (user?.role !== 'admin') return <Empty>Administrator access required.</Empty>;
  async function perform(action){
    setBusy(true);
    try { await action(); setMessage('Changes saved'); await load(); }
    catch { setMessage('Action failed. Try again.'); }
    finally {setBusy(false);}
  }
  return <main className="wrap">
    <Heading label="Workspace" title="Administration">
      <span className="chip"><ShieldCheck/>Administrator</span>
    </Heading>
    {message&&<p role="status" className="alert">{message}</p>}
    <div className="columns admin">
      <section className="panel">
        <div className="panel-title row"><Users/><h2>Members</h2><span className="count">{members?.pagination.total??'—'}</span></div>
        {!members&&!message&&<Loading/>}
        <div className="member labels"><span>Member</span><span>Email status</span><span>Role</span></div>
        {members?.users.map(person=><div key={person.id} className="member">
          <Link className="row" href={'/u/'+person.username}>
            <Avatar name={person.full_name||person.username} src={person.avatar_url}/>
            <div><strong>{person.full_name||person.username}</strong><small>@{person.username}</small></div>
          </Link>
          <span className={person.is_verified?'verified':'pending'}>{person.is_verified?<><CircleCheck/>Verified</>:<><Mail/>Unverified</>}</span>
          {person.role==='admin'?<strong className="role"><ShieldCheck/>Admin</strong>:
            <select aria-label={'Role for '+person.username} value={person.role} disabled={busy}
              onChange={e=>perform(()=>api.patch('/api/users/'+person.id+'/role',{role:e.target.value}))}>
              <option value="reader">Reader</option><option value="contributor">Contributor</option><option value="editor">Editor</option>
            </select>}
        </div>)}
        <Pager page={page} pages={members?.pagination.totalPages} setPage={setPage}/>
      </section>
      <section className="panel">
        <div className="panel-title row"><MessageCircle/><h2>Recent comments</h2></div>
        {members&&!comments.length&&<div className="quiet"><MessageCircle/><strong>No comments yet</strong><p>New comments will appear here for review.</p></div>}
        {comments.map(comment=><div className="moderation" key={comment.id}>
          <strong>@{comment.author_username}</strong><p>{comment.body}</p>
          <button className="danger" disabled={busy} onClick={()=>confirm('Remove this comment?')&&perform(()=>api.delete('/api/comments/'+comment.id))}><Trash2/>Remove</button>
        </div>)}
      </section>
    </div>
  </main>;
}
