/**
 * Кнопки переходов автомата (Ф7).
 *
 * Список переходов приходит из карточки документа (`allowed_transitions`) —
 * своих копий правил у фронтенда нет, поэтому кнопка появляется ровно там, где
 * сервер разрешил переход этому пользователю. Пока запрос выполняется, кнопки
 * заблокированы: второй раз переход не отправится.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { TextareaField } from '../../components/Field';
import { TRANSITION_LABEL } from '../../lib/labels';
import type { DocumentStatus } from '../../api/types';
import {
  selectAllowedTransitions,
  transitionSchema,
  type TransitionValues,
} from './schemas';

export interface DocumentTransitionFormProps {
  /** Значение `allowed_transitions` из API. */
  allowedTransitions: readonly string[];
  pending?: boolean;
  error?: string;
  onTransition: (variables: { target: DocumentStatus; comment: string }) => void;
}

export function DocumentTransitionForm({
  allowedTransitions,
  pending = false,
  error,
  onTransition,
}: DocumentTransitionFormProps) {
  const transitions = selectAllowedTransitions(allowedTransitions);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TransitionValues>({
    resolver: zodResolver(transitionSchema),
    defaultValues: { comment: '' },
  });

  const submitTo = (target: DocumentStatus) =>
    handleSubmit((values) => onTransition({ target, comment: values.comment.trim() }));

  return (
    <section className="section" aria-labelledby="transitions-title">
      <h2 className="section__title" id="transitions-title">
        Действия
      </h2>

      {transitions.length === 0 ? (
        <output className="state__text">
          Для вашей роли переходов из текущего статуса нет: кнопки приходят из
          <code> allowed_transitions</code> и сейчас список пуст.
        </output>
      ) : (
        <form className="form form--inline" onSubmit={(event) => event.preventDefault()} noValidate>
          <TextareaField
            id="transition-comment"
            label="Комментарий к переходу"
            hint="Необязательно: попадёт в журнал переходов документа"
            rows={2}
            error={errors.comment?.message}
            {...register('comment')}
          />

          <div className="form__actions">
            {transitions.map((target) => (
              <button
                key={target}
                type="button"
                className="button button--primary"
                disabled={pending}
                onClick={() => void submitTo(target)()}
              >
                {TRANSITION_LABEL[target]}
              </button>
            ))}
          </div>
        </form>
      )}

      {error ? (
        <p className="form__error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
