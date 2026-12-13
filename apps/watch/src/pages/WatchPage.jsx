import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Calendar, Send, Trash2, Play } from 'lucide-react';
import {
  fetchVideoById,
  fetchPublishedVideos,
  fetchComments,
  addComment,
  removeComment,
  incrementVideoViews,
  getEmbedUrl,
} from '../services/channelService';
import { formatDate, formatDuration } from '@shared/firebase';
import { useAuth } from '../context/AuthContext';

export default function WatchPage() {
  const { videoId } = useParams();
  const { user, member } = useAuth();
  const [video, setVideo] = useState(null);
  const [upNext, setUpNext] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      fetchVideoById(videoId),
      fetchPublishedVideos(),
      fetchComments(videoId).catch(() => []),
    ])
      .then(([vid, allVids, vidsComments]) => {
        if (!active) return;
        setVideo(vid);
        setUpNext(allVids.filter((v) => v.id !== videoId).slice(0, 12));
        setComments(vidsComments);
        if (vid) incrementVideoViews(videoId);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [videoId]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !user) return;
    setPosting(true);
    try {
      const created = await addComment({ videoId, text: commentText, user });
      setComments((prev) => [created, ...prev]);
      setCommentText('');
    } catch (err) {
      console.error('Failed to post comment:', err);
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await removeComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-neutral-900" />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h2 className="text-xl font-semibold text-white">Video not found</h2>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Videos
        </Link>
      </div>
    );
  }

  const embedUrl = getEmbedUrl(video.videoUrl);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-black aspect-video">
            {embedUrl ? (
              <iframe
                src={embedUrl}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            ) : (
              <video
                src={video.videoUrl}
                poster={video.thumbnailUrl}
                controls
                playsInline
                className="h-full w-full"
              />
            )}
          </div>

          <h1 className="mt-5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {video.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
            {video.category && (
              <span className="rounded-full bg-neutral-900 px-3 py-1 text-neutral-200 border border-neutral-800">
                {video.category}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {video.views || 0} views
            </span>
            {video.createdAt && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(video.createdAt)}
              </span>
            )}
          </div>

          {video.description && (
            <div className="mt-5 rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 text-sm leading-relaxed text-neutral-300 whitespace-pre-wrap">
              {video.description}
            </div>
          )}

          {video.tags?.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {video.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-xs text-neutral-400 hover:text-neutral-200"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Comments */}
          <section className="mt-10 border-t border-neutral-800 pt-8">
            <h2 className="text-base font-semibold text-white">
              Comments ({comments.length})
            </h2>

            <form onSubmit={handleAddComment} className="mt-4 flex gap-3">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3.5 py-2 text-sm text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
              />
              <button
                type="submit"
                disabled={posting || !commentText.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-40 transition"
              >
                <Send className="h-3.5 w-3.5" />
                Post
              </button>
            </form>

            <div className="mt-6 space-y-4">
              {comments.map((comment) => {
                const canDelete =
                  comment.authorId === user?.uid || member?.role === 'admin';
                return (
                  <div
                    key={comment.id}
                    className="flex items-start gap-3 rounded-xl border border-neutral-900 bg-neutral-900/30 p-3.5"
                  >
                    {comment.authorPhoto ? (
                      <img
                        src={comment.authorPhoto}
                        alt={comment.authorName}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-xs font-medium text-neutral-300">
                        {(comment.authorName || 'M')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-neutral-200">
                          {comment.authorName}
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          {formatDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-neutral-300">{comment.text}</p>
                    </div>
                    {canDelete && (
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-neutral-600 hover:text-red-400 transition"
                        title="Delete comment"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Up Next Sidebar */}
        <aside className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
            Up Next
          </h2>
          {upNext.length === 0 ? (
            <p className="text-xs text-neutral-500">No more videos right now.</p>
          ) : (
            upNext.map((item) => (
              <Link
                key={item.id}
                to={`/watch/${item.id}`}
                className="group flex gap-3 rounded-xl p-1.5 hover:bg-neutral-900 transition"
              >
                <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-lg bg-neutral-900 border border-neutral-800">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-neutral-700">
                      <Play className="h-5 w-5" />
                    </div>
                  )}
                  {item.duration && (
                    <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-medium text-white">
                      {formatDuration(item.duration)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <h3 className="line-clamp-2 text-xs font-medium text-neutral-200 group-hover:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {item.category || 'Channel'}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {item.views || 0} views
                  </p>
                </div>
              </Link>
            ))
          )}
        </aside>
      </div>
    </div>
  );
}
