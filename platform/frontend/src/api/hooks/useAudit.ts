/**
 * Запросы журнала аудита (расширение Р9).
 *
 * Журнал — только чтение: записей через API не создаётся, они появляются сами
 * при изменениях в других разделах, поэтому и мутаций здесь нет.
 */
import { useQuery } from '@tanstack/react-query';

import { listAudit, type AuditQuery } from '../endpoints';
import { queryKeys } from '../keys';

export function useAuditRecords(query: AuditQuery) {
  return useQuery({
    queryKey: queryKeys.audit.list(query),
    queryFn: () => listAudit(query),
  });
}
