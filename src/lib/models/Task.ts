import mongoose, { Schema, type Model } from 'mongoose';

export type TaskType = 'weekly' | 'regular' | 'backlog' | 'focus-area';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TaskDoc {
  _id?: mongoose.Types.ObjectId;
  userId: string;
  type: TaskType;
  id: string;
  text: string;
  order: number;
  completed?: boolean;
  completedDates?: string[]; // YYYY-MM-DD entries where the task was completed
  completedAtByDate?: Record<string, Date | string>; // occurrence YYYY-MM-DD -> when the tick actually happened
  lateCompletedDates?: string[]; // subset of completedDates ticked after the streak-credit window closed
  suppressedDates?: string[]; // YYYY-MM-DD entries hidden for that date
  movedDates?: { from: string; to: string; skipped?: boolean }[]; // single occurrences moved to another day; `from` is also in suppressedDates
  habitKey?: string; // shared streak/Leap identity when a schedule change split one habit into several docs
  orderOverrides?: Record<string, number>; // YYYY-MM-DD -> per-date order for repeating instances
  notes?: string; // free-text notes shown in the task detail card
  checklist?: { id: string; text: string; done: boolean; reward?: boolean }[]; // Trello-like sub-items
  checklistDoneByDate?: Record<string, string[]>; // YYYY-MM-DD -> checked item ids (repeating tasks only)
  checklistBudgetByDate?: Record<string, number>; // YYYY-MM-DD -> fly budget locked in when that occurrence first paid
  repeatMode?:
    | 'none'
    | 'daily'
    | 'weekdays'
    | 'weekend'
    | 'weekly'
    | 'monthly'
    | 'custom'; // chosen repeat option
  repeatGroupId?: string; // links daily/weekdays/weekend sibling tasks together
  repeatStartDate?: string; // YYYY-MM-DD first date this repeat should appear
  repeatEndDate?: string; // YYYY-MM-DD last date this repeat should appear (inclusive); absent = never ends
  repeatDayOfMonth?: number; // 1..31 anchor day for monthly repeats
  repeatRule?: {
    // custom interval-based recurrence (RRULE-like)
    freq: 'daily' | 'weekly' | 'monthly';
    interval: number; // every N days/weeks/months
    byWeekday?: number[]; // weekly: 0..6 (Sun..Sat)
    byMonthday?: number[]; // monthly: 1..31, or -1 for the last day of the month
    nthWeekday?: { nth: number; weekday: number }; // monthly: nth (1..4, -1 = last) weekday of the month
  };
  dayOfWeek?: Weekday;
  date?: string;
  weekStart?: string;
  createdAt: Date;
  updatedAt: Date;
  savedAt?: Date;
  deletedAt?: Date;
  tags?: string[];
  autoTagged?: boolean;
  frogodoroSettings?: {
    focusDuration: number;
    breakDuration: number;
  };
  frogodoroSessions?: {
    date: string;
    focusTime: number;
    breakTime: number;
  }[];
  calendarEventId?: string; // Google Calendar event ID for dedup
  startTime?: string; // e.g. "10:30"
  endTime?: string; // e.g. "11:30"
  reminder?: string; // e.g. "at_time", "5m", "10m", "15m", "30m", "1h"
  reminderSentKeys?: string[];
  bondId?: string; // links this task to a shared "buddy" bond (TaskBond)
  buddyUserId?: string; // the friend this task is shared with
  isStarter?: boolean; // seeded "Tap the fly to finish this task" onboarding task
  isSeededPlan?: boolean; // seeded from the onboarding starter plan, not typed by the user
  isTutorial?: boolean; // practice card seeded by the planner tour, deleted when it ends
  sectionId?: string; // Today-list section (TaskSection) this task is grouped under
  creationBatchId?: string;
  /** Hidden timer target used when focus time is assigned directly to an area. */
  focusAreaId?: string;
}

