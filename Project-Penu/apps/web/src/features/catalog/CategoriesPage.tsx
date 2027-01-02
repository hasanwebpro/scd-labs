import { Glyph } from '../../components/ui/Glyph';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { PageLoader } from '../../components/ui/Feedback';

export default function CategoriesPage() {
  const { data } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 300_000 });
  if (!data) return <PageLoader />;
  return (
    <div className="container-x py-6">
      <h1 className="mb-5 text-[22px] font-extrabold">All categories</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {data.items.map((c) => (
          <div key={c.id} className="card p-4">
            <Link to={`/category/${c.slug}`} className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-2xl"><Glyph name={c.icon} /></span><span className="font-bold hover:underline">{c.name}</span></Link>
            {c.children && c.children.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">{c.children.map((ch) => <Link key={ch.id} to={`/category/${ch.slug}`} className="rounded-full bg-[#f5f5f5] px-3 py-1 text-[12px] hover:bg-[#eaeaea]">{ch.name}</Link>)}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
