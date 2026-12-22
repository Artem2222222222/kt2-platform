/**
 * Кнопка «Сбросить фильтры» в списке документов (Ф6).
 *
 * Проверка появилась после ошибки: обработчик вызывал по одной функции на
 * каждый фильтр, и каждая правка считалась от устаревшего адреса — выживала
 * только последняя, поэтому кнопка «ничего не делала».
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/renderWithProviders';
import { DocumentListPage } from './DocumentListPage';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

describe('сброс фильтров', () => {
  it('очищает поиск, фильтры, сортировку и номер страницы', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <>
        <LocationProbe />
        <DocumentListPage />
      </>,
      {
        basePath: '/storekeeper',
        initialEntries: [
          '/storekeeper/documents?status=draft&doc_type=income&search=IN&ordering=-number&page=2',
        ],
      },
    );

    // Состояние из адреса применилось к форме — значит, сбрасывать есть что.
    expect(await screen.findByLabelText('Статус')).toHaveValue('draft');
    expect(screen.getByLabelText('Тип')).toHaveValue('income');
    expect(screen.getByLabelText('Поиск')).toHaveValue('IN');

    await user.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/storekeeper/documents');
    });
    expect(screen.getByTestId('location').textContent).toBe('/storekeeper/documents');
    expect(screen.getByLabelText('Статус')).toHaveValue('');
    expect(screen.getByLabelText('Тип')).toHaveValue('');
    expect(screen.getByLabelText('Поиск')).toHaveValue('');
  });
});
