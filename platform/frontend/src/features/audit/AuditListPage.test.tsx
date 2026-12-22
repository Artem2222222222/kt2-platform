/**
 * Экран журнала аудита (расширение Р9).
 *
 * Проверяется, что записи видны, что отбор попадает в адрес (Ф6) и что пустой
 * отбор показывается человеческим сообщением, а не пустой таблицей.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/renderWithProviders';
import { adminUser } from '../../test/fixtures';
import { urls } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { AuditListPage, createdAfter } from './AuditListPage';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function renderPage(entries: string[] = ['/administrator/audit']) {
  return renderWithProviders(
    <>
      <LocationProbe />
      <AuditListPage />
    </>,
    { user: adminUser, basePath: '/administrator', initialEntries: entries },
  );
}

describe('журнал аудита', () => {
  it('показывает записи и переносит отбор в адрес', async () => {
    const user = userEvent.setup();
    renderPage();

    const table = await screen.findByRole('table', { name: 'Журнал действий' });
    expect(within(table).getByText('IN-DEMO-0009 (Приход, Проведён)')).toBeInTheDocument();
    expect(within(table).getByText('Проведение')).toBeInTheDocument();
    expect(within(table).getByText('storekeeper')).toBeInTheDocument();
    expect(within(table).getByText('Проведён по накладной')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Действие'), 'posted');

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toContain('action=posted');
    });
  });

  it('показывает причину пустого журнала', async () => {
    server.use(http.get(urls.audit, () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })));

    renderPage();

    expect(await screen.findByText('В журнале нет записей по этому отбору')).toBeInTheDocument();
  });

  it('вычисляет начало периода для фильтра', () => {
    const now = new Date('2026-12-22T12:00:00Z');

    expect(createdAfter('day', now)).toBe('2026-12-21T12:00:00.000Z');
    expect(createdAfter('week', now)).toBe('2026-12-15T12:00:00.000Z');
    expect(createdAfter('', now)).toBeUndefined();
  });
});
