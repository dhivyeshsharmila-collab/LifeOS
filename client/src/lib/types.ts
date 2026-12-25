export interface Base { id: string; updatedAt: number; deleted?: boolean }

export type Priority = 'high' | 'medium' | 'low';
export type Status = 'todo' | 'doing' | 'done';
export interface Task extends Base {
  title: string; priority: Priority; status: Status; due?: string;
  minutes: number; project?: string; completedAt?: string;
}
export interface Event extends Base { title: string; date: string; start: string; end: string; repeat: 'none' | 'daily' | 'weekly' | 'monthly'; externalId?: string }
export interface Txn extends Base { kind: 'income' | 'expense'; amount: number; category: string; date: string; note?: string; method?: string }
export interface Budget extends Base { category: string; limit: number }
export interface Saving extends Base { title: string; target: number; saved: number; deadline?: string }
export interface Subscription extends Base { title: string; amount: number; cycle: 'monthly' | 'yearly'; nextDate: string }
export interface Goal extends Base { title: string; area: string; progress: number; deadline?: string }
export interface Habit extends Base { title: string; log: string[] }
export interface Note extends Base { title: string; body: string; tags?: string }
export interface Shopping extends Base { title: string; price: number; bought: 'no' | 'yes' }
export interface Wellness extends Base { date: string; mood: number; energy: number; sleep: number; water: number; exercise: number }
export interface Focus extends Base { date: string; minutes: number; label: string }
export interface Inbox extends Base { text: string }

export interface Doc extends Base { title: string; fileName: string; mime: string; size: number; text: string; date: string; expiry?: string }
export type Trigger = 'daily' | 'taskOverdue' | 'budgetExceeded' | 'subscriptionDue' | 'bigExpense' | 'documentExpiring';
export interface Automation extends Base { title: string; trigger: Trigger; value: number; action: 'createTask' | 'addToInbox' | 'notify'; message: string; enabled: 'yes' | 'no' }
export interface Run extends Base { key: string; rule: string; result: string; at: string }
export interface Decision extends Base { title: string; options: string; scores: string }
export interface TimeBudget extends Base { activity: string; planned: number; actual: number }
export interface Contact extends Base { title: string; phone?: string; email?: string; relation: string; birthday?: string }
export interface Shared extends Base { title: string; amount: number; paidBy: string; people: string; date: string }
export interface Trip extends Base { title: string; date: string; cost: number; status: string }
export interface Learning extends Base { title: string; kind: string; progress: number; hours: number }
export interface Career extends Base { title: string; company?: string; stage: string; date?: string }

export interface Collections {
  tasks: Task; events: Event; transactions: Txn; budgets: Budget; savings: Saving;
  subscriptions: Subscription; goals: Goal; habits: Habit; notes: Note; shopping: Shopping;
  wellness: Wellness; focus: Focus; inbox: Inbox;
  documents: Doc; automations: Automation; runs: Run; decisions: Decision; timebudgets: TimeBudget;
  contacts: Contact; shared: Shared; trips: Trip; learning: Learning; career: Career;
}
export type CollectionName = keyof Collections;
export const COLLECTIONS: CollectionName[] = [
  'tasks', 'events', 'transactions', 'budgets', 'savings', 'subscriptions',
  'goals', 'habits', 'notes', 'shopping', 'wellness', 'focus', 'inbox',
  'documents', 'automations', 'runs', 'decisions', 'timebudgets', 'contacts', 'shared', 'trips', 'learning', 'career',
];
export interface Settings {
  name: string; currency: string; workStart: string; workEnd: string;
  language: 'en' | 'ta'; occupation: string; onboarded: boolean; email: string; avatar: number;
}
