import Link from 'next/link';
import {Bookmark,Clock3,Eye,MessageCircle} from 'lucide-react';
import {Avatar} from './Navbar';

export default function PostCard({post,saved,onSave}){
  const date=post.publishedAt&&new Date(post.publishedAt).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
  const author=post.authorName || post.authorUsername;
  const url='/post/'+post.slug;
  return <article className="story panel">
    <div className="story-info">
      <div className="byline row">
        {author&&<Link className="row" href={'/u/'+post.authorUsername}><Avatar name={author}/>{author}</Link>}
        {date&&<time>{date}</time>}
      </div>
      <h2><Link href={url}>{post.title}</Link></h2>
      {post.excerpt&&<p>{post.excerpt}</p>}
      {!!post.tags?.length&&<div className="tags">{post.tags.slice(0,4).map(tag=><Link key={tag} className="tag" href={'/tag/'+encodeURIComponent(tag)}>#{tag}</Link>)}</div>}
      <div className="meta row">
        <span><Clock3/>{post.readingTimeMinutes||1} min read</span>
        <span><Eye/>{post.viewCount||0}<i>{post.viewCount===1?'view':'views'}</i></span>
        <Link href={url+'#discussion'} aria-label="Comments"><MessageCircle/>{post.commentCount||0}</Link>
        {onSave&&<button className="icon" aria-pressed={saved} aria-label={saved?'Remove bookmark':'Save article'} onClick={onSave}><Bookmark fill={saved?'currentColor':'none'}/></button>}
      </div>
    </div>
    {post.coverImageUrl&&<Link className="cover" href={url} aria-label={'Read '+post.title}>
      <img src={post.coverImageUrl} alt=""/><img loading="lazy" src={post.coverImageUrl} alt=""/>
    </Link>}
  </article>;
}
