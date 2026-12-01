/** @vitest-environment jsdom */
import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SettlementConfigurationSheet from '@/domains/budget/components/SettlementConfigurationSheet.vue';
import { ASelect } from '@/domains/ui';

const mocks = vi.hoisted(() => ({
  refreshAll: vi.fn().mockResolvedValue(undefined),
  getConfiguration: vi.fn().mockResolvedValue({
    is_enabled: false,
    activation_date: null,
    baseline_date: null,
    start_date: null,
    can_rebaseline: true,
    base_currency: 'EUR',
    readiness_status: 'not_checked',
    readiness_checked_at: null,
    accounts: [
      {
        id: 1,
        asset_id: 2,
        asset_name: 'Cuenta Compartida',
        role: 'operating',
        member_id: null,
        member_name: null,
        currency: 'EUR',
        is_primary: false,
        accepted_physical_balance: null,
        modeled_balance_at_activation: null,
        wallet_difference: null,
      },
      {
        id: 2,
        asset_id: 1,
        asset_name: 'Cuenta Pablo',
        role: 'personal_destination',
        member_id: 1,
        member_name: 'Pablo',
        currency: 'EUR',
        is_primary: true,
        accepted_physical_balance: null,
        modeled_balance_at_activation: null,
        wallet_difference: null,
      },
      {
        id: 3,
        asset_id: 82,
        asset_name: 'Cuenta Ana',
        role: 'personal_destination',
        member_id: 2,
        member_name: 'Ana',
        currency: 'EUR',
        is_primary: true,
        accepted_physical_balance: null,
        modeled_balance_at_activation: null,
        wallet_difference: null,
      },
      {
        id: 10,
        asset_id: 87,
        asset_name: 'Monedero Compartido',
        role: 'physical_cash',
        member_id: null,
        member_name: null,
        currency: 'EUR',
        is_primary: false,
        accepted_physical_balance: '178.72',
        modeled_balance_at_activation: null,
        wallet_difference: null,
      },
    ],
    opening_adjustments: [],
    opening_balances: [],
    normalization_transactions: [],
  }),
  saveConfiguration: vi.fn(),
  addAccount: vi.fn(),
  replaceOperating: vi.fn(),
  saveOperatingReserveAdjustment: vi.fn(),
  rebaseline: vi.fn(),
  getReadiness: vi.fn().mockResolvedValue({
    status: 'blocked',
    is_enabled: false,
    activation_date: null,
    baseline_date: '2026-08-14',
    start_date: null,
    base_currency: 'EUR',
    target_period: { year: 2026, month: 8 },
    blockers: [{ code: 'income_missing_ownership', entry_id: 47, name: 'Dividendos' }],
    warnings: [],
    wallet_reconciliations: [
      {
        account_id: 10,
        asset_id: 87,
        asset_name: 'Monedero Compartido',
        currency: 'EUR',
        balance_date: '2026-08-14',
        modeled_balance: '178.72',
        accepted_physical_balance: '178.72',
        difference: '0.00',
        normalization_recorded: false,
      },
    ],
    wallet_normalization_candidates: [],
    allocation_coverage: [],
  }),
}));

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: { to: { type: Object, required: true } },
  template: '<a><slot /></a>',
});

vi.mock('@/domains/people/store', () => ({
  usePeopleStore: () => ({
    members: [
      { id: 1, name: 'Pablo' },
      { id: 2, name: 'Ana' },
    ],
    activeAdults: [
      { id: 1, name: 'Pablo' },
      { id: 2, name: 'Ana' },
    ],
    fetchMembers: vi.fn(),
  }),
}));

