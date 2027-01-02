import type { SellerDTO } from '@temo/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { followApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { errorMessage } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

/** Followers are notified when the store lists something new. */
export function FollowButton({ store, className }: { store: SellerDTO; className?: string }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const toggle = useMutation({
    mutationFn: () => (store.following ? followApi.unfollow(store.id) : followApi.follow(store.id)),
    onSuccess: async () => {
      toast(store.following ? 'Store unfollowed' : 'Store followed. We will tell you about new items.');
      await Promise.all([qc.invalidateQueries({ queryKey: ['store'] }), qc.invalidateQueries({ queryKey: ['product'] })]);
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <Button size="sm" variant={store.following ? 'outline' : 'dark'} className={className} loading={toggle.isPending} aria-pressed={!!store.following}
      onClick={() => (user ? toggle.mutate() : navigate(`/login?next=${encodeURIComponent(pathname)}`))}>
      {store.following ? 'Following' : 'Follow'}
    </Button>
  );
}
