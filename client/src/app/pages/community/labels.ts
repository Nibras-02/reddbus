import { BoardCategory, ContentStatus, PostKind } from '../../core/models';
import { IconName } from '../../shared/icons';

export const KINDS: Record<PostKind, { name: string; icon: IconName }> = {
  story: { name: 'Journey story', icon: 'book-open' },
  tip: { name: 'Travel tip', icon: 'lightbulb' },
  photo: { name: 'Photos', icon: 'camera' },
  question: { name: 'Question', icon: 'circle-question-mark' },
};

export const TOPICS: { id: BoardCategory; name: string; icon: IconName }[] = [
  { id: 'routes', name: 'Routes', icon: 'route' },
  { id: 'destinations', name: 'Destinations', icon: 'mountain' },
  { id: 'advice', name: 'Travel advice', icon: 'lightbulb' },
];

export const STATUS_TEXT: Record<ContentStatus, string> = {
  published: '',
  pending: 'Waiting for a moderator. Only you can see it now.',
  hidden: 'Hidden while a moderator looks at it.',
  removed: 'Removed by a moderator.',
  deleted: '',
};

export const BADGES: Record<string, { name: string; hint: string; icon: IconName }> = {
  storyteller: { name: 'Storyteller', hint: 'Published a post', icon: 'book-open' },
  'well-liked': { name: 'Well liked', hint: 'Received 10 likes', icon: 'heart' },
  helper: { name: 'Helper', hint: 'Wrote 5 comments', icon: 'message-circle' },
  popular: { name: 'Popular writer', hint: 'Has a popular post', icon: 'flame' },
};
