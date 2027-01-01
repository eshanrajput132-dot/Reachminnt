import type {
  ChildPanelStatus,
  DepositStatus,
  OrderStatus,
  RefillStatus,
  TicketStatus,
} from '../types/smm';

const ORDER_STATUS_CLASS: Record<OrderStatus, string> = {
  Pending: 'text-amber-300',
  Processing: 'text-sky-300',
  'In Progress': 'text-cyan-300',
  Completed: 'text-emerald-300',
  Canceled: 'text-rose-300',
};

const DEPOSIT_STATUS_CLASS: Record<DepositStatus, string> = {
  Pending: 'text-amber-300',
  Approved: 'text-emerald-300',
  Rejected: 'text-rose-300',
};

const TICKET_STATUS_CLASS: Record<TicketStatus, string> = {
  Open: 'text-amber-400',
  Answered: 'text-emerald-400',
  Closed: 'rm-muted',
};

const REFILL_STATUS_CLASS: Record<RefillStatus, string> = {
  Pending: 'text-amber-400',
  'In Progress': 'text-sky-400',
  Completed: 'text-emerald-400',
  Rejected: 'text-rose-400',
};

const CHILD_PANEL_STATUS_CLASS: Record<ChildPanelStatus, string> = {
  'Pending Setup': 'text-amber-400',
  Active: 'text-emerald-400',
  Canceled: 'text-rose-400',
};

export function StatusText({ status }: { status: OrderStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${ORDER_STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}

export function DepositStatusText({ status }: { status: DepositStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${DEPOSIT_STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}

export function TicketStatusText({ status }: { status: TicketStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${TICKET_STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}

export function RefillStatusText({ status }: { status: RefillStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${REFILL_STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}

export function ChildPanelStatusText({ status }: { status: ChildPanelStatus }) {
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${CHILD_PANEL_STATUS_CLASS[status]}`}>
      {status}
    </span>
  );
}
