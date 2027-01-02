import { productInputSchema, type ProductInput } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { adminApi, catalogApi, sellerApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/Feedback';
import { Checkbox, Field, Input, Select, Textarea } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { centsToDollars, dollarsToCents, errorMessage } from '../../lib/utils';

interface VariantRow { id?: number; sku: string; attrs: string; price: string; compareAt: string; stock: string }
const parseAttrs = (s: string) => Object.fromEntries(s.split(',').map((p) => p.split(':').map((x) => x.trim())).filter(([k, v]) => k && v)) as Record<string, string>;
const fmtAttrs = (a: Record<string, string>) => Object.entries(a).map(([k, v]) => `${k}: ${v}`).join(', ');

/**
 * Create / edit a listing: details, images (upload or URL), and a SKU matrix with price & stock.
 * Sellers edit their own listings; under /admin the same form edits any listing.
 */
export default function ProductEditorPage() {
  const { id } = useParams();
  const editing = !!id;
  const isAdmin = useLocation().pathname.startsWith('/admin');
  const listPath = isAdmin ? '/admin/products' : '/seller/products';
  const [sellerId, setSellerId] = useState(0);
  const stores = useQuery({ queryKey: ['admin-stores'], queryFn: () => adminApi.sellers({ status: 'ACTIVE' }), enabled: isAdmin && !editing });
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const cats = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 300_000 });
  const existing = useQuery({ queryKey: ['seller-product', id], queryFn: () => (isAdmin ? adminApi.product(Number(id)) : sellerApi.product(Number(id))), enabled: editing });
  const [f, setF] = useState({ title: '', description: '', categoryId: 0, tags: '', freeShipping: true, status: 'ACTIVE' as ProductInput['status'] });
  const [images, setImages] = useState<string[]>([]);
  const [imgUrl, setImgUrl] = useState('');
  const [rows, setRows] = useState<VariantRow[]>([{ sku: '', attrs: '', price: '', compareAt: '', stock: '10' }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [matrix, setMatrix] = useState({ a: 'Color', av: '', b: 'Size', bv: '' });

  useEffect(() => {
    const p = existing.data;
    if (!p) return;
    setF({ title: p.title, description: p.description, categoryId: p.category.id, tags: p.tags.join(', '), freeShipping: p.freeShipping, status: (p.status === 'BANNED' ? 'INACTIVE' : p.status ?? 'ACTIVE') as ProductInput['status'] });
    setImages(p.images);
    setRows(p.variants.map((v) => ({ id: v.id, sku: v.sku, attrs: fmtAttrs(v.attributes), price: centsToDollars(v.price), compareAt: centsToDollars(v.compareAtPrice), stock: String(v.stock) })));
  }, [existing.data]);

  const upload = useMutation({ mutationFn: sellerApi.uploadImage, onSuccess: (r) => setImages((x) => [...x, r.url].slice(0, 8)), onError: (e) => toast(errorMessage(e), 'error') });
  const save = useMutation({
    mutationFn: (input: ProductInput) => {
      if (editing) return isAdmin ? adminApi.updateProduct(Number(id), input) : sellerApi.updateProduct(Number(id), input);
      return isAdmin ? adminApi.createProduct({ ...input, sellerId }) : sellerApi.createProduct(input);
    },
    onSuccess: (p) => { qc.invalidateQueries({ queryKey: ['seller-products'] }); qc.invalidateQueries({ queryKey: ['admin-products'] }); toast(editing ? 'Product updated' : 'Product published'); navigate(editing ? listPath : `/product/${p.slug}`); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });

  if ((editing && !existing.data) || !cats.data) return <PageLoader />;
  const flatCats = cats.data.items.flatMap((c) => [c, ...(c.children ?? []).map((ch) => ({ ...ch, name: `— ${ch.name}` }))]);

  const generateMatrix = () => {
    const a = matrix.av.split(',').map((x) => x.trim()).filter(Boolean);
    const b = matrix.bv.split(',').map((x) => x.trim()).filter(Boolean);
    const combos = a.length ? a.flatMap((x) => (b.length ? b.map((y) => `${matrix.a}: ${x}, ${matrix.b}: ${y}`) : [`${matrix.a}: ${x}`])) : b.map((y) => `${matrix.b}: ${y}`);
    if (!combos.length) return;
    const base = rows[0] ?? { price: '', compareAt: '', stock: '10' };
    const prefix = (f.title.replace(/[^A-Za-z0-9]/g, '').slice(0, 6) || 'SKU').toUpperCase();
    setRows(combos.map((c, i) => ({ sku: `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}-${i + 1}`, attrs: c, price: base.price, compareAt: base.compareAt, stock: base.stock })));
  };

  const submit = () => {
    const input = {
      title: f.title, description: f.description, categoryId: Number(f.categoryId), images, freeShipping: f.freeShipping, status: f.status,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
      variants: rows.map((r) => ({ id: r.id, sku: r.sku.trim(), attributes: parseAttrs(r.attrs), price: dollarsToCents(r.price || 0), compareAtPrice: r.compareAt ? dollarsToCents(r.compareAt) : null, stock: Number(r.stock || 0) })),
    };
    const parsed = productInputSchema.safeParse(input);
    if (!parsed.success) {
      const errs = Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message]));
      setErrors(errs); toast(Object.values(errs)[0] ?? 'Check the form', 'error'); return;
    }
    if (isAdmin && !editing && !sellerId) { toast('Choose a store for this product', 'error'); return; }
    setErrors({});
    save.mutate(parsed.data);
  };
  const setRow = (i: number, k: keyof VariantRow, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-[22px] font-extrabold">{editing ? 'Edit product' : 'Add a new product'}</h1>
      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Basic information</h2>
        <Field label="Title" error={errors.title} hint="Describe the item like shoppers search: type, key feature, material, use."><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={160} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {isAdmin && !editing && (
            <Field label="Store"><Select value={sellerId} onChange={(e) => setSellerId(Number(e.target.value))}><option value={0}>Choose a store</option>{stores.data?.items.map((s) => <option key={s.id} value={s.id}>{s.storeName}</option>)}</Select></Field>
          )}
          <Field label="Category" error={errors.categoryId}><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })}><option value={0}>Choose a category</option>{flatCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Listing status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProductInput['status'] })}><option value="ACTIVE">Active (visible)</option><option value="INACTIVE">Inactive (hidden)</option><option value="DRAFT">Draft</option></Select></Field>
        </div>
        <Field label="Description" error={errors.description}><Textarea rows={6} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={5000} /></Field>
        <Field label="Search tags (comma separated)"><Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="hoodie, fleece, winter" /></Field>
        <Checkbox checked={f.freeShipping} onChange={(v) => setF({ ...f, freeShipping: v })} label="Eligible for free shipping" />
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Images <span className="text-[12px] font-normal text-muted">(up to 8; first image is the cover)</span></h2>
        {errors.images && <p className="text-[12px] text-danger">{errors.images}</p>}
        <div className="flex flex-wrap gap-3">
          {images.map((src, i) => (
            <div key={src + i} className="group relative h-24 w-24 overflow-hidden rounded-lg border border-line">
              <img src={src} alt="" className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] text-white">Cover</span>}
              <button type="button" aria-label="Remove image" className="absolute right-1 top-1 hidden rounded-full bg-white p-1 shadow group-hover:block" onClick={() => setImages(images.filter((_, j) => j !== i))}><Trash2 size={12} /></button>
            </div>
          ))}
          <button type="button" className="grid h-24 w-24 place-items-center rounded-lg border-2 border-dashed border-[#ccc] text-muted hover:border-brand hover:text-brand" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
            <span className="flex flex-col items-center text-[12px]"><ImagePlus size={22} />{upload.isPending ? 'Uploading…' : 'Upload'}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ''; }} />
        </div>
        <div className="flex max-w-lg gap-2"><Input aria-label="Image address" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="…or paste an image URL" /><Button type="button" variant="outline" onClick={() => { if (imgUrl.trim()) { setImages([...images, imgUrl.trim()].slice(0, 8)); setImgUrl(''); } }}>Add</Button></div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Variants, price & inventory</h2>
        <div className="flex flex-wrap items-end gap-2 rounded-lg bg-[#fafafa] p-3 text-[13px]">
          <Field label="Option 1"><Input className="h-9 w-24" value={matrix.a} onChange={(e) => setMatrix({ ...matrix, a: e.target.value })} /></Field>
          <Field label="Values"><Input className="h-9 w-44" value={matrix.av} onChange={(e) => setMatrix({ ...matrix, av: e.target.value })} placeholder="Red, Blue" /></Field>
          <Field label="Option 2"><Input className="h-9 w-24" value={matrix.b} onChange={(e) => setMatrix({ ...matrix, b: e.target.value })} /></Field>
          <Field label="Values"><Input className="h-9 w-44" value={matrix.bv} onChange={(e) => setMatrix({ ...matrix, bv: e.target.value })} placeholder="S, M, L" /></Field>
          <Button type="button" size="sm" variant="dark" onClick={generateMatrix}><Wand2 size={14} />Generate SKUs</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>SKU</th><th>Options (Name: value, …)</th><th>Price $</th><th>Original $</th><th>Stock</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td><Input aria-label="SKU" className="h-8 w-36" value={r.sku} onChange={(e) => setRow(i, 'sku', e.target.value)} invalid={!!errors[`variants.${i}.sku`]} /></td>
                  <td><Input aria-label="Options" className="h-8 w-56" value={r.attrs} onChange={(e) => setRow(i, 'attrs', e.target.value)} placeholder="Color: Red, Size: M" /></td>
                  <td><Input aria-label="Price" className="h-8 w-24" type="number" min="0.01" step="0.01" value={r.price} onChange={(e) => setRow(i, 'price', e.target.value)} invalid={!!errors[`variants.${i}.price`]} /></td>
                  <td><Input aria-label="Compare-at price" className="h-8 w-24" type="number" min="0" step="0.01" value={r.compareAt} onChange={(e) => setRow(i, 'compareAt', e.target.value)} /></td>
                  <td><Input aria-label="Stock" className="h-8 w-20" type="number" min="0" step="1" value={r.stock} onChange={(e) => setRow(i, 'stock', e.target.value)} /></td>
                  <td><button type="button" aria-label="Remove variant" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="disabled:opacity-30"><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setRows([...rows, { sku: '', attrs: '', price: rows[0]?.price ?? '', compareAt: '', stock: '10' }])}><Plus size={14} />Add variant</Button>
      </section>
      <div className="flex gap-2"><Button size="lg" onClick={submit} loading={save.isPending}>{editing ? 'Save changes' : 'Publish product'}</Button><Button size="lg" variant="outline" onClick={() => navigate(listPath)}>Cancel</Button></div>
    </div>
  );
}
