import Markdown from 'react-markdown';
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import { postsApi } from '../../utils/api';
import { useAuth } from '../../utils/AuthContext';
import ArticleActions from '../../components/ArticleActions';
import Comments from '../../components/Comments';
import Link from 'next/link';

export default function PostPage() {
  const router = useRouter();
  const { slug } = router.query;
  const { user } = useAuth();
  const [post, setPost]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);

  useEffect(() => {
    if (!slug) return;
    postsApi.get(slug)
      .then(({ data }) => setPost(data.data.post))
      .catch(() => setError('Article not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return (
    <div className="container-narrow" style={{ paddingTop: '3rem' }}>
      <div className="skeleton" style={{ height: '16px', width: '100px', marginBottom: '1.5rem' }} />
      <div className="skeleton" style={{ height: '40px', width: '90%', marginBottom: '1rem' }} />
      <div className="skeleton" style={{ height: '16px', width: '60%', marginBottom: '2rem' }} />
      {[1,2,3,4,5].map(i => (
        <div key={i} className="skeleton" style={{ height: '14px', width: `${75 + Math.random()*25}%`, marginBottom: '0.75rem' }} />
      ))}
    </div>
  );

  if (error) return (
    <div className="container-narrow" style={{ paddingTop: '3rem', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-2)', marginBottom: '1.5rem' }}>{error}</p>
      <Link href="/" className="btn btn-ghost">← Back home</Link>
    </div>
  );

  if (!post) return null;

  const date = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';

  const isAuthor = user?.sub === post.authorId || user?.id === post.authorId;

  return (
    <div className="container-narrow" style={{ paddingTop: '2.5rem' }}>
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
