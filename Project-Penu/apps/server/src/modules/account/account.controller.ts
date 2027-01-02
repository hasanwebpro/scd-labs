import { Router } from 'express';
import { addressSchema, updateProfileSchema } from '@temo/shared';
import { currentUser } from '../../http/context';
import { requireAuth } from '../../http/middleware/auth';
import { idOf, parse } from '../../http/validation';
import type { AccountService } from './account.service';

export function createAccountRouter(account: AccountService) {
  const r = Router();
  r.use(requireAuth);
  r.patch('/profile', async (req, res) => { res.json({ user: await account.updateProfile(currentUser(req).id, parse(updateProfileSchema, req.body)) }); });
  r.get('/addresses', async (req, res) => { res.json({ items: await account.listAddresses(currentUser(req).id) }); });
  r.post('/addresses', async (req, res) => { res.status(201).json(await account.addAddress(currentUser(req).id, parse(addressSchema, req.body))); });
  r.put('/addresses/:id', async (req, res) => { res.json(await account.updateAddress(currentUser(req).id, idOf(req.params.id), parse(addressSchema, req.body))); });
  r.delete('/addresses/:id', async (req, res) => { await account.deleteAddress(currentUser(req).id, idOf(req.params.id)); res.status(204).end(); });
  return r;
}
