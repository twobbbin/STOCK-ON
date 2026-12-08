
import React from 'react';

export function DocumentFinish({
    approved,
    kind,
    date
}: {
    approved: boolean;
    kind: '발주' | '출고';
    date?: string | null;
}) {
    return (
        <div className="mt-8 text-center text-xs text-slate-700 break-inside-avoid">
            {approved && (
                <div className="space-y-3 mb-6">
                    <p>
                        {kind === '발주'
                            ? '위와 같이 발주합니다.'
                            : '위와 같이 출고하였습니다.'}
                    </p>

                    <p>{date?.slice(0, 10)}</p>

                    <div className="flex justify-center items-center min-h-[76px]">
                        <div className="relative inline-flex items-center">
                            <strong className="text-base">
                                주식회사 스톡온 유통
                            </strong>

                            <img
                                src="/company-stamp.png"
                                alt="주식회사 스톡온 유통 직인"
                                className="absolute left-full -ml-4 top-1/2 -translate-y-1/2 w-[76px] h-[76px] max-w-none object-contain opacity-90 pointer-events-none"
                            />
                        </div>
                    </div>
                </div>
            )}

            <div className="border-t border-slate-300 pt-3 text-slate-500">
                STOCK:ON 통합 재고·물류 관리 시스템
            </div>
        </div>
    );
}

export function koreanAmount(value: number): string {
    if (!Number.isSafeInteger(value) || value < 0) return '';
    if (value === 0) return '금 영원정';

    const digits = '영일이삼사오육칠팔구';
    const units = ['', '십', '백', '천'];
    const groups = ['', '만', '억', '조'];

    let n = value, result = '', g = 0;

    while (n > 0) {
        let part = n % 10000, text = '';

        for (let i = 0; i < 4; i++) {
            const d = part % 10;

            if (d) text = digits[d] + units[i] + text;

            part = Math.floor(part / 10);
        }

        if (text) result = text + groups[g] + result;

        n = Math.floor(n / 10000);
        g++;
    }

    return '금 ' + result + '원정';
}
