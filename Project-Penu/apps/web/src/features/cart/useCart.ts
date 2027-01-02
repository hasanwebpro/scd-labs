import type { CartDTO } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { cartApi } from '../../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { guestCart } from './guestCart';

/**
 * One cart interface for the UI, two storage strategies: the server cart for signed-in
 * shoppers and a localStorage cart (priced by the API) for guests.
 */
export function useCart() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [guestVersion, setGuestVersion] = useState(0);
  useEffect(() => {
    const bump = () => setGuestVersion((v) => v + 1);
    window.addEventListener('guestcart', bump);
    window.addEventListener('storage', bump);
    return () => { window.removeEventListener('guestcart', bump); window.removeEventListener('storage', bump); };
  }, []);

  const query = useQuery<CartDTO>({
    queryKey: user ? ['cart'] : ['guest-cart', guestVersion],
    queryFn: () => (user ? cartApi.get() : cartApi.preview(guestCart.read())),
    staleTime: 15_000,
  });
  const setCart = (c: CartDTO) => qc.setQueryData(['cart'], c);

  const add = useMutation({
    mutationFn: async ({ variantId, quantity }: { variantId: number; quantity: number }) => {
      if (user) return setCart(await cartApi.add(variantId, quantity));
      guestCart.add(variantId, quantity);
    },
  });
  const update = useMutation({
    mutationFn: async ({ id, quantity, selected }: { id: number; quantity?: number; selected?: boolean }) => {
      if (user) return setCart(await cartApi.update(id, { quantity, selected }));
      if (quantity !== undefined) guestCart.set(id, quantity);
    },
  });
  const remove = useMutation({
    mutationFn: async (ids: number[]) => {
      if (user) return setCart(await cartApi.remove(ids));
      guestCart.remove(ids);
    },
  });
  const selectAll = useMutation({
    mutationFn: async (selected: boolean) => { if (user) setCart(await cartApi.selectAll(selected)); },
  });

  return { cart: query.data, isLoading: query.isLoading, error: query.error, count: query.data?.itemCount ?? 0, add, update, remove, selectAll, isGuest: !user };
}
