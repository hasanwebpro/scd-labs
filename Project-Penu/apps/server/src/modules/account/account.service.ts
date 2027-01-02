import type { AddressDTO, UserDTO } from '@temo/shared';
import { assertFound } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { AuthService } from '../auth/auth.service';
import type { UserRepository } from '../auth/user.repository';
import type { AddressInput, AddressRepository, AddressRow } from './address.repository';

export const toAddressDTO = (a: AddressRow): AddressDTO => ({
  id: a.id, fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2 ?? null, city: a.city, state: a.state,
  postalCode: a.postalCode, country: a.country, isDefault: a.isDefault,
});

/** Profile and address-book use cases for the signed-in shopper. */
export class AccountService {
  constructor(
    private readonly users: UserRepository,
    private readonly addresses: AddressRepository,
    private readonly auth: AuthService,
    private readonly uow: UnitOfWork,
  ) {}

  async updateProfile(userId: number, data: { name: string; phone?: string | null }): Promise<UserDTO> {
    await this.users.update(userId, { name: data.name, phone: data.phone ?? null });
    return await this.auth.me(userId);
  }

  async listAddresses(userId: number): Promise<AddressDTO[]> { return (await this.addresses.listForUser(userId)).map(toAddressDTO); }

  async addAddress(userId: number, input: AddressInput): Promise<AddressDTO> {
    return await this.uow.run(async () => {
      const isFirst = (await this.addresses.listForUser(userId)).length === 0;
      const makeDefault = isFirst || !!input.isDefault;
      if (makeDefault) await this.addresses.clearDefault(userId);
      return toAddressDTO(await this.addresses.create(userId, { ...input, isDefault: makeDefault }));
    });
  }

  async updateAddress(userId: number, id: number, input: AddressInput): Promise<AddressDTO> {
    return await this.uow.run(async () => {
      assertFound(await this.addresses.findForUser(userId, id), 'Address');
      if (input.isDefault) await this.addresses.clearDefault(userId);
      await this.addresses.update(userId, id, input);
      return toAddressDTO((await this.addresses.findForUser(userId, id))!);
    });
  }

  async deleteAddress(userId: number, id: number): Promise<void> {
    await this.uow.run(async () => {
      const existing = assertFound(await this.addresses.findForUser(userId, id), 'Address');
      await this.addresses.delete(userId, id);
      if (existing.isDefault) {
        const next = (await this.addresses.listForUser(userId))[0];
        if (next) await this.addresses.update(userId, next.id, { ...next, isDefault: true });
      }
    });
  }
}
