import { Router } from 'express';
import { importPreviewSchema, importProductsSchema, importSearchSchema } from '@temo/shared';
import { parsePage } from '../../core/pagination';
import { currentUser } from '../../http/context';
import { idOf, parse } from '../../http/validation';
import type { ImportService } from './import.service';

/** Mounted under /admin/import, so only administrators reach it. */
export function createImportRouter(imports: ImportService) {
  const r = Router();
  r.get('/stores', (_req, res) => { res.json({ items: imports.stores(), pkrPerUsd: imports.pkrPerUsd }); });
  r.get('/search', async (req, res) => { const q = parse(importSearchSchema, req.query); res.json(await imports.search(q.store, q.q, q.page)); });
  r.post('/preview', async (req, res) => { res.json(await imports.preview(parse(importPreviewSchema, req.body).url)); });
  r.post('/', async (req, res) => { res.status(201).json(await imports.import(currentUser(req).id, parse(importProductsSchema, req.body))); });
  r.get('/products', async (req, res) => { res.json(await imports.listImported(parsePage(req.query))); });
  r.post('/products/:id/refresh', async (req, res) => { res.json(await imports.refresh(currentUser(req).id, idOf(req.params.id))); });
  return r;
}
