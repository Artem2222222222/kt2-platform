/**
 * Доступность форм (Ф8): подпись связана с полем, ошибка связана с полем и
 * объявляется, обязательное поле помечено.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SelectField, TextField, TextareaField } from './Field';

describe('TextField', () => {
  it('связывает подпись, подсказку и ошибку с полем', () => {
    render(
      <TextField
        id="sku"
        label="Артикул"
        hint="Латиницей"
        error="Артикул уже занят"
        required
        defaultValue=""
      />,
    );

    const input = screen.getByLabelText(/Артикул/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'sku-hint sku-error');
    expect(screen.getByText('Латиницей')).toHaveAttribute('id', 'sku-hint');
    expect(screen.getByRole('alert')).toHaveTextContent('Артикул уже занят');
  });

  it('без ошибки не помечает поле неверным', () => {
    render(<TextField id="zone" label="Зона" />);

    const input = screen.getByLabelText('Зона');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('SelectField и TextareaField', () => {
  it('select получает подпись и варианты', () => {
    render(
      <SelectField id="status" label="Статус" defaultValue="draft">
        <option value="draft">Черновик</option>
        <option value="posted">Проведён</option>
      </SelectField>,
    );

    expect(screen.getByLabelText('Статус')).toHaveValue('draft');
  });

  it('textarea показывает ошибку и связан с ней', () => {
    render(<TextareaField id="comment" label="Комментарий" error="Слишком длинный" />);

    expect(screen.getByLabelText('Комментарий')).toHaveAttribute(
      'aria-describedby',
      'comment-error',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Слишком длинный');
  });
});
