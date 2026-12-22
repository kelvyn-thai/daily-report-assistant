export interface Config {
  version: 2;
  slack: { channelId: string | null; reminderKeyword: string };
  jira: {
    cloudId: string | null;
    issueTypes: string[];
    projects: string[];
    includedStatuses: string[];
    excludedStatuses: string[];
    yesterdayCategories: Array<'To Do' | 'In Progress' | 'Done'>;
    activeCategories: Array<'To Do' | 'In Progress' | 'Done'>;
    todayLimit: 1 | 2;
    todaySort: 'priority' | 'created';
    todaySortDirection: 'desc' | 'asc';
    todoFallback: { enabled: boolean; statuses: string[]; maxItems: number; streamRegex: string };
  };
  schedule: {
    enabled: boolean;
    time: string;
    timezone: string;
    workingDays: number[];
    holidays: string[];
    setupConfirmedAt: string | null;
  };
  prefs: { theme: 'system' | 'light' | 'dark'; language: 'en' | 'vi' };
  report: {
    greeting: string;
    sections: { yesterday: string; today: string; blocker: string };
    bullet: string;
    empty: string;
    titleFormat: string;
    blocker: string;
  };
}

export interface Issue {
  key: string;
  type: string;
  status: string;
  category: string;
  summary: string;
}

export type DuplicateDecision = 'SKIP' | 'PROCEED' | 'UNVERIFIED';
