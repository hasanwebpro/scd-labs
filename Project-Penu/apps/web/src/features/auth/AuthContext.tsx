import type { UserDTO } from '@temo/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { authApi } from '../../api/endpoints';
import { guestCart } from '../cart/guestCart';
import { cartApi } from '../../api/endpoints';

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserDTO>;
  register: (name: string, email: string, password: string) => Promise<UserDTO>;
  logout: () => Promise<void>;
  refresh: () => Promise<unknown>;
}

const AuthCtx = createContext<AuthState | null>(null);

/** Session state comes from the server (httpOnly cookie); the guest cart is merged on sign-in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: authApi.me, staleTime: 60_000 });

  const afterSignIn = useCallback(async (user: UserDTO) => {
    const items = guestCart.read();
    if (items.length) { await cartApi.merge(items).catch(() => undefined); guestCart.clear(); }
    qc.setQueryData(['me'], { user });
    await qc.invalidateQueries();
    return user;
  }, [qc]);

  const value = useMemo<AuthState>(() => ({
    user: me.data?.user ?? null,
    loading: me.isLoading,
    login: async (email, password) => afterSignIn((await authApi.login({ email, password })).user),
    register: async (name, email, password) => afterSignIn((await authApi.register({ name, email, password })).user),
    logout: async () => { await authApi.logout(); qc.setQueryData(['me'], { user: null }); qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' }); },
    refresh: () => qc.invalidateQueries({ queryKey: ['me'] }),
  }), [me.data, me.isLoading, afterSignIn, qc]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