vi.mock('@/domains/net-worth/store', () => ({
  useNetWorthStore: () => ({
    assets: [
      {
        id: 2,
        name: 'Cuenta Compartida',
        category: 'cash',
        subcategory: 'bank_account',
        currency: 'EUR',
        amount: '1000.00',
        effective_amount: '1000.00',
        ownership_ref: 3,
        is_active: true,
      },
      {
        id: 1,
        name: 'Cuenta Pablo',
        category: 'cash',
        subcategory: 'bank_account',
        currency: 'EUR',
        amount: '100.00',
        effective_amount: '100.00',
        ownership_ref: 1,
        is_active: true,
      },
      {
        id: 82,
        name: 'Cuenta Ana',
        category: 'cash',
        subcategory: 'bank_account',
        currency: 'EUR',
        amount: '200.00',
        effective_amount: '200.00',
        ownership_ref: 2,
        is_active: true,
      },
      {
        id: 90,
        name: 'Cuenta Santander Compartida',
        category: 'cash',
        subcategory: 'bank_account',
        currency: 'EUR',
        amount: '0.00',
        effective_amount: '0.00',
        ownership_ref: 3,
        is_active: true,
      },
      {
        id: 87,
        name: 'Monedero Compartido',
        category: 'cash',
        subcategory: 'wallet',
        currency: 'EUR',
        amount: '-947.25',
        effective_amount: '325.31',
        ownership_ref: 3,
        is_active: true,
      },
    ],
    ownerships: [
      { id: 1, kind: 'individual', member: { id: 1, name: 'Pablo' } },
      { id: 2, kind: 'individual', member: { id: 2, name: 'Ana' } },
      { id: 3, kind: 'shared', member: null },
    ],
    refreshAll: mocks.refreshAll,
  }),
}));

vi.mock('@/domains/budget/api', () => ({
  activateSettlement: vi.fn(),
  addSettlementAccount: mocks.addAccount,
  disableSettlement: vi.fn(),
  getSettlementConfiguration: mocks.getConfiguration,
  getSettlementReadiness: mocks.getReadiness,
  rebaselineSettlement: mocks.rebaseline,
  replaceSettlementOperatingAccount: mocks.replaceOperating,
  saveOperatingReserveAdjustment: mocks.saveOperatingReserveAdjustment,
  saveSettlementConfiguration: mocks.saveConfiguration,
  toBudgetErrorMessage: (reason: unknown) => String(reason),
}));

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

