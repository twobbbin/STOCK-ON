import React from 'react';
import { ApprovalHistoryEntry, ApprovalStatus } from '../../types/erp';

interface ApprovalBoxProps {
  requesterName: string;
  requestDate: string;
  status?: ApprovalStatus;
  approvalHistory?: ApprovalHistoryEntry[];
  isDraft?: boolean;
}

export const ApprovalBox: React.FC<ApprovalBoxProps> = ({
  requesterName,
  requestDate,
  status,
  approvalHistory = [],
  isDraft = false,
}) => {
  const decisionHistory = approvalHistory.filter(
    (h) =>
      h.action === 'APPROVED' ||
      h.action === 'REJECTED' ||
      h.action === 'DELEGATED_APPROVED'
  );

  const step1 = decisionHistory.find(
    (h) =>
      h.step === 1 &&
      !h.stepName.includes('최종') &&
      h.approverRole !== 'EXECUTIVE' &&
      h.approverRole !== 'SYSTEM_ADMIN' &&
      !h.isDelegated
  );

  const step2 = decisionHistory.find(
    (h) =>
      h.step === 2 ||
      h.stepName.includes('최종') ||
      h.approverRole === 'EXECUTIVE' ||
      h.approverRole === 'SYSTEM_ADMIN' ||
      h.isDelegated
  );
  const rejectedEntry = approvalHistory.find((h) => h.action === 'REJECTED');
  const cancelledEntry = approvalHistory.find((h) => h.action === 'CANCELLED');

  const renderStampCell = (
    roleTitle: string,
    personName: string,
    dateText: string,
    stampText: string,
    stampTone: 'navy' | 'red' | 'muted'
  ) => {
    const toneClass =
      stampTone === 'navy'
        ? 'border-[#1B365D] text-[#1B365D]'
        : stampTone === 'red'
        ? 'border-[#991B1B] text-[#991B1B]'
        : 'border-slate-300 text-slate-400';

    return (
      <td className="w-[74px] border border-slate-500 p-0 align-top">
        <div className="bg-[#F4F6F9] border-b border-slate-400 py-1 text-center text-[11px] font-semibold text-slate-800">
          {roleTitle}
        </div>
        <div className="h-[52px] flex items-center justify-center px-1">
          {stampText ? (
            <div
              className={`px-1.5 py-0.5 border text-[10px] font-bold tracking-tight text-center leading-tight ${toneClass}`}
            >
              <div>{stampText}</div>
              {personName && <div className="font-normal text-[9px] mt-0.5">{personName}</div>}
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

  // Determine step 1 display
  let step1Person = '';
  let step1Date = '';
  let step1Stamp = '';
  let step1Tone: 'navy' | 'red' | 'muted' = 'muted';

  if (isDraft) {
    step1Stamp = '대기';
  } else if (step1) {
    step1Person = step1.approverName;
    step1Date = step1.timestamp.slice(5, 10);
    step1Stamp = step1.action === 'REJECTED' ? '반려' : '승인';
    step1Tone = step1.action === 'REJECTED' ? 'red' : 'navy';
  } else if (status === 'PENDING_MANAGER') {
    step1Stamp = '결재대기';
  } else if (
    status === 'PENDING_EXECUTIVE' ||
    status === 'APPROVED' ||
    status === 'PARTIAL_INBOUND' ||
    status === 'COMPLETED'
  ) {
    step1Stamp = '전결/생략';
  } else if (cancelledEntry || status === 'CANCELLED') {
    step1Stamp = '-';
  }

  // Determine step 2 display
  let step2Person = '';
  let step2Date = '';
  let step2Stamp = '';
  let step2Tone: 'navy' | 'red' | 'muted' = 'muted';

  if (isDraft) {
    step2Stamp = '대기';
  } else if (step2) {
    step2Person = step2.approverName;
    step2Date = step2.timestamp.slice(5, 10);
    step2Stamp =
      step2.action === 'REJECTED'
        ? '반려'
        : step2.isDelegated
        ? '대결승인'
        : '최종승인';
    step2Tone = step2.action === 'REJECTED' ? 'red' : 'navy';
  } else if (rejectedEntry && !step2) {
    step2Stamp = '-';
  } else if (cancelledEntry || status === 'CANCELLED') {
    step2Stamp = '취소';
  } else if (status === 'PENDING_EXECUTIVE' || status === 'PENDING_MANAGER') {
    step2Stamp = '결재대기';
  }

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
          {renderStampCell('1차 결재', step1Person, step1Date, step1Stamp, step1Tone)}
          {renderStampCell('최종 결재', step2Person, step2Date, step2Stamp, step2Tone)}
        </tr>
      </tbody>
    </table>
  );
};
