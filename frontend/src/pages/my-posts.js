import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { postsApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';
import Link from 'next/link';

import {Eye, Heart, Bookmark, Users, MessageCircle, Trash2, PenLine, Plus} from 'lucide-react';
import {Heading, Pager, Empty, Loading} from '../components/Journal';

export default function MyPosts() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [posts, setPosts]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter]   = useState('all');
  const [page,setPage] = useState(1);
  const [pages,setPages] = useState(1);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const params = filter !== 'all' ? { status: filter } : {};
    postsApi.my({...params,page})
      .then(({ data }) => { setPages(data.data.pagination.totalPages); setPosts(data.data.posts); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user, filter, page]);

  async function handleDelete(id) {
    if (!confirm('Delete this post permanently?')) return;
    setDeleting(id);
    try {
      await postsApi.delete(id);
      setPosts(p => p.filter(post => post._id !== id));
    } catch (e) { console.error(e); }
    finally { setDeleting(null); }
  }

  async function handlePublish(id) {
    try {
      await postsApi.publish(id);
      setPosts(p => p.map(post => post._id === id ? { ...post, status: 'published' } : post));
    } catch (e) { console.error(e); }
  }

  if(authLoading||!user)return null;
  const visible=posts.filter(post=>filter==='all'||post.status===filter);
  return <main className="container manager">
    <Heading title="My articles" label="Writer’s desk">
      <Link href="/write" className="btn btn-primary"><Plus/>New article</Link>
    </Heading>
    <div className="tabs">
      {['all','published','draft','archived'].map(s=><button key={s} aria-pressed={filter===s}
        onClick={()=>{setPage(1);setFilter(s);}}>{s==='all'?'All articles':s==='draft'?'Drafts':s[0].toUpperCase()+s.slice(1)}</button>)}
    </div>
    {loading?<Loading/>:!visible.length?<Empty>No articles in this view.</Empty>:
      <div className="panel">{visible.map(post=>{
        const edit='/write?edit='+post._id;
        const live=post.status==='published';
        return <div key={post._id} className="managed">
          <section>
            <div className="row"><span className={'chip '+post.status}>{post.status}</span>
              <small>{post.scheduledAt?'Scheduled '+new Date(post.scheduledAt).toLocaleString():'Updated '+new Date(post.updatedAt).toLocaleDateString()}</small></div>
            <h2><Link href={live?'/post/'+post.slug:edit}>{post.title}</Link></h2>
            <div className="meta row">
              <span><Eye/>{post.viewCount||0} views</span><span><Users/>{post.metrics?.read||0} readers</span>
              <span><Heart/>{post.metrics?.like||0} likes</span><span><Bookmark/>{post.metrics?.bookmark||0} saves</span>
              <span><MessageCircle/>{post.commentCount||0} comments</span>
            </div>
          </section>
          <div className="row">
            {post.status==='draft'&&<button className="btn btn-primary" onClick={()=>handlePublish(post._id)}>Publish</button>}
            {live&&<Link href={'/post/'+post.slug} className="btn btn-ghost">View</Link>}
            <Link href={edit} className="btn btn-ghost"><PenLine/>Edit</Link>
            <button aria-label={'Delete '+post.title} className="icon danger" disabled={deleting===post._id} onClick={()=>handleDelete(post._id)}><Trash2/></button>
          </div>
        </div>;
      })}</div>}
    <Pager page={page} pages={pages} setPage={setPage}/>
  </main>;
}
