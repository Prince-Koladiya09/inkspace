import {useEffect,useState} from 'react';
import Link from 'next/link';
import {LayoutGrid,List,ArrowUpRight,Bookmark,PenLine,ArrowRight,Feather} from 'lucide-react';
import api,{postsApi,tagsApi} from '../utils/api';
import {useAuth} from '../utils/AuthContext';
import {canWrite} from '../components/Navbar';
import PostCard from '../components/PostCard';
import {Empty,Loading,Pager} from '../components/Journal';

export default function Home(){
  const {user}=useAuth();
  const [page,setPage]=useState(1);
  const [feed,setFeed]=useState(null);
  const [tags,setTags]=useState([]);
  const [saved,setSaved]=useState([]);
  const [grid,setGrid]=useState(false);
  const [message,setMessage]=useState('');
  const [date,setDate]=useState('');
  useEffect(()=>{
    setDate(new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}));
    setGrid(localStorage.getItem('feed')==='grid');
    tagsApi.list().then(r=>setTags(r.data.data.tags.slice(0,10))).catch(()=>{});
  },[]);
  useEffect(()=>{
    let active=true;
    setFeed(null);
    postsApi.list({page,limit:10}).then(r=>{if(active)setFeed(r.data.data);})
      .catch(()=>{if(active)setMessage('Could not load the journal. Refresh to retry.');});
    return ()=>{active=false;};
  },[page]);
  useEffect(()=>{
    let active=true;
    setSaved([]);
    if(user)api.get('/api/library/feed/bookmark').then(r=>{if(active)setSaved(r.data.posts);}).catch(()=>setMessage('Could not load saved articles.'));
    return ()=>{active=false;};
  },[user]);
  async function bookmark(post,active){
    try{
      await api.put('/api/library/'+post._id+'/bookmark',{active});
      setSaved(old=>[...(active?[post]:[]),...old.filter(item=>item._id!==post._id)]);
      setMessage('');
    }catch{setMessage('Could not update your reading list.');}
  }
  const writer=canWrite(user);
  return <main className="wrap home">
    <section className="panorama">
      <div className="eyebrow">{date}</div>
      <h1>The <em>Journal</em><b>.</b></h1>
      <p>Ideas, stories, and perspectives from the InkSpace community.</p>
    </section>
    <div className="columns">
      <section>
        <div className="feed-head row">
          <h2>Latest articles</h2>
          <div className="switch row">{[List,LayoutGrid].map((Icon,i)=>
            <button key={i} aria-label={i?'Grid view':'List view'} aria-pressed={grid===!!i}
              onClick={()=>{setGrid(!!i);localStorage.setItem('feed',i?'grid':'list');}}><Icon/></button>)}</div>
        </div>
        {message&&<p role="alert">{message}</p>}
        {!feed&&!message&&<Loading/>}
        {feed&&!feed.posts.length&&<Empty>No articles have been published yet.</Empty>}
        <div className={grid?'stories grid':'stories'}>
          {feed?.posts.map(post=>{
            const marked=saved.some(p=>p._id===post._id);
            return <PostCard key={post._id} post={post} saved={marked} onSave={user?()=>bookmark(post,!marked):null}/>;
          })}
        </div>
        <Pager page={page} pages={feed?.pagination.totalPages} setPage={setPage}/>
      </section>
      <aside className="rail">
        <div className="promo">
          <Feather/>
          <h2>{writer?'Write for InkSpace':user?'Find your next read':'Join InkSpace'}</h2>
          <p>{writer?'Share your ideas with the community.':user?'Explore the stories in our archive.':'Save stories and follow your favorite writers.'}</p>
          <Link className="btn" href={writer?'/write':user?'/search':'/register'}>
            {writer?'Start writing':user?'Explore articles':'Create account'}<ArrowUpRight/>
          </Link>
        </div>
        {tags.length>0&&<div className="panel block"><h3>Popular topics</h3><div className="tags">{tags.map(({tag,count})=>
          <Link href={'/tag/'+encodeURIComponent(tag)} key={tag} className="tag">#{tag} · {count}</Link>)}</div></div>}
        {user&&<div className="panel block reading"><Link className="row" href="/library"><Bookmark/><h3>Reading list</h3><ArrowRight/></Link>
          {saved.length?saved.slice(0,3).map(p=><Link key={p._id} href={'/post/'+p.slug}>{p.title}</Link>):<p>Bookmark an article to read it later.</p>}
        </div>}
      </aside>
    </div>
  </main>;
}
