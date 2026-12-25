export const PAYWALL_SESSION_EVENTS = [
  'paywall_viewed',
  'paywall_step_viewed',
  'paywall_world_viewed',
  'paywall_world_left',
  'paywall_prices_failed',
  'paywall_plan_selected',
  'paywall_cta_tapped',
  'paywall_account_required',
  'paywall_restore_result',
  'paywall_dismissed',
  'purchase_started',
  'purchase_completed',
  'purchase_cancelled',
  'purchase_failed',
];

const PAYMENT_PENDING_CODE = '20';

export type PaywallEventRow = {
  session: string;
  userId: string;
  name: string;
  at?: Date | string;
  placement?: string;
  variant?: string;
  plan?: string;
  status?: string;
  errorCode?: string;
  seconds?: number;
  environment?: string;
  step?: string;
  world?: string;
  source?: string;
  exit?: string;
  position?: number;
  touches?: number;
  finished?: boolean;
};

export type WorldVisit = {
  position: number;
  world: string;
  source: string;
  exit: string | null;
  seconds: number | null;
  touches: number;
  finished: boolean;
};

export type PaywallSession = {
  userId: string;
  placement: string;
  variant: string;
  openedAt: Date | null;
  boughtAt: Date | null;
  sandbox: boolean;
  viewed: boolean;
  sawPlans: boolean;
  pricesFailed: boolean;
  planChanged: boolean;
  tappedPlan: string | null;
  accountRequired: boolean;
  started: boolean;
  completed: boolean;
  cancelled: boolean;
  failed: boolean;
  pending: boolean;
  restored: boolean;
  dismissedSeconds: number | null;
  visits: WorldVisit[];
};

const emptySession = (userId: string): PaywallSession => ({
  userId,
  placement: 'unknown',
  variant: 'unknown',
  openedAt: null,
  boughtAt: null,
  sandbox: false,
  viewed: false,
  sawPlans: false,
  pricesFailed: false,
  planChanged: false,
  tappedPlan: null,
  accountRequired: false,
  started: false,
  completed: false,
  cancelled: false,
  failed: false,
  pending: false,
  restored: false,
  dismissedSeconds: null,
  visits: [],
});

function noteVisit(session: PaywallSession, row: PaywallEventRow) {
  if (!row.world || typeof row.position !== 'number') return;
  let visit = session.visits.find(({ position }) => position === row.position);
  if (!visit) {
    visit = { position: row.position, world: row.world, source: row.source ?? 'entry', exit: null, seconds: null, touches: 0, finished: false };
    session.visits.push(visit);
  }
  if (row.name !== 'paywall_world_left') return;
  visit.exit = row.exit ?? null;
  visit.seconds = typeof row.seconds === 'number' ? row.seconds : null;
  visit.touches = row.touches ?? 0;
  visit.finished = row.finished === true;
}

export function buildPaywallSessions(rows: PaywallEventRow[]) {
  const sessions = new Map<string, PaywallSession>();
  for (const row of rows) {
    const session = sessions.get(row.session) ?? emptySession(row.userId);
    const at = row.at ? new Date(row.at) : null;
    if (row.placement && session.placement === 'unknown') session.placement = row.placement;
    if (row.variant && session.variant === 'unknown') session.variant = row.variant;
    if (row.environment === 'SANDBOX') session.sandbox = true;
    if (row.name === 'paywall_viewed') {
      session.viewed = true;
      session.openedAt = at;
    } else if (row.name === 'paywall_step_viewed') session.sawPlans = session.sawPlans || row.step === 'checkout';
    else if (row.name === 'paywall_world_viewed' || row.name === 'paywall_world_left') noteVisit(session, row);
    else if (row.name === 'paywall_prices_failed') session.pricesFailed = true;
    else if (row.name === 'paywall_plan_selected') session.planChanged = true;
    else if (row.name === 'paywall_cta_tapped') {
      session.tappedPlan = row.plan ?? 'unknown';
      session.sawPlans = true;
    } else if (row.name === 'paywall_account_required') session.accountRequired = true;
    else if (row.name === 'paywall_restore_result') session.restored = session.restored || row.status === 'restored';
    else if (row.name === 'paywall_dismissed') session.dismissedSeconds = typeof row.seconds === 'number' ? row.seconds : 0;
    else if (row.name === 'purchase_started') session.started = true;
    else if (row.name === 'purchase_completed') {
      session.completed = true;
      session.boughtAt ??= at;
    } else if (row.name === 'purchase_cancelled') session.cancelled = true;
    else if (row.name === 'purchase_failed') {
      if (row.errorCode === PAYMENT_PENDING_CODE) session.pending = true;
      else session.failed = true;
    }
    sessions.set(row.session, session);
  }
  for (const session of sessions.values()) session.visits.sort((a, b) => a.position - b.position);
  return Array.from(sessions.values()).filter((session) => session.viewed && !session.sandbox);
}