describe('SettlementConfigurationSheet', () => {
  it('inverts an existing adjustment when switching to retain less', async () => {
    const activeConfiguration = {
      ...(await mocks.getConfiguration()),
      is_enabled: true,
      operating_reserve_adjustment: '1000.00',
    };
    mocks.getConfiguration.mockResolvedValueOnce(activeConfiguration);
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const lessButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Retener menos'),
    );
    lessButton!.click();
    const recalculateButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Recalcular reserva'),
    );
    recalculateButton!.click();
    await flushPromises();

    expect(mocks.saveOperatingReserveAdjustment).toHaveBeenCalledWith({
      operating_reserve_adjustment: '-1000.00',
    });
  });

  it('adds a liquidity account to an active settlement after confirming', async () => {
    mocks.getReadiness.mockResolvedValueOnce({
      ...(await mocks.getReadiness()),
      wallet_normalization_candidates: [
        {
          transaction_id: 5,
          booking_date: '2026-09-07',
          description: 'Traspaso por gasolina',
          entries: [],
        },
      ],
    });
    const activeConfiguration = {
      ...(await mocks.getConfiguration()),
      is_enabled: true,
      joinable_asset_ids: [82],
      accounts: (await mocks.getConfiguration()).accounts.filter(
        (row: { asset_id: number }) => row.asset_id !== 82,
      ),
    };
    mocks.getConfiguration.mockResolvedValueOnce(activeConfiguration);
    mocks.addAccount.mockResolvedValue(activeConfiguration);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const wrapper = mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const checks = Array.from(
      document.body.querySelectorAll<HTMLLabelElement>('.mc-settlement-check'),
    );
    const input = (name: string) =>
      checks.find((label) => label.textContent?.includes(name))!.querySelector('input')!;
    expect(checks.some((label) => label.textContent?.includes('Cuenta Compartida'))).toBe(false);
    expect(checks.some((label) => label.textContent?.includes('Cuenta Pablo'))).toBe(false);
    expect(document.body.textContent).not.toContain('Traspaso por gasolina');
    expect(document.body.textContent).toContain('Saldo actual');
    expect(input('Cuenta Ana').disabled).toBe(false);
    input('Cuenta Ana').checked = true;
    input('Cuenta Ana').dispatchEvent(new Event('change', { bubbles: true }));
    await flushPromises();

    expect(confirm).toHaveBeenCalledOnce();
    expect(mocks.addAccount).toHaveBeenCalledWith(82);
    expect(wrapper.emitted('changed')).toHaveLength(1);
    confirm.mockRestore();
  });

  it('requires a counted balance before adding a wallet to an active settlement', async () => {
    const base = await mocks.getConfiguration();
    const configuration = {
      ...base,
      is_enabled: true,
      joinable_asset_ids: [87],
      accounts: base.accounts.filter((row: { asset_id: number }) => row.asset_id !== 87),
    };
    mocks.getConfiguration.mockResolvedValueOnce(configuration);
    mocks.addAccount.mockResolvedValue(configuration);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();
    const label = Array.from(document.body.querySelectorAll('label')).find((row) =>
      row.textContent?.includes('Efectivo contado hoy'),
    )!;
    const balance = label.querySelector('input')!;
    balance.value = '93,71';
    balance.dispatchEvent(new Event('input', { bubbles: true }));
    const wallet = Array.from(
      document.body.querySelectorAll<HTMLLabelElement>('.mc-settlement-check'),
    ).find((row) => row.textContent?.includes('Monedero Compartido'))!;
    const checkbox = wallet.querySelector('input')!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    await flushPromises();
    expect(mocks.addAccount).toHaveBeenCalledWith(87, '93.71');
    confirm.mockRestore();
  });

  it('replaces the operating account of an active settlement after confirming', async () => {
    const base = await mocks.getConfiguration();
    const activeConfiguration = {
      ...base,
      is_enabled: true,
      opening_balances: [
        {
          account_id: 1,
          asset_id: 2,
          member_id: 1,
          member_name: 'Pablo',
          amount: '1000.00',
          currency: 'EUR',
        },
      ],
    };
    mocks.getConfiguration.mockResolvedValueOnce(activeConfiguration);
    mocks.replaceOperating.mockResolvedValue({
      ...activeConfiguration,
      accounts: [
        ...activeConfiguration.accounts.map((row: { asset_id: number }) =>
          row.asset_id === 2 ? { ...row, role: 'allocation_destination' } : row,
        ),
        {
          ...activeConfiguration.accounts[0],
          id: 11,
          asset_id: 90,
          asset_name: 'Cuenta Santander Compartida',
        },
      ],
      rerouted_expense_count: 2,
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const wrapper = mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 11 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const replacement = wrapper
      .findAllComponents(ASelect)
      .find((select) =>
        (select.props('options') as { label: string }[]).some(
          (option) => option.label === 'Elige la nueva cuenta operativa',
        ),
      )!;
    const labels = (replacement.props('options') as { label: string }[]).map((row) => row.label);
    // Ni la operativa actual, ni los destinos personales, ni un monedero pueden sustituirla.
    expect(labels).toEqual(['Elige la nueva cuenta operativa', 'Cuenta Santander Compartida']);
    replacement.vm.$emit('update:modelValue', '90');
    await flushPromises();
    Array.from(document.body.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Sustituir cuenta operativa'))!
      .click();
    await flushPromises();

    expect(confirm).toHaveBeenCalledOnce();
    expect(mocks.replaceOperating).toHaveBeenCalledWith(90);
    expect(wrapper.emitted('changed')).toHaveLength(1);
    expect(document.body.textContent).toContain(
      'Cuenta Santander Compartida es ahora la cuenta operativa. Cuenta Compartida sigue en la liquidación como destino compartido. 2 líneas del presupuesto reservarán en Cuenta Santander Compartida.',
    );
    confirm.mockRestore();
  });

  it('normalizes a numeric reserve adjustment returned by older API responses', async () => {
    mocks.getConfiguration.mockResolvedValueOnce({
      ...(await mocks.getConfiguration()),
      is_enabled: true,
      operating_reserve_adjustment: 0,
    });
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const recalculateButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Recalcular reserva'),
    );
    recalculateButton!.click();
    await flushPromises();

    expect(mocks.saveOperatingReserveAdjustment).toHaveBeenCalledWith({
      operating_reserve_adjustment: '0',
    });
  });

  it('sends a negative reserve adjustment when retaining less on mobile', async () => {
    const activeConfiguration = {
      ...(await mocks.getConfiguration()),
      is_enabled: true,
      operating_reserve_adjustment: '0.00',
    };
    mocks.getConfiguration.mockResolvedValueOnce(activeConfiguration);
    mocks.saveOperatingReserveAdjustment.mockResolvedValue({
      ...activeConfiguration,
      operating_reserve_adjustment: '-1000.00',
    });
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const lessButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Retener menos'),
    );
    lessButton!.click();
    const reserveInput = document.body.querySelector<HTMLInputElement>(
      '.mc-settlement-reserve-direction + .mc-settlement-field input',
    );
    reserveInput!.value = '1000';
    reserveInput!.dispatchEvent(new Event('input', { bubbles: true }));
    const recalculateButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Recalcular reserva'),
    );
    recalculateButton!.click();
    await flushPromises();

    expect(mocks.saveOperatingReserveAdjustment).toHaveBeenCalledWith({
      operating_reserve_adjustment: '-1000',
    });
  });

  it('refreshes cached net worth data and formats the current wallet balance', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-15T12:00:00'));
    const wrapper = mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });

    await flushPromises();

    expect(mocks.refreshAll).toHaveBeenCalledOnce();
    expect(mocks.getReadiness).toHaveBeenCalledWith(2026, 8, '2026-08-14');
    expect(document.body.textContent).toContain('Saldo contable a 14/8/2026: 178,72 €');
    expect(document.body.textContent).toContain('Completa estos puntos antes de activar');
    expect(document.body.textContent).toContain('Abrir partida');
    expect(document.body.textContent).toContain('Dividendos');
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'budget-dashboard',
      query: { editIncome: '47' },
    });
  });

  it('keeps the first included day and checks the previous baseline day', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-15T12:00:00'));
    mocks.saveConfiguration.mockImplementation(async () => mocks.getConfiguration());
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 7 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const dateInput = document.body.querySelector<HTMLInputElement>('input[type="date"]');
    expect(dateInput).not.toBeNull();
    dateInput!.value = '2026-08-20';
    dateInput!.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    const saveButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Guardar y comprobar'),
    );
    expect(saveButton).toBeDefined();
    saveButton!.click();
    await flushPromises();

    expect(mocks.saveConfiguration).toHaveBeenCalledOnce();
    expect(mocks.getReadiness).toHaveBeenLastCalledWith(2026, 8, '2026-08-19');
    expect(dateInput!.value).toBe('2026-08-20');
  });

  it('requires confirmation and sends an explicit rebaseline payload', async () => {
    const activeConfiguration = {
      ...(await mocks.getConfiguration()),
      is_enabled: true,
      activation_date: '2026-08-15',
      baseline_date: '2026-08-15',
      start_date: '2026-08-16',
      can_rebaseline: true,
      opening_balances: [
        {
          account_id: 10,
          asset_id: 87,
          member_id: 1,
          member_name: 'Pablo',
          amount: '178.72',
          currency: 'EUR',
        },
      ],
    };
    mocks.getConfiguration.mockResolvedValue(activeConfiguration);
    mocks.rebaseline.mockResolvedValue(activeConfiguration);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mount(SettlementConfigurationSheet, {
      attachTo: document.body,
      props: { open: true, year: 2026, month: 8 },
      global: { stubs: { RouterLink: RouterLinkStub } },
    });
    await flushPromises();

    const rebaselineButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Recalibrar apertura'),
    );
    rebaselineButton!.click();
    await flushPromises();
    const confirmButton = Array.from(document.body.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Confirmar recalibración'),
    );
    confirmButton!.click();
    await flushPromises();

    expect(window.confirm).toHaveBeenCalledOnce();
    expect(mocks.rebaseline).toHaveBeenCalledWith({
      start_date: '2026-08-16',
      wallet_balances: [{ asset_id: 87, accepted_physical_balance: '178.72' }],
      opening_adjustments: [],
      normalization_transaction_ids: [],
    });
  });
});
