import { useState, useEffect } from 'react';
import PostCard from '../components/PostCard';
import api from '../utils/api';
import { useAuth } from '../utils/AuthContext';

const tabs = {bookmark:'Saved', read:'History', like:'Liked', follow:'Notifications'};
export default function Library() {
  const { user } = useAuth();
  const [tab, setTab] = useState('bookmark');
  const [posts,setPosts] = useState([]);
  const [message,setMessage] = useState('');
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setPosts([]);
    setMessage('Loading...');
    api.get('/api/library/feed/'+tab).then(({data}) => {
      if (cancelled) return;
      setPosts(data.posts);
      setMessage(data.posts.length ? '' : 'Nothing here yet.');
    }).catch(()=>{ if (!cancelled) setMessage('Unable to load your library.'); });
    return () => { cancelled = true; };
  }, [user, tab]);
  if (!user) return <p>Sign in to see your library.</p>;
  return <main className="container-narrow" style={{paddingBlock:40}}>
    <h1>Library</h1>
    <nav style={{display:'flex',flexWrap:'wrap',gap:8,marginBlock:20}}>
      {Object.entries(tabs).map(([key,label]) =>
        <button key={key} className={'btn '+(tab===key?'btn-primary':'btn-ghost')}
          onClick={()=>setTab(key)}>{label}</button>)}
    </nav>
    {tab==='follow' && <h2>{posts.filter(p=>p.unread).length} new articles from authors you follow</h2>}
    <p role="status">{message}</p>
    {posts.map(post=><section key={post._id}>
      {post.unread && <strong>New from @{post.authorUsername}</strong>}
      <PostCard post={post}/>
    </section>)}
  </main>;
}
