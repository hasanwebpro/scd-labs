import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { wishlistApi } from '../../api/endpoints';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../auth/AuthContext';

export function useWishlist() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const ids = useQuery({ queryKey: ['wishlist-ids'], queryFn: wishlistApi.ids, enabled: !!user, staleTime: 60_000 });
  const set = new Set(ids.data?.ids ?? []);
  const toggle = useMutation({
    mutationFn: async (productId: number) => {
      if (!user) { navigate(`/login?next=${encodeURIComponent(location.pathname)}`); return; }
      if (set.has(productId)) { await wishlistApi.remove(productId); toast('Removed from wishlist', 'info'); }
      else { await wishlistApi.add(productId); toast('Saved to wishlist'); }
      await qc.invalidateQueries({ queryKey: ['wishlist-ids'] });
      await qc.invalidateQueries({ queryKey: ['wishlist'] });
    },
  });
  return { has: (id: number) => set.has(id), toggle: (id: number) => toggle.mutate(id) };
}
