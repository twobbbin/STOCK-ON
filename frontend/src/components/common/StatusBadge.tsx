import React from 'react';
import { ApprovalStatus, HistoryType, InventoryLot } from '../../types/erp';

type BadgeVariant = 'neutral' | 'navy' | 'blue' | 'green' | 'amber' | 'red';

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F4F6F9] text-slate-700 border-[#CBD5E1]',
  navy: 'bg-[#1B365D] text-white border-[#1B365D]',
  blue: 'bg-[#EDF3FA] text-[#1B365D] border-[#B8CBE3]',
  green: 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]',
  amber: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  red: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant = 'neutral',
}) => {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded-[2px] border whitespace-nowrap shrink-0 ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
};

export const ApprovalStatusBadge: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  const config: Record<ApprovalStatus, { label: string; variant: BadgeVariant }> = {
    PENDING: { label: '결재대기', variant: 'amber' },
    PENDING_MANAGER: { label: '1차 결재대기', variant: 'amber' },
    PENDING_EXECUTIVE: { label: '최종 결재대기', variant: 'blue' },
    APPROVED: { label: '승인완료', variant: 'green' },
    REJECTED: { label: '반려', variant: 'red' },
    PARTIAL_INBOUND: { label: '부분입고', variant: 'blue' },
    COMPLETED: { label: '처리완료', variant: 'neutral' },
    CANCELLED: { label: '취소', variant: 'neutral' },
  };
  const { label, variant } = config[status];
  return <StatusBadge label={label} variant={variant} />;
};

export const LotStatusBadge: React.FC<{ status: InventoryLot['status'] }> = ({ status }) => {
  const config: Record<InventoryLot['status'], { label: string; variant: BadgeVariant }> = {
    NORMAL: { label: '정상', variant: 'green' },
    EXPIRING_SOON: { label: '유효기간 임박', variant: 'amber' },
    EXPIRED: { label: '기한만료', variant: 'red' },
    DEPLETED: { label: '소진', variant: 'neutral' },
  };
  const { label, variant } = config[status];
  return <StatusBadge label={label} variant={variant} />;
};

export const HistoryTypeBadge: React.FC<{ type: HistoryType }> = ({ type }) => {
  const config: Record<HistoryType, { label: string; variant: BadgeVariant }> = {
    INBOUND: { label: '입고', variant: 'blue' },
    OUTBOUND: { label: '출고', variant: 'navy' },
    ADJUSTMENT: { label: '실사보정', variant: 'amber' },
  };
  const { label, variant } = config[type];
  return <StatusBadge label={label} variant={variant} />;
};
