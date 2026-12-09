import { useEffect, useState } from 'react';
import { remoteHttpRequest } from '../../services/apiClient';
import type { AdminDepartment } from '../../types/erp';

export function useDepartmentPhone(
  enabled: boolean,
  departmentName: string | undefined
): string {
  const [departments, setDepartments] =
    useState<AdminDepartment[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    setDepartments(null);
    setFailed(false);

    remoteHttpRequest<AdminDepartment[]>('/departments')
      .then(response => {
        if (active) setDepartments(response.data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => { active = false; };
  }, [enabled]);

  if (!enabled) return '';
  if (failed) return '조회 실패';
  if (!departments) return '조회 중';

  return departments.find(
    department => department.deptName === departmentName
  )?.phone || '미등록';
}
