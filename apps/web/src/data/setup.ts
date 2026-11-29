/**
 * Setup guides (PLAN.md §11). Expected behaviour from the plan. Every guide is
 * marked unverified until it has been tested on real devices (Phase 6).
 */
export interface Guide {
  slug: 'google' | 'apple' | 'outlook' | 'other';
  title: string;
  summary: string;
  steps: string[];
  /** Things people get wrong, or the app does differently. */
  notes: string[];
}

export const GUIDES: Guide[] = [
  {
    slug: 'google',
    title: 'Google Calendar',
    summary:
      'Subscribe on the web (the Android app has no subscribe option), then add reminders yourself: Google usually ignores reminders in subscribed calendars.',
    steps: [
      'On the settings page, choose your city, then tap “Google”. It opens Google Calendar on the web with the calendar ready to add. Confirm.',
      'Or: open calendar.google.com on a computer → Settings → Add calendar → From URL, and paste your copied link.',
      'Required: in Settings, open the new “Salah · Meeting with your Rabb” calendar → Event notifications → add “30 minutes” and “10 minutes”.',
      'On Android, the calendar appears in the Google Calendar app once it has synced. Make sure it’s ticked in the app’s menu.',
    ],
    notes: [
      'Google can take up to about a day to pick up changes to a subscribed calendar.',
      'Samsung Calendar shows Google calendars through your synced Google account, so follow these same steps.',
      'Work accounts: subscribed calendars usually don’t mark you busy for coworkers. To block your time at work, download the .ics and import it into your main work calendar instead. That copy doesn’t update, so re-import it once a year.',
    ],
  },
  {
    slug: 'apple',
    title: 'Apple Calendar (iPhone, iPad, Mac)',
    summary: 'One tap. Apple Calendar uses our 30- and 10-minute reminders, as long as you keep them.',
    steps: [
      'On your iPhone or Mac, choose your city on the settings page and tap “Apple”.',
      'Confirm “Subscribe”. On the next screen, leave “Remove Alerts” off: that keeps the reminders.',
      'Set Auto-refresh to “Every hour” or “Every day”.',
    ],
    notes: [
      'If reminders don’t appear, check Settings → Calendar → Accounts → Subscribed Calendars, and make sure alerts aren’t being removed.',
    ],
  },
  {
    slug: 'outlook',
    title: 'Outlook (web, desktop, mobile)',
    summary: 'Subscribe from the web. Outlook keeps one reminder per event, so it uses your first one.',
    steps: [
      'Personal accounts: tap “Outlook.com” on the settings page. Work or school accounts: tap “Outlook (work)”.',
      'Check the name and confirm. The calendar then syncs to Outlook desktop and mobile.',
      'Want the 10-minute reminder instead of 30? Untick 30 minutes on the settings page before adding.',
    ],
    notes: [
      'Like Google, subscribed calendars usually don’t mark you busy for coworkers. Import the downloaded .ics into your main calendar if you need that (re-import yearly).',
    ],
  },
  {
    slug: 'other',
    title: 'Other apps (Proton, Fastmail, Thunderbird and more)',
    summary: 'Any calendar app that can subscribe to a URL (iCalendar / .ics) will work.',
    steps: [
      'On the settings page, choose your city and tap “Copy link”.',
      'In your app, look for “Subscribe”, “Add calendar from URL” or “Add internet calendar”, and paste the link.',
      'If your app can’t subscribe, use “Download .ics” and import the file. It’s a 12-month snapshot that won’t update.',
    ],
    notes: ['Most of these apps use our reminders as they are.'],
  },
];
