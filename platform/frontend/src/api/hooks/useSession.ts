/**
 * Сессия пользователя: токены, вход, выход и запрос «кто я».
 *
 * Токены читаются через `useSyncExternalStore`, поэтому выход в одной вкладке
 * или истечение сессии сразу перерисовывают интерфейс — вручную ничего
 * разносить по компонентам не нужно.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { login, logout, type Credentials } from '../client';
import { fetchCurrentUser } from '../endpoints';
import { queryKeys } from '../keys';
import { getTokensSnapshot, subscribeTokens, type Tokens } from '../tokens';
import type { UserDto } from '../types';

export function useTokens(): Tokens | null {
  return useSyncExternalStore(subscribeTokens, getTokensSnapshot, () => null);
}

/**
 * Текущий пользователь и его роли: по этому запросу строится меню.
 *
 * `enabled: false` нужен на публичных страницах (вход, «Нет доступа»),
 * где запрос без токена заведомо вернул бы 401.
 */
export function useCurrentUser(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.me(),
    queryFn: fetchCurrentUser,
    enabled: options.enabled ?? true,
  });
}

export interface LoginResult {
  user: UserDto;
}

/** Вход: получает пару токенов и сразу подтягивает профиль с ролями. */
export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation<UserDto, Error, Credentials>({
    mutationFn: async (credentials) => {
      await login(credentials);
      return queryClient.fetchQuery({
        queryKey: queryKeys.me(),
        queryFn: fetchCurrentUser,
        staleTime: 0,
      });
    },
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.me(), user);
    },
  });
}

/** Выход: токены стираются, кэш серверных данных очищается целиком. */
export function useLogout() {
  const queryClient = useQueryClient();

  return useCallback(() => {
    logout();
    queryClient.clear();
  }, [queryClient]);
}
