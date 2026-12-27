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
    <div className="container-narrow" style={{ paddingTop: '2.5rem' }}>
      <Head>
        <title>{(post.seo?.metaTitle || post.title) + ' | InkSpace'}</title>
        <meta name="description" content={post.seo?.metaDescription || post.excerpt || post.body.slice(0,155)}/>
        <meta property="og:title" content={post.title}/>
        <meta property="og:type" content="article"/>
        {post.coverImageUrl && <meta property="og:image" content={post.coverImageUrl}/>}
        <link rel="canonical" href={site+'/post/'+post.slug}/>
      </Head>
      {/* Tags */}
      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {post.tags?.map(tag => (
          <Link key={tag} href={`/tag/${tag}`} className="tag">{tag}</Link>
        ))}
      </div>

      {/* Title */}
      <h1 style={{
        fontSize: 'clamp(1.6rem, 4vw, 2.2rem)',
        fontWeight: 800,
        lineHeight: 1.25,
        letterSpacing: '-0.025em',
        marginBottom: '1rem',
      }}>
        {post.title}
      </h1>

      {/* Excerpt */}
      {post.excerpt && (
        <p style={{ fontSize: '1.1rem', color: 'var(--text-2)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
          {post.excerpt}
        </p>
      )}

      {/* Meta */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '1rem',
        paddingBottom: '1.5rem',
        borderBottom: '1px solid var(--border)',
        marginBottom: '2rem',
        flexWrap: 'wrap',
      }}>
        <Link href={`/u/${post.authorUsername}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'var(--bg-3)', border: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)',
          }}>
            {(post.authorName || post.authorUsername || 'U')[0].toUpperCase()}
          </div>
          <div>
            <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>{post.authorName || post.authorUsername}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>@{post.authorUsername}</div>
          </div>
        </Link>
        <div style={{ color: 'var(--text-3)', fontSize: '0.85rem', marginLeft: 'auto', display: 'flex', gap: '1rem' }}>
          {date && <span>{date}</span>}
          <span>{post.readingTimeMinutes || 1} min read</span>
          <span>{post.viewCount || 0} views</span>
        </div>

        {isAuthor && (
          <Link href={`/write?edit=${post._id}`} className="btn btn-ghost" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
            Edit
          </Link>
        )}
      </div>

      <ArticleActions key={post._id} post={post} user={user}/>
      {/* Cover image */}
      {post.coverImageUrl && (
        <div style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: '2.5rem' }}>
          <img src={post.coverImageUrl} alt={post.title} style={{ width: '100%', maxHeight: '400px', objectFit: 'cover' }} />
        </div>
      )}

      {/* Body */}
      <div className="article-body"><Markdown skipHtml>{post.body}</Markdown></div>

      <hr className="divider" />

      {post.related?.length > 0 && <aside style={{marginBlock:32}}>
        <h2>Related articles</h2>
        {post.related.map(item=><p key={item._id}><Link href={'/post/'+item.slug}>{item.title}</Link></p>)}
      </aside>}
      {/* Comments section */}
      <Comments postId={post._id} />
    </div>
  );
}
