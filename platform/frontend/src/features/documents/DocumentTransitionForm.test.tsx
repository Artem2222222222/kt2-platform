/**
 * Кнопки переходов автомата (Ф7): рисуются только по `allowed_transitions`.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DocumentTransitionForm } from './DocumentTransitionForm';

describe('DocumentTransitionForm', () => {
  it('для кладовщика показывает только проведение', () => {
    render(
      <DocumentTransitionForm allowedTransitions={['posted']} onTransition={() => undefined} />,
    );

    expect(screen.getByRole('button', { name: 'Провести' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Отменить' })).toBeNull();
  });

  it('для логиста показывает только отмену', () => {
    render(
      <DocumentTransitionForm allowedTransitions={['cancelled']} onTransition={() => undefined} />,
    );

    expect(screen.getByRole('button', { name: 'Отменить' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Провести' })).toBeNull();
  });

  it('без доступных переходов объясняет причину и не рисует кнопок', () => {
    render(<DocumentTransitionForm allowedTransitions={[]} onTransition={() => undefined} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(/переходов из текущего статуса нет/)).toBeInTheDocument();
  });

  it('передаёт выбранный переход и комментарий наверх', async () => {
    const user = userEvent.setup();
    const onTransition = vi.fn();

    render(
      <DocumentTransitionForm
        allowedTransitions={['posted', 'cancelled']}
        onTransition={onTransition}
      />,
    );

    await user.type(screen.getByLabelText(/Комментарий к переходу/), 'Инвентаризация сошлась');
    await user.click(screen.getByRole('button', { name: 'Провести' }));

    expect(onTransition).toHaveBeenCalledWith({
      target: 'posted',
      comment: 'Инвентаризация сошлась',
    });
  });

  it('блокирует кнопки, пока переход выполняется', () => {
    render(
      <DocumentTransitionForm
        allowedTransitions={['posted']}
        pending
        onTransition={() => undefined}
      />,
    );

    expect(screen.getByRole('button', { name: 'Провести' })).toBeDisabled();
  });

  it('показывает ошибку сервера, если переход отклонён', () => {
    render(
      <DocumentTransitionForm
        allowedTransitions={['posted']}
        error="Не хватает товара: нужно 15, доступно 10."
        onTransition={() => undefined}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Не хватает товара');
  });
});
