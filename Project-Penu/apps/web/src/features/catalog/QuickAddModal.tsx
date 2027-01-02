import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Feedback';
import { Modal, QuantityStepper } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { errorMessage, formatMoney } from '../../lib/utils';
import { useCart } from '../cart/useCart';
import { Price } from './ProductCard';
import { VariantPicker, defaultSelection, findVariant } from './VariantPicker';

export function QuickAddModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { data: p } = useQuery({ queryKey: ['product', slug], queryFn: () => catalogApi.product(slug) });
  const [sel, setSel] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  const toast = useToast();
  useEffect(() => { if (p) setSel(defaultSelection(p)); }, [p]);
  const v = p ? findVariant(p, sel) : undefined;

  return (
    <Modal open onClose={onClose} title="Select options" width="max-w-xl">
      {!p ? <PageLoader /> : (
        <div className="space-y-4">
          <div className="flex gap-3">
            <img src={p.images[0]} alt="" className="h-24 w-24 rounded-lg object-cover" />
            <div className="min-w-0">
              <Link to={`/product/${p.slug}`} onClick={onClose} className="line-clamp-2 text-[14px] hover:underline">{p.title}</Link>
              {v && <div className="mt-1 flex items-baseline gap-2"><Price cents={v.effectivePrice} className="text-[20px]" />{(v.compareAtPrice ?? 0) > v.effectivePrice && <span className="text-[13px] text-muted line-through">{formatMoney(v.compareAtPrice!)}</span>}</div>}
              {v && <div className="text-[12px] text-muted">{v.stock > 0 ? `${v.stock} available` : 'Sold out'}</div>}
            </div>
          </div>
          <VariantPicker product={p} selection={sel} onChange={setSel} />
          <div className="flex items-center gap-3"><span className="font-semibold">Qty</span><QuantityStepper value={qty} max={Math.max(1, Math.min(99, v?.stock ?? 1))} onChange={setQty} /></div>
          <Button block size="lg" disabled={!v || v.stock === 0} loading={add.isPending}
            onClick={async () => {
              try { await add.mutateAsync({ variantId: v!.id, quantity: qty }); toast('Added to cart'); onClose(); } catch (e) { toast(errorMessage(e), 'error'); }
            }}>
            {v && v.stock === 0 ? 'Sold out' : 'Add to cart'}
          </Button>
        </div>
      )}
    </Modal>
  );
}
