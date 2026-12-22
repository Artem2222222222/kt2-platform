/**
 * Форма черновика документа: тип, номер, комментарий и строки (Ф5).
 *
 * Строки — динамический список (`useFieldArray`): кладовщик добавляет и убирает
 * позиции. Проверку делает схема Zod из `schemas.ts`, ошибки сервера
 * раскладываются по полям тем же `applyServerErrors`, а кнопка блокируется,
 * пока запрос не завершён, — двойная отправка невозможна.
 *
 * Ячейку в строке можно не указывать: при расходе сервис подберёт её сам,
 * начиная с ячейки с меньшим остатком (сложная часть варианта).
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';

import type { ProductDto, WarehouseCellDto, DocumentWriteInput } from '../../api/types';
import { SelectField, TextareaField, TextField } from '../../components/Field';
import { applyServerErrors } from '../../lib/formErrors';
import { PRODUCT_UNIT_LABEL } from '../../lib/labels';
import {
  documentFormSchema,
  emptyDocumentForm,
  emptyDocumentLine,
  toDocumentPayload,
  type DocumentFormValues,
} from './schemas';

export interface DocumentFormProps {
  products: ProductDto[];
  cells: WarehouseCellDto[];
  /** Внешняя блокировка: запрос создания уже выполняется. */
  pending?: boolean;
  submitLabel?: string;
  onSubmit: (payload: DocumentWriteInput) => Promise<void>;
}

/** Пути, по которым сервер вправе вернуть ошибку конкретного поля. */
export function documentErrorPathAccepted(path: string): boolean {
  if (path === 'doc_type' || path === 'number' || path === 'comment' || path === 'lines') return true;
  return /^lines\.\d+\.(product|cell|quantity)$/.test(path);
}

export function DocumentForm({
  products,
  cells,
  pending = false,
  submitLabel = 'Сохранить черновик',
  onSubmit,
}: DocumentFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: emptyDocumentForm(),
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });
  // useWatch, а не watch: значение подписки безопасно для компилятора React.
  const docType = useWatch({ control, name: 'doc_type' }) ?? 'income';
  const busy = pending || isSubmitting;

  const submit = handleSubmit(async (values) => {
    clearErrors('root');
    try {
      await onSubmit(toDocumentPayload(values));
    } catch (error) {
      applyServerErrors(error, setError, { accepts: documentErrorPathAccepted });
    }
  });

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="form__grid">
        <SelectField id="doc-type" label="Тип документа" required error={errors.doc_type?.message} {...register('doc_type')}>
          <option value="income">Приход</option>
          <option value="outcome">Расход</option>
        </SelectField>

        <TextField
          id="doc-number"
          label="Номер"
          hint="Пусто — сервер присвоит номер сам"
          error={errors.number?.message}
          {...register('number')}
        />
      </div>

      <TextareaField
        id="doc-comment"
        label="Комментарий"
        rows={2}
        error={errors.comment?.message}
        {...register('comment')}
      />

      <fieldset className="fieldset">
        <legend className="fieldset__legend">Строки документа</legend>

        {errors.lines?.message ? (
          <p className="form__error" role="alert">
            {errors.lines.message}
          </p>
        ) : null}

        <ul className="lines">
          {fields.map((field, index) => (
            <li className="lines__item" key={field.id}>
              <SelectField
                id={`line-${index}-product`}
                label={`Товар, строка ${index + 1}`}
                required
                error={errors.lines?.[index]?.product?.message}
                {...register(`lines.${index}.product` as const)}
              >
                <option value="">— выберите товар —</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} · {product.name} ({PRODUCT_UNIT_LABEL[product.unit ?? 'piece']})
                  </option>
                ))}
              </SelectField>

              <SelectField
                id={`line-${index}-cell`}
                label={`Ячейка, строка ${index + 1}`}
                hint={docType === 'outcome' ? 'Пусто — подберём автоматически' : 'Можно указать вручную'}
                error={errors.lines?.[index]?.cell?.message}
                {...register(`lines.${index}.cell` as const)}
              >
                <option value="">— без ячейки —</option>
                {cells.map((cell) => (
                  <option key={cell.id} value={cell.id}>
                    {cell.code} · {cell.zone}
                  </option>
                ))}
              </SelectField>

              <TextField
                id={`line-${index}-quantity`}
                label={`Количество, строка ${index + 1}`}
                required
                inputMode="decimal"
                error={errors.lines?.[index]?.quantity?.message}
                {...register(`lines.${index}.quantity` as const)}
              />

              <div className="lines__actions">
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                >
                  Убрать строку {index + 1}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="button"
          onClick={() => append({ ...emptyDocumentLine })}
        >
          Добавить строку
        </button>
      </fieldset>

      {errors.root ? (
        <p className="form__error" role="alert">
          {errors.root.message}
        </p>
      ) : null}

      <div className="form__actions">
        <button type="submit" className="button button--primary" disabled={busy}>
          {busy ? 'Сохраняем…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
