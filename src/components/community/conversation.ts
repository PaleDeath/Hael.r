import type { Comment, Post } from '../../types/community';

export interface Feed {
  order: 'new' | 'talked' | 'top';
  topic: string;
}

export const starters = [
  'What’s one small thing you look forward to?',
  'What helps you settle in after a long day?',
  'Which song have you had on repeat lately?',
  'Where do you go when you need a little quiet?',
  'What’s a question you wish friends asked more often?',
];

export function cleanTopic(input: string) {
  return input.trim().replace(/^#+/, '').trim().toLowerCase();
}

export function topicsFrom(input: string) {
  return [...new Set(input.split(',').map(cleanTopic).filter(Boolean))];
}

export function visiblePost(post: Post) {
  return !post.deleted && post.moderationStatus !== 'removed';
}

// Counts can change while paging. Keep the first appearance and any local vote.
export function appendPage(posts: Post[], page: Post[]) {
  const seen = new Set(posts.map((p) => p.id));
  const next = [...posts];
  for (const post of page) {
    if (seen.has(post.id) || !visiblePost(post)) continue;
    seen.add(post.id);
    next.push(post);
  }
  return next;
}

// Keep a reply readable even if the parent has been taken down.
export function conversations(comments: Comment[]) {
  const heads = new Map<string, Comment[]>();
  for (const c of comments) if (!c.parentCommentId) heads.set(c.id, []);
  const threads: { head: Comment; replies: Comment[] }[] = [];
  for (const c of comments) {
    const parent = c.parentCommentId && heads.get(c.parentCommentId);
    if (parent) parent.push(c);
    else threads.push({ head: c, replies: heads.get(c.id) ?? [] });
  }
  return threads;
}

export function replyCount(count: number) {
  return count === 1 ? '1 reply' : `${count} replies`;
}

/** Timestamps from Firestore can also be pending until the server fills them in. */
export function ago(saved: unknown): string {
  const stamp = saved as { toDate?: () => Date; seconds?: number } | Date | null | undefined;
  const date = stamp instanceof Date ? stamp : stamp?.toDate?.() ?? new Date((stamp?.seconds ?? Date.now() / 1000) * 1000);
  const minutes = Math.max(0, (Date.now() - date.getTime()) / 6e4);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${Math.floor(minutes)} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / (60 * 24));
  if (days < 30) return days === 1 ? 'yesterday' : `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
