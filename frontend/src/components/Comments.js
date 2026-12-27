import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { commentsApi } from '../utils/api';
import { useAuth } from '../utils/AuthContext';

function CommentItem({ comment, postId, onRefresh }) {
  const { user } = useAuth();
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);

  const date = new Date(comment.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });

  async function submitReply() {
    if (!replyText.trim()) return;
    setLoading(true);
    try {
      await commentsApi.create({ postId, parentId: comment.id, body: replyText });
      setReplyText('');
      setReplying(false);
      onRefresh();
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function handleLike() {
    if (!user) return;
    try { await commentsApi.like(comment.id); onRefresh(); }
    catch (e) { console.error(e); }
  }

  async function handleDelete() {
    if (!confirm('Delete this comment?')) return;
    try { await commentsApi.delete(comment.id); onRefresh(); }
    catch (e) { console.error(e); }
  }

  const isAuthor = user?.sub === comment.author_id || user?.id === comment.author_id;

  return (
    <div style={{ marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <div style={{
          width: '30px', height: '30px', borderRadius: '50%', flexShrink: 0,
          background: 'var(--bg-3)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-2)',
        }}>
          {(comment.author_name || comment.author_username || 'U')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{comment.author_username}</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>{date}</span>
            {comment.is_edited && <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>(edited)</span>}
          </div>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.65, color: 'var(--text)', marginBottom: '0.5rem' }}>
            {comment.body}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button
              onClick={handleLike}
              style={{ background: 'none', color: 'var(--text-3)', fontSize: '0.8rem', padding: 0, borderRadius: 0 }}
            >
              <Heart size={15}/> {comment.like_count || 0}
            </button>
            {user && !comment.parent_id && (
              <button
                onClick={() => setReplying(!replying)}
                style={{ background: 'none', color: 'var(--text-3)', fontSize: '0.8rem', padding: 0, borderRadius: 0 }}
              >
                Reply
              </button>
            )}
            {isAuthor && (
              <button
                onClick={handleDelete}
                style={{ background: 'none', color: 'var(--danger)', fontSize: '0.8rem', padding: 0, borderRadius: 0 }}
              >
                Delete
              </button>
            )}
          </div>

          {replying && (
            <div style={{ marginTop: '0.75rem' }}>
              <textarea
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                rows={2}
                style={{ marginBottom: '0.5rem', fontSize: '0.875rem' }}
              />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={submitReply} disabled={loading} className="btn btn-primary" style={{ padding: '0.4rem 0.85rem' }}>
                  {loading ? 'Posting...' : 'Post reply'}
                </button>
                <button onClick={() => setReplying(false)} className="btn btn-ghost" style={{ padding: '0.4rem 0.85rem' }}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Replies */}
          {comment.replies?.length > 0 && (
            <div style={{ marginTop: '1rem', paddingLeft: '1rem', borderLeft: '2px solid var(--border)' }}>
              {comment.replies.map(reply => (
                <CommentItem key={reply.id} comment={reply} postId={postId} onRefresh={onRefresh} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Comments({ postId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);

  async function fetchComments() {
    try {
      const { data } = await commentsApi.get(postId);
      setComments(data.data.comments);
    } catch (e) { console.error(e); }
  }

  useEffect(() => { fetchComments(); }, [postId]);

  async function submitComment() {
    if (!body.trim()) return;
    setLoading(true);
    try {
      await commentsApi.create({ postId, body });
      setBody('');
      fetchComments();
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  return (
    <div style={{ marginTop: '3rem' }}>
      <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.5rem' }}>
        Comments ({comments.length})
      </h3>

      {user ? (
        <div style={{ marginBottom: '2rem' }}>
          <textarea
            value={body}
            onChange={e => setBody(e.target.value)}
            placeholder="Share your thoughts..."
            rows={3}
            style={{ marginBottom: '0.75rem' }}
          />
          <button onClick={submitComment} disabled={loading || !body.trim()} className="btn btn-primary">
            {loading ? 'Posting...' : 'Post comment'}
          </button>
        </div>
      ) : (
        <p style={{ fontSize: '0.875rem', color: 'var(--text-2)', marginBottom: '2rem' }}>
          <a href="/login" style={{ color: 'var(--text)', fontWeight: 600 }}>Sign in</a> to leave a comment.
        </p>
      )}

      {comments.length === 0 ? (
        <p style={{ color: 'var(--text-3)', fontSize: '0.9rem' }}>No comments yet. Be the first!</p>
      ) : (
        comments.map(c => (
          <CommentItem key={c.id} comment={c} postId={postId} onRefresh={fetchComments} />
        ))
      )}
    </div>
  );
}
