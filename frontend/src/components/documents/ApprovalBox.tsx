import React from 'react';
import { PersonalSeal } from './PersonalSeal';
import { ApprovalHistoryEntry, ApprovalStatus } from '../../types/erp';

interface ApprovalBoxProps {
  requesterName: string;
  requestDate: string;
  status?: ApprovalStatus;
  approvalHistory?: ApprovalHistoryEntry[];
  isDraft?: boolean;
  emergency?: boolean;
}

export const ApprovalBox: React.FC<ApprovalBoxProps> = ({
  requesterName,
  requestDate,
  status,
  approvalHistory = [],
  isDraft = false,
  emergency = false,
}) => {
  const decisionHistory = approvalHistory.filter(
    (h) =>
      h.action === 'APPROVED' ||
      h.action === 'REJECTED' ||
      h.action === 'DELEGATED_APPROVED'
  );

  const decision = decisionHistory[decisionHistory.length - 1];
  const renderStampCell = (
    roleTitle: string,
    personName: string,
    dateText: string,
    stampText: string,
    stampTone: 'navy' | 'green' | 'red' | 'muted'
  ) => {
    const toneClass =
      stampTone === 'navy'
        ? 'text-[#1B365D]'
        : stampTone === 'green'
        ? 'text-green-800'
        : stampTone === 'red'
        ? 'text-[#991B1B]'
        : 'text-slate-500';

    return (
      <td className="w-[74px] border border-slate-500 p-0 align-top">
        <div className="bg-[#F4F6F9] border-b border-slate-400 py-1 text-center text-[11px] font-semibold text-slate-800">
          {roleTitle}
        </div>
        <div className="h-[72px] flex items-center justify-center px-1">
          {stampText ? (
            <div
              className={`px-1.5 py-0.5 text-[11px] font-medium text-center leading-tight ${toneClass}`}
            >
              {personName && (
                stampText === '상신' || stampText === '승인'
                  ? <PersonalSeal name={personName} />
                  : <div className="font-medium text-[11px] mb-1">{personName}</div>
              )}
              <div>{stampText}</div>
            </div>
          ) : (
            <span className="text-[10px] text-slate-400">-</span>
          )}
        </div>
        <div className="border-t border-slate-300 py-0.5 text-center font-mono text-[9.5px] text-slate-600 tabular-nums">
          {dateText || '\u00A0'}
        </div>
      </td>
    );
  };

  return (
    <table className="border-collapse border border-slate-500 bg-white shrink-0">
      <tbody>
        <tr>
          <th
            rowSpan={1}
            className="w-6 border border-slate-500 bg-[#F4F6F9] text-[11px] font-bold text-slate-800 text-center align-middle px-1 leading-snug"
          >
            결
            <br />
            재
          </th>
          {renderStampCell(
            '기안',
            requesterName,
            requestDate.slice(5, 10),
            isDraft ? '작성중' : '상신',
            isDraft ? 'muted' : 'navy'
          )}
          {renderStampCell(emergency ? '대결' : '결재', decision?.approverName ?? '', decision?.timestamp.slice(5,10) ?? '', decision ? (decision.action === 'REJECTED' ? '반려' : '승인') : status === 'CANCELLED' ? '취소' : '대기', decision ? (decision.action === 'REJECTED' ? 'red' : 'green') : 'muted')}
        </tr>
      </tbody>
    </table>
  );
};
