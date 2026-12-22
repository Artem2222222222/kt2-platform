/**
 * Каркас раздела (Ф7, Ф8): меню роли всегда на виду.
 *
 * Кнопки «Меню» больше нет: она была видна и на широком экране (правило
 * `.button` перекрывало `display: none`) и при этом ничего не меняла — меню
 * и так отрисовано. Скрывать навигацию за кнопкой незачем, а на узком экране
 * меню переносится в строку.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../test/renderWithProviders';
import { RoleLayout } from './RoleLayout';

describe('RoleLayout', () => {
  it('показывает меню роли и не прячет его за кнопкой', () => {
    renderWithProviders(
      <RoleLayout
        title="Кладовщик"
        nav={[
          { to: '/storekeeper', label: 'Обзор', end: true },
          { to: '/storekeeper/documents', label: 'Документы' },
        ]}
      />,
      { basePath: '/storekeeper', initialEntries: ['/storekeeper/documents'] },
    );

    expect(screen.getByRole('navigation', { name: /Разделы роли/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Документы' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Меню' })).toBeNull();
  });
});
