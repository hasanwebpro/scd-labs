import { TICKET_CATEGORIES } from '@temo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { adminApi, orderApi, supportApi } from '../../api/endpoints';
import { Button } from '../../components/ui/Button';
import { PageLoader, StatusBadge } from '../../components/ui/Feedback';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, errorMessage, formatDateTime, titleCase } from '../../lib/utils';
import { useAuth } from '../auth/AuthContext';

const FAQ = [
  ['How long does shipping take?', 'Standard shipping takes 7–12 business days and is free on orders over $10. Express shipping takes 3–6 business days and is free over $49.'],
  ['How do I return an item?', 'Open the order in "Your orders", choose "Return / refund", pick the items and a reason. Returns are free within 90 days of delivery.'],
  ['When will I get my refund?', 'Approved refunds are issued immediately: to your Penu credit balance instantly, or to your original card (demo processor).'],
  ['Can I cancel my order?', 'Yes — you can cancel any order that has not shipped yet from the order page. Payments are refunded automatically.'],
  ['Is my payment real?', 'No. This is a university project with a demo payment processor. Use the test card 4242 4242 4242 4242.'],
];

export function SupportPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState<number | null>(0);
  const [form, setForm] = useState({ subject: params.get('topic') === 'feedback' ? 'Feedback about Penu' : (params.get('subject') ?? '').slice(0, 120), category: params.get('orderId') ? 'ORDER' : 'OTHER', orderId: params.get('orderId') ?? '', message: '' });
  const tickets = useQuery({ queryKey: ['tickets'], queryFn: supportApi.list, enabled: !!user });
  const orders = useQuery({ queryKey: ['orders', 'support'], queryFn: () => orderApi.list({ page: 1 }), enabled: !!user });
  const create = useMutation({
    mutationFn: supportApi.open,
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['tickets'] }); toast('Request sent. Our team will reply here.'); navigate(`/support/tickets/${t.id}`); },
    onError: (e) => toast(errorMessage(e), 'error'),
  });
  return (
    <div className="container-x grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <div className="rounded-2xl bg-gradient-to-r from-[#1a1a1a] to-[#333] p-6 text-white"><h1 className="text-[26px] font-extrabold">Penu Support Center</h1><p className="text-[#ccc]">We're here to help with orders, shipping, returns and payments.</p></div>
        <section><h2 className="mb-2 text-[18px] font-bold">Frequently asked questions</h2>
          <div className="card divide-y divide-line">
            {FAQ.map(([q, a], i) => (
              <div key={q}>
                <button className="flex w-full items-center justify-between px-4 py-3 text-left font-semibold" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>{q}<ChevronDown size={16} className={cn('transition', open === i && 'rotate-180')} /></button>
                {open === i && <p className="px-4 pb-3 text-[14px] text-[#555]">{a}</p>}
              </div>
            ))}
          </div>
        </section>
        {user && (
          <section><h2 className="mb-2 text-[18px] font-bold">Your requests</h2>
            {tickets.data?.items.length ? (
              <div className="card divide-y divide-line">
                {tickets.data.items.map((t) => (
                  <Link key={t.id} to={`/support/tickets/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#fafafa]">
                    <div className="min-w-0"><div className="font-semibold">{t.subject}</div><div className="truncate text-[12px] text-muted">{t.lastMessage}</div></div>
                    <div className="shrink-0 text-right"><StatusBadge status={t.status} /><div className="text-[11px] text-muted">{formatDateTime(t.updatedAt)}</div></div>
                  </Link>
                ))}
              </div>
            ) : <p className="text-muted">No support requests yet.</p>}
          </section>
        )}
      </div>
      <aside className="card h-fit p-5">
        <h2 className="mb-3 text-[18px] font-bold">Contact us</h2>
        {!user ? <div className="text-[14px]"><Link to="/login?next=/support" className="font-semibold text-brand underline">Sign in</Link> to send a request and track replies.</div> : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate({ subject: form.subject, category: form.category, orderId: form.orderId ? Number(form.orderId) : null, message: form.message }); }}>
            <Field label="Topic"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</Select></Field>
            <Field label="Related order (optional)"><Select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}><option value="">None</option>{orders.data?.items.map((o) => <option key={o.id} value={o.id}>{o.orderNumber}</option>)}</Select></Field>
            <Field label="Subject"><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} minLength={4} maxLength={120} required /></Field>
            <Field label="How can we help?"><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} minLength={5} required /></Field>
            <Button type="submit" block loading={create.isPending}>Send request</Button>
          </form>
        )}
      </aside>
    </div>
  );
}

/** Conversation view shared by shoppers (/support) and staff (admin); `staff` selects the API port. */
export function TicketThread({ id, staff = false }: { id: number; staff?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState('');
  const api = staff
    ? { get: () => adminApi.ticket(id), reply: (b: string) => adminApi.replyTicket(id, b), status: (s: string) => adminApi.setTicketStatus(id, s) }
    : { get: () => supportApi.get(id), reply: (b: string) => supportApi.reply(id, b), status: (s: string) => supportApi.setStatus(id, s) };
  const q = useQuery({ queryKey: ['ticket', id, staff], queryFn: api.get, refetchInterval: 15_000 });
  const reply = useMutation({ mutationFn: api.reply, onSuccess: (t) => { qc.setQueryData(['ticket', id, staff], t); qc.invalidateQueries({ queryKey: [staff ? 'admin-tickets' : 'tickets'] }); setBody(''); }, onError: (e) => toast(errorMessage(e), 'error') });
  const status = useMutation({ mutationFn: api.status, onSuccess: (t) => { qc.setQueryData(['ticket', id, staff], t); qc.invalidateQueries({ queryKey: [staff ? 'admin-tickets' : 'tickets'] }); toast('Status updated'); } });
  const t = q.data;
  if (!t) return <PageLoader />;
  return (
    <div className="card flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <div><div className="text-[16px] font-bold">{t.subject}</div><div className="text-[12px] text-muted">{titleCase(t.category)}{t.orderNumber ? ` · Order ${t.orderNumber}` : ''}{staff && t.customerName ? ` · ${t.customerName}` : ''}</div></div>
        <div className="flex items-center gap-2"><StatusBadge status={t.status} />
          {t.status !== 'CLOSED' && <Button size="sm" variant="outline" onClick={() => status.mutate(staff ? 'RESOLVED' : 'CLOSED')}>{staff ? 'Mark resolved' : 'Close request'}</Button>}
          {staff && t.status !== 'CLOSED' && <Button size="sm" variant="ghost" onClick={() => status.mutate('CLOSED')}>Close</Button>}
        </div>
      </div>
      <div className="max-h-[480px] space-y-3 overflow-y-auto p-4">
        {t.messages?.map((m) => (
          <div key={m.id} className={cn('flex', m.isStaff === staff ? 'justify-end' : 'justify-start')}>
            <div className={cn('max-w-[80%] rounded-2xl px-4 py-2 text-[14px]', m.isStaff ? 'bg-brand-soft' : 'bg-[#f2f2f2]')}>
              <div className="mb-0.5 text-[11px] font-semibold text-muted">{m.authorName} · {formatDateTime(m.createdAt)}</div>
              <div className="whitespace-pre-line">{m.body}</div>
            </div>
          </div>
        ))}
      </div>
      {t.status !== 'CLOSED' ? (
        <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); if (body.trim()) reply.mutate(body.trim()); }}>
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type your message" />
          <Button type="submit" loading={reply.isPending} aria-label="Send"><Send size={16} /></Button>
        </form>
      ) : <div className="border-t border-line p-3 text-center text-[13px] text-muted">This conversation is closed.</div>}
    </div>
  );
}

export function TicketPage() {
  const { id } = useParams();
  return (
    <div className="container-x max-w-3xl py-6">
      <Link to="/support" className="mb-3 inline-block text-[13px] text-muted hover:text-ink">← Support center</Link>
      <TicketThread id={Number(id)} />
    </div>
  );
}
