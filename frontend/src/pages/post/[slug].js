import Markdown from 'react-markdown';
import Head from 'next/head';
import { useAuth } from '../../utils/AuthContext';
import ArticleActions from '../../components/ArticleActions';
import Comments from '../../components/Comments';
import Link from 'next/link';

export async function getServerSideProps({params}) {
  const origin = process.env.POST_SERVICE_URL || 'http://localhost:3002';
  const response = await fetch(origin + '/api/posts/' + encodeURIComponent(params.slug),
    {signal:AbortSignal.timeout(5000)});
  if (response.status === 404) return { notFound:true };
  if (!response.ok) throw Error('Article service unavailable');
  const { data } = await response.json();
  return { props:{post:data.post, site:process.env.SITE_URL || 'http://localhost:3000'} };
}

export default function PostPage({post,site}) {
  const {user} = useAuth();
  const date = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';

  const isAuthor = user?.sub === post.authorId || user?.id === post.authorId;

  return (
    <main className="container-narrow reader panel">
      <Head>
        <title>{(post.seo?.metaTitle || post.title) + ' | InkSpace'}</title>
        <meta name="description" content={post.seo?.metaDescription || post.excerpt || post.body.slice(0,155)}/>
        <meta property="og:title" content={post.title}/>
        <meta property="og:type" content="article"/>
        {post.coverImageUrl && <meta property="og:image" content={post.coverImageUrl}/>}
        <link rel="canonical" href={site+'/post/'+post.slug}/>
      </Head>
      <span className="eyebrow">{date} · {post.readingTimeMinutes||1} min read</span>
      <h1>{post.title}</h1>
      {post.excerpt&&<p className="standfirst">{post.excerpt}</p>}
      <div className="row author">
        <Link href={'/u/'+post.authorUsername}>{post.authorName||post.authorUsername}</Link>
        <small>{post.viewCount||0} views</small>
        {isAuthor&&<Link href={'/write?edit='+post._id} className="btn btn-ghost">Edit article</Link>}
      </div>
      {post.coverImageUrl&&<img className="reader-cover" src={post.coverImageUrl} alt={post.title}/>}
      <div className="article-body"><Markdown skipHtml>{post.body}</Markdown></div>
      <div className="tags">{post.tags?.map(tag=><Link key={tag} href={'/tag/'+encodeURIComponent(tag)} className="tag">#{tag}</Link>)}</div>
      <ArticleActions key={post._id} post={post} user={user}/>
      {post.related?.length>0&&<aside className="stack">
        <h2>Related articles</h2>
        {post.related.map(item=><Link key={item._id} href={'/post/'+item.slug}>{item.title}</Link>)}
      </aside>}
      <section id="discussion"><Comments key={post._id} postId={post._id}/></section>
    </main>
  );
}