const TaskSchema = new Schema<TaskDoc>(
  {
    userId: { type: String, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['weekly', 'regular', 'backlog', 'focus-area'],
      required: true,
    },
    id: { type: String, required: true, index: true },
    text: { type: String, required: true },
    order: { type: Number, required: true },
    completed: { type: Boolean, default: false },
    completedDates: { type: [String], default: [] },
    completedAtByDate: { type: Schema.Types.Mixed, default: undefined },
    lateCompletedDates: { type: [String], default: [] },
    suppressedDates: { type: [String], default: [] },
    movedDates: {
      type: [
        {
          _id: false,
          from: { type: String, required: true },
          to: { type: String, required: true },
          skipped: { type: Boolean, default: undefined },
        },
      ],
      default: undefined,
    },
    habitKey: { type: String, default: undefined },
    orderOverrides: { type: Schema.Types.Mixed, default: undefined },
    notes: { type: String },
    repeatMode: {
      type: String,
      enum: [
        'none',
        'daily',
        'weekdays',
        'weekend',
        'weekly',
        'monthly',
        'custom',
      ],
    },
    repeatGroupId: { type: String, index: true },
    repeatStartDate: { type: String },
    repeatEndDate: { type: String },
    repeatDayOfMonth: { type: Number, min: 1, max: 31 },
    repeatRule: {
      type: {
        freq: { type: String, enum: ['daily', 'weekly', 'monthly'] },
        interval: { type: Number, default: 1, min: 1 },
        byWeekday: { type: [Number], default: undefined },
        byMonthday: { type: [Number], default: undefined },
        nthWeekday: {
          type: { nth: { type: Number }, weekday: { type: Number } },
          required: false,
          _id: false,
          default: undefined,
        },
      },
      required: false,
      _id: false,
      default: undefined,
    },
    checklist: {
      type: [
        {
          id: { type: String, required: true },
          text: { type: String, default: '' },
          done: { type: Boolean, default: false },
          reward: { type: Boolean, default: undefined },
        },
      ],
      default: undefined,
    },
    checklistDoneByDate: { type: Schema.Types.Mixed, default: undefined },
    checklistBudgetByDate: { type: Schema.Types.Mixed, default: undefined },
    dayOfWeek: { type: Number, min: 0, max: 6 },
    date: { type: String },
    weekStart: { type: String },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    savedAt: { type: Date },
    deletedAt: { type: Date },
    tags: { type: [String], default: [] },
    autoTagged: { type: Boolean, default: undefined },
    frogodoroSettings: {
      type: {
        focusDuration: { type: Number, default: 25 },
        breakDuration: { type: Number, default: 5 },
      },
      required: false,
    },
    frogodoroSessions: {
      type: [
        {
          date: { type: String, required: true },
          focusTime: { type: Number, default: 0 },
          breakTime: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    calendarEventId: { type: String },
    startTime: { type: String },
    endTime: { type: String },
    reminder: { type: String },
    reminderSentKeys: { type: [String], default: [] },
    bondId: { type: String, index: true },
    buddyUserId: { type: String },
    isStarter: { type: Boolean, default: undefined },
    isSeededPlan: { type: Boolean, default: undefined },
    isTutorial: { type: Boolean, default: undefined, index: true },
    sectionId: { type: String, default: undefined },
    creationBatchId: { type: String, default: undefined, index: true },
    focusAreaId: { type: String, default: undefined, index: true },
  },
  {
    collection: 'tasks',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  },
);

TaskSchema.index({ userId: 1, id: 1 });
TaskSchema.index({ userId: 1, type: 1, date: 1, order: 1 });
TaskSchema.index({ userId: 1, type: 1, dayOfWeek: 1, order: 1 });
TaskSchema.index({ userId: 1, type: 1, weekStart: 1, order: 1 });

if (process.env.NODE_ENV === 'development') {
  delete mongoose.models.Task;
}

const TaskModel: Model<TaskDoc> =
  (mongoose.models.Task as Model<TaskDoc>) ||
  mongoose.model<TaskDoc>('Task', TaskSchema);

export default TaskModel;
