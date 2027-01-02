export type Role = 'user' | 'moderator' | 'admin';

export interface Member {
  id: string;
  name: string;
  role: Role;
  verified: boolean;
  homeCity: string;
}

export interface User extends Member {
  email: string;
  phone: string;
  bio: string;
  joinedAt: string;
  suspendedUntil: string | null;
  suspendReason: string;
  /** Null until the person has chosen one. */
  language: string | null;
}

/** How a verification code was sent. `console` happens only on a local computer. */
export type Delivery = 'email' | 'console' | 'failed';

export interface City {
  name: string;
  state: string;
}

export interface RouteInfo {
  id: string;
  from: string;
  to: string;
  distanceKm: number;
  durationMin: number;
  fareFrom: number | null;
  buses: number;
}

export type BusKind = 'sleeper' | 'seater' | 'semi';

export interface Trip {
  id: string;
  routeId: string;
  from: string;
  to: string;
  distanceKm: number;
  date: string;
  departureAt: string;
  arrivalAt: string;
  durationMin: number;
  fare: number;
  status: 'scheduled' | 'delayed' | 'cancelled';
  delayMinutes: number;
  note: string;
  bus: { operator: string; number: string; kind: BusKind; ac: boolean; amenities: string[] };
  seatsTotal: number;
  seatsLeft: number;
}

export interface Seat {
  id: string;
  deck: 'lower' | 'upper';
  row: number;
  col: number;
  position: 'single' | 'window' | 'aisle';
  price: number;
  taken: boolean;
  takenBy?: 'female';
}

export interface Stop {
  name: string;
  time: string | null;
}

export interface TripDetails extends Trip {
  seats: Seat[];
  boarding: Stop[];
  dropping: Stop[];
}

export interface Passenger {
  seat: string;
  name: string;
  age: number | null;
  gender: '' | 'male' | 'female' | 'other';
  price?: number;
}

export interface Booking {
  id: string;
  reference: string;
  state: 'pending' | 'upcoming' | 'completed' | 'cancelled' | 'expired';
  trip: Trip;
  passengers: Passenger[];
  boarding: Stop;
  dropping: Stop;
  contact: { email: string; phone: string };
  fare: number;
  tax: number;
  total: number;
  holdUntil?: string;
  payment?: { method: string; reference: string; paidAt: string };
  refund: number;
  cancelReason?: string;
  cancelledAt?: string;
  refundNow: { percent: number; amount: number } | null;
  createdAt: string;
}

export type BoardCategory = 'routes' | 'destinations' | 'advice';
export type PostKind = 'story' | 'tip' | 'photo' | 'question';
export type ContentStatus = 'published' | 'pending' | 'hidden' | 'removed' | 'deleted';

export interface Board {
  slug: string;
  name: string;
  description: string;
  category: BoardCategory;
  posts: number;
  replies: number;
  lastPostAt: string | null;
}

export interface Post {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  photos: string[];
  photoCredit?: { author: string; license: string; licenseUrl: string; source: string };
  from: string;
  to: string;
  board: { slug: string; name: string; category: BoardCategory } | null;
  author: Member;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  popular: boolean;
  featured: boolean;
  liked: boolean;
  mine: boolean;
  status: ContentStatus;
  moderationReason?: string;
  shareVisits?: number;
  createdAt: string;
  editedAt?: string;
}

export interface Comment {
  id: string;
  visible: boolean;
  status: ContentStatus;
  body: string;
  author: Member | null;
  likeCount: number;
  liked: boolean;
  mine: boolean;
  createdAt: string;
  editedAt?: string;
  replies: Comment[];
}

export interface Page<T> {
  page: number;
  total: number;
  hasMore: boolean;
  items: T[];
}

export interface Highlights {
  trending: Post[];
  featured: Post[];
  contributors: { author: Member; posts: number; points: number }[];
  posts: number;
  members: number;
}

export interface Profile extends Member {
  bio: string;
  joinedAt: string;
  stats: { posts: number; comments: number; likesGiven: number; likesReceived: number };
  badges: string[];
}

export type Activity =
  | { type: 'post'; at: string; post: Post }
  | {
      type: 'comment';
      at: string;
      body: string;
      status: ContentStatus;
      moderationReason?: string;
      target: { id: string; title: string };
    }
  | {
      type: 'like';
      at: string;
      liked: 'post' | 'comment';
      target: { id: string; title: string; author?: string };
    };
