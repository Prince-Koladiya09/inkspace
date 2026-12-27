import { useState, useEffect } from 'react';
import PostCard from '../components/PostCard';
import api from '../utils/api';
import { useAuth } from '../utils/AuthContext';

import {Bookmark, History, Heart, Bell} from 'lucide-react';
import { Heading, Empty, Loading } from '../components/Journal';
const tabs={bookmark:['Saved',Bookmark],read:['History',History],like:['Liked',Heart],follow:['Notifications',Bell]};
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
  const Icon=tabs[tab][1];
  return <main className="container-narrow">
    <Heading label="Personal collection" title="My library"/>
    <div className="tabs">
      {Object.entries(tabs).map(([key,[label,Symbol]])=>
        <button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}><Symbol/>{label}</button>)}
    </div>
    {tab==='follow'&&posts.length>0&&<p>{posts.filter(p=>p.unread).length} new articles from authors you follow</p>}
    {message==='Loading...'?<Loading/>:(!user||message)&&<Empty icon={Icon}>{user?message:'Sign in to see your library.'}</Empty>}
    <div className="stack">{posts.map(post=><div key={post._id}>{post.unread&&<span className="chip">New from @{post.authorUsername}</span>}<PostCard post={post}/></div>)}</div>
  </main>;
}
