export type Org = {
  id: string;
  name: string;
  fullName: string;
  description: string;
  adviser: string;
  president: string;
  office: string;
  facebook: string;
  /**
   * Version stamps (ms) of the group's picture and banner. Absent = none set. The images live in
   * orgs/{id}/images/{pfp|banner}; a phone downloads one again only when its stamp changes.
   */
  pfpV?: number;
  bannerV?: number;
};
/** pfp = square group picture, banner = 3:1 header image on the group's page. */
export type GroupImageKind = 'pfp' | 'banner';
export type Category = 'Announcement' | 'Reminder' | 'Deadline';
export type PostStatus = 'published' | 'scheduled' | 'draft';
export type Announcement = {
  id: string;
  orgId: string;
  title: string;
  body: string;
  category: Category;
  eventId?: string;
  pinned: boolean;
  status: PostStatus;
  createdAt: string; // ISO
  publishAt?: string; // ISO, only for scheduled
  notified?: boolean; // scheduled posts: followers were pushed once it went live
};
export type EventTag = 'none' | 'cancelled' | 'postponed';
export type Audience = 'All students' | 'Members';
export type EventItem = {
  id: string;
  orgId: string;
  title: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:mm
  end?: string; // HH:mm
  venue: string;
  audience: Audience;
  body: string;
  status: 'published' | 'draft';
  tag: EventTag;
  createdAt: string;
  announcementId?: string;
};
export type Officer = { email: string; orgId: string };
/** School-level account. Made by hand in the Firebase Console: admins/{uid}. */
export type Admin = { email: string; uid: string };
/** officers/{uid} as the admin screens see it. `active: false` = access switched off. */
export type OfficerRecord = { uid: string; email: string; orgId: string; active: boolean };
export type Data = { orgs: Org[]; announcements: Announcement[]; events: EventItem[] };
