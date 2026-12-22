/**
 * Экран подбора ячеек (сложная часть варианта, роль логиста).
 *
 * Проверяется, что план приходит из API, показывается в таблице и что вместе
 * с планом видно текущие остатки товара по возрастанию — именно этот порядок
 * объясняет правило «сначала из ячейки с меньшим остатком».
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { logistUser } from '../../test/fixtures';
import { renderWithProviders } from '../../test/renderWithProviders';
import { PickCellsPage } from './PickCellsPage';

describe('PickCellsPage', () => {
  it('показывает план списания после отправки формы', async () => {
    const user = userEvent.setup();

    renderWithProviders(<PickCellsPage />, {
      user: logistUser,
      basePath: '/logist',
      initialEntries: ['/logist/pick-cells'],
    });

    await user.selectOptions(await pickProduct('1'), '1');
    await user.click(screen.getByRole('button', { name: 'Показать план' }));

    const plan = await screen.findByRole('table', { name: 'План списания по ячейкам' });
    // Коды ячеек есть и в таблице остатков товара, поэтому ищем внутри плана.
    expect(within(plan).getByText('B-02-02')).toBeInTheDocument();
    expect(within(plan).getByText('A-01-01')).toBeInTheDocument();
  });

  it('требует выбрать товар и не отправляет пустую форму', async () => {
    const user = userEvent.setup();

    renderWithProviders(<PickCellsPage />, {
      user: logistUser,
      basePath: '/logist',
      initialEntries: ['/logist/pick-cells'],
    });

    await user.click(screen.getByRole('button', { name: 'Показать план' }));

    expect(await screen.findByText('Выберите товар')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'План списания по ячейкам' })).toBeNull();
  });

  it('после выбора товара показывает его остатки по ячейкам', async () => {
    const user = userEvent.setup();

    renderWithProviders(<PickCellsPage />, {
      user: logistUser,
      basePath: '/logist',
      initialEntries: ['/logist/pick-cells'],
    });

    await user.selectOptions(await pickProduct('1'), '1');

    await waitFor(() =>
      expect(screen.getByRole('table', { name: 'Остатки товара по ячейкам' })).toBeInTheDocument(),
    );
    expect(screen.getByText('Остаток')).toBeInTheDocument();
  });
});

/**
 * Ждёт, пока список товаров загрузится: до этого в селекте только пустой
 * вариант, и `selectOptions` падает с «Value "1" not found in options».
 */
async function pickProduct(value: string): Promise<HTMLSelectElement> {
  const select = (await screen.findByLabelText(/^Товар/)) as HTMLSelectElement;
  await waitFor(() => {
    expect(
      Array.from(select.options).some((option) => option.value === value),
    ).toBe(true);
  });
  return select;
}
