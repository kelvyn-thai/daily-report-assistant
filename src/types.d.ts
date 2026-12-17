export interface Config {
  version: 1;
  slack: { channelId: string | null; reminderKeyword: string };
  jira: {
    cloudId: string | null;
    issueTypes: string[];
    projects: string[];
    excludedStatuses: string[];
    yesterdayCategory: string;
    activeCategory: string;
    todoFallback: { enabled: boolean; status: string; maxItems: number; streamRegex: string };
  };
  schedule: {
    enabled: boolean;
    time: string;
    timezone: string;
    workingDays: number[];
    holidays: string[];
    submit: 'manual' | 'auto';
  };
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
