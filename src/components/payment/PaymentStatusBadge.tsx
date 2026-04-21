import { Clock, CheckCircle, XCircle, Lock, Unlock } from 'lucide-react';
import { cn } from '@/lib/utils';

type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'free' | 'locked';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

const statusConfig = {
  pending: {
    icon: Clock,
    label: 'Pending',
    className: 'bg-warning/10 text-warning border-warning/20',
  },
  approved: {
    icon: CheckCircle,
    label: 'Approved',
    className: 'bg-success/10 text-success border-success/20',
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    className: 'bg-destructive/10 text-destructive border-destructive/20',
  },
  free: {
    icon: Unlock,
    label: 'Free',
    className: 'bg-accent/10 text-accent border-accent/20',
  },
  locked: {
    icon: Lock,
    label: 'Locked',
    className: 'bg-muted text-muted-foreground border-border',
  },
};

export function PaymentStatusBadge({ status, className }: PaymentStatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border',
        config.className,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
}
