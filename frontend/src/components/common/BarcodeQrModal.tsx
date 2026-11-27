import React, { useMemo } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from './Modal';

interface BarcodeQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  codeValue: string;
  sku: string;
  itemName: string;
  lotNo?: string;
  extraMeta?: string;
}

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const BarcodeGraphic: React.FC<{ value: string; height?: number }> = ({
  value,
  height = 56,
}) => {
  const bars = useMemo(() => {
    const result: Array<{ x: number; w: number }> = [];
    let x = 8;
    // Start guard
    result.push({ x, w: 2 }, { x: x + 4, w: 2 });
    x += 9;

    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      const pattern = [
        ((code >> 0) & 1) + 1,
        ((code >> 1) & 1) + 1,
        ((code >> 2) & 1) + 1,
        ((code >> 3) & 1) + 1,
      ];
      for (let j = 0; j < pattern.length; j++) {
        if (j % 2 === 0) {
          result.push({ x, w: pattern[j] * 1.4 });
        }
        x += pattern[j] * 1.9;
      }
    }
    // End guard
    result.push({ x: x + 2, w: 2 }, { x: x + 6, w: 2 });
    return { bars: result, totalWidth: x + 16 };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${bars.totalWidth} ${height + 16}`}
      className="w-full max-w-[260px] h-auto mx-auto"
      role="img"
      aria-label={`바코드 ${value}`}
    >
      <rect x="0" y="0" width={bars.totalWidth} height={height + 16} fill="#FFFFFF" />
      {bars.bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={4} width={b.w} height={height - 4} fill="#0F172A" />
      ))}
      <text
        x={bars.totalWidth / 2}
        y={height + 12}
        textAnchor="middle"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
        fill="#0F172A"
      >
        {value}
      </text>
    </svg>
  );
};

export const QrMatrixGraphic: React.FC<{ value: string; size?: number }> = ({
  value,
  size = 132,
}) => {
  const grid = useMemo(() => {
    const dim = 21;
    const matrix: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[r0 + r][c0 + c] = isOuter || isInner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    let seed = hashCode(value);
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= dim - 8) || (r >= dim - 8 && c < 8);
        if (inFinder) continue;
        if (r === 6 || c === 6) {
          matrix[r][c] = (r + c) % 2 === 0;
          continue;
        }
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        matrix[r][c] = (seed & 1) === 1;
      }
    }
    return matrix;
  }, [value]);

  const dim = grid.length;
  const cell = size / dim;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto border border-slate-200 p-1.5 bg-white rounded"
      role="img"
      aria-label={`QR코드 ${value}`}
    >
      <rect x="0" y="0" width={size} height={size} fill="#FFFFFF" />
      {grid.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c * cell}
              y={r * cell}
              width={cell}
              height={cell}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
};

export const BarcodeQrModal: React.FC<BarcodeQrModalProps> = ({
  isOpen,
  onClose,
  title,
  codeValue,
  sku,
  itemName,
  lotNo,
  extraMeta,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle="물류 입출고 스캔 및 물류 라벨 부착용 코드"
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[3px] border border-[#CBD5E1] bg-white text-slate-700 hover:bg-[#F3F5F8]"
          >
            <Printer className="w-3.5 h-3.5" />
            라벨 인쇄
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium rounded-[3px] bg-[#1B365D] text-white hover:bg-[#142947]"
          >
            확인
          </button>
        </>
      }
    >
      <div className="border border-[#D5DBE3] rounded-[3px] p-4 bg-white space-y-4">
        <div className="border-b border-[#E5E9F0] pb-2.5">
          <div className="text-xs font-mono text-[#1B365D] font-semibold">{sku}</div>
          <div className="text-sm font-semibold text-slate-900 mt-0.5">{itemName}</div>
          <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-2">
            {lotNo && <span className="font-mono text-slate-700">LOT: {lotNo}</span>}
            {extraMeta && (
              <>
                <span aria-hidden="true">·</span>
                <span>{extraMeta}</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="text-center">
            <div className="text-[11px] font-medium text-slate-500 mb-2">QR 코드</div>
            <QrMatrixGraphic value={codeValue} size={132} />
            <div className="text-[11px] font-mono text-slate-500 mt-1.5">{codeValue}</div>
          </div>

          <div className="text-center">
            <div className="text-[11px] font-medium text-slate-500 mb-2">1D 바코드</div>
            <div className="border border-[#D5DBE3] rounded-[3px] p-3 bg-white">
              <BarcodeGraphic value={codeValue} height={60} />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
