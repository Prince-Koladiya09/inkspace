import {useState,useEffect} from 'react';
import {useRouter} from 'next/router';
import Link from 'next/link';
import {Search, Settings} from 'lucide-react';
import {Heading,Empty,Pager,Loading} from './Journal';
import {Avatar} from './Navbar';
import PostCard from './PostCard';
import api,{postsApi,searchApi} from '../utils/api';
import {useAuth} from '../utils/AuthContext';

export default function Collection({kind}){
  const router=useRouter();
  const {user}=useAuth();
  const {q,tags,tag,username}=router.query;
  const [data,setData]=useState(null);
  const [profile,setProfile]=useState(null);
  const [error,setError]=useState('');
  const page=Math.max(1,Number(router.query.page)||1);
  const find=kind==='search';
  useEffect(()=>{
    if(!router.isReady)return;
    let live=true;
    async function load(){
      setData(null);
      setError('');
      if(username){
        const {data}=await api.get('/api/users/'+encodeURIComponent(username)+'/profile');
        if(live)setProfile(data.data.user);
      }
      const response=find?await searchApi.search({q,tags,page}):await postsApi.list({tag,author:username,page});
      const result=response.data.data;
      if(live)setData(find?{posts:result.hits,pagination:result}:result);
    }
    load().catch(()=>{if(live)setError(username?'Could not open this profile.':'Could not load articles.');});
    return ()=>{live=false;};
  },[page,find,username,q,tags,tag,router.isReady]);
  return <main className="container-narrow">
    {profile&&<div className="profile panel">
      <Avatar name={profile.full_name||username} src={profile.avatar_url}/>
      <div><h1>{profile.full_name||username}</h1>
        <small>@{username} · Joined {new Date(profile.created_at).toLocaleDateString('en-US',{month:'long',year:'numeric'})}</small>
        {profile.bio&&<p>{profile.bio}</p>}</div>
      {user?.id===profile.id&&<Link href="/settings" className="btn btn-ghost"><Settings/>Edit profile</Link>}
    </div>}
    {find?<><Heading label="Explore" title="Search articles"/>
      <form className="row searchbar" onSubmit={e=>{e.preventDefault();router.push({pathname:'/search',query:{q:e.target.q.value.trim()}});}}>
        <input type="search" defaultValue={q||''} key={q} name="q" aria-label="Search query" placeholder="Title, keyword or topic"/>
        <button className="btn btn-primary"><Search/>Search</button>
      </form></>:tag&&<Heading label="Topic" title={'#'+tag}/>}
    {error?<Empty>{error}</Empty>:!data?<Loading/>:<>
      <h2 className="subhead">{find?'Results':'Published articles'} <span className="count">{data.pagination.total}</span></h2>
      <div className="stories">{data.posts.map(post=><PostCard key={post._id||post.postId} post={post}/>)}</div>
      {!data.posts.length&&<Empty>{find?'No matches. Try another search.':'No published articles yet.'}</Empty>}
      <Pager page={page} pages={data.pagination.totalPages} setPage={page=>router.push({pathname:router.pathname,query:{...router.query,page}})}/>
    </>}
  </main>;
}
