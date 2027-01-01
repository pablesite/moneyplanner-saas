/** @vitest-environment jsdom */
import { defineComponent } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import BudgetView from '../BudgetView.vue';
import MonthlyCloseView from '../MonthlyCloseView.vue';
import { ASelect } from '@/domains/ui';

vi.mock('vue-chartjs', () => ({
  Bar: { name: 'BarChartStub', template: '<div data-test="chart-stub" />' },
  Doughnut: { name: 'DoughnutChartStub', template: '<div data-test="chart-stub" />' },
  Line: { name: 'LineChartStub', template: '<div data-test="chart-stub" />' },
}));

const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

function formatTestMoney(value: number): string {
  const fixed = value.toFixed(2);
  const [integerPart = '0', decimalPart = '00'] = fixed.split('.');
  const withThousands = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${withThousands},${decimalPart} €`;
}

const mockUseRoute = vi.fn(() => ({ name: 'budget', path: '/presupuesto', query: {} }));
const mockUseRouter = vi.fn(() => ({ push: vi.fn(), replace: vi.fn() }));
const mockCoreApiGet = vi.hoisted(() => vi.fn());
const mockCoreApiPost = vi.hoisted(() => vi.fn());
const mockCoreApiPatch = vi.hoisted(() => vi.fn());
const mockCoreApiDelete = vi.hoisted(() => vi.fn());
const mockIncomeStore = vi.hoisted(() => ({
  entries: { value: [] as unknown[] },
  totalAnnual: { value: 0 },
  loading: { value: false },
  error: { value: null as string | null },
  loadAll: vi.fn(async () => undefined),
}));
const mockExpenseStore = vi.hoisted(() => ({
  entries: { value: [] as unknown[] },
  totalAnnual: { value: 0 },
  loading: { value: false },
  error: { value: null as string | null },
  loadAll: vi.fn(async () => undefined),
}));
const mockAccountingApi = vi.hoisted(() => ({
  getMonthlySummary: vi.fn(async () => ({ data: { fiscal_year: currentYear, months: [] } })),
  getTransactions: vi.fn(async () => ({ data: [] })),
  getBudgetSuggestions: vi.fn(async () => ({
    data: {
      fiscal_year: currentYear,
      lookback_years: 2,
      window_months: 24,
      income: { series: [], categories: [], subcategories: [] },
      expense: { series: [], categories: [], subcategories: [] },
      method_note: '',
    },
  })),
}));
const mockNetWorthApi = vi.hoisted(() => ({
  getAssets: vi.fn(async () => ({ data: [] })),
}));
const mockBudgetAnnualEntriesPage = vi.hoisted(() => ({
  fiscalYear: { value: new Date().getFullYear() },
  showIncomeModal: { value: false },
  showExpenseModal: { value: false },
  annualIncomeEntries: { value: [] as Array<{ id: number; name: string }> },
  annualExpenseEntries: { value: [] as Array<{ id: number; name: string }> },
  incomeModalTitle: { value: 'Nuevo ingreso' },
  expenseModalTitle: { value: 'Nuevo gasto' },
  annualIncomeForm: {},
  annualExpenseForm: {},
  annualIncomeLoading: { value: false },
  annualExpenseLoading: { value: false },
  incomeSubmitLabel: { value: 'Guardar ingreso' },
  expenseSubmitLabel: { value: 'Guardar gasto' },
  incomeCategories: [{ value: 'salary', label: 'Salario' }],
  expenseCategories: [
    { value: 'consumption_expenses', label: 'Gastos' },
    { value: 'financial_investments', label: 'Inversion financiera' },
  ],
  annualSubcategoryOptions: { value: [{ value: 'employee_salary', label: 'Nomina' }] },
  annualExpenseSubcategoryOptions: { value: [{ value: 'living_expenses', label: 'Alimentacion' }] },
  showOwnerField: { value: false },
  ownerOptions: { value: [] },
  showSettlementFields: { value: false },
  showExpenseSettlementFields: { value: false },
  settlementAccountOptions: { value: [] },
  incomeTimeProfileOptions: { value: [{ value: 'structural_recurrent', label: 'Recurrente' }] },
  incomeCashflowRoleOptions: [{ value: 'operating', label: 'Operativo' }],
  annualEventGroupOptions: { value: [] },
  incomeAmountInputPlaceholder: { value: 'Importe anual' },
  expenseAmountInputPlaceholder: { value: 'Importe anual' },
  expenseTimeProfileOptions: [{ value: 'structural_recurrent', label: 'Recurrente' }],
  filteredExpenseCashflowRoleOptions: { value: [{ value: 'operating', label: 'Operativo' }] },
  showExpenseCashflowRoleField: { value: true },
  editingSystemGeneratedLiabilityExpense: { value: false },
  expenseBulkEditHint: { value: '' },
  openIncomeModal: vi.fn(),
  openExpenseModal: vi.fn(),
  patchAnnualIncomeForm: vi.fn(),
  patchAnnualExpenseForm: vi.fn(),
  closeIncomeModal: vi.fn(),
  closeExpenseModal: vi.fn(),
  submitAnnualIncome: vi.fn(),
  submitAnnualExpense: vi.fn(),
  removeAnnualIncome: vi.fn(async () => undefined),
  removeAnnualExpense: vi.fn(async () => undefined),
}));

vi.mock('vue-router', () => ({
  useRoute: () => mockUseRoute(),
  useRouter: () => mockUseRouter(),
}));

vi.mock('@/lib/api', () => ({
  coreApi: {
    get: mockCoreApiGet,
    post: mockCoreApiPost,
    patch: mockCoreApiPatch,
    delete: mockCoreApiDelete,
  },
}));

vi.mock('@/domains/accounting', () => ({
  coreAccountingApi: mockAccountingApi,
}));

vi.mock('@/domains/net-worth/api', () => ({
  coreNetWorthApi: mockNetWorthApi,
  premiumOwnershipApi: { getOwnerships: vi.fn(async () => ({ data: [] })) },
}));

vi.mock('@/domains/budget/taxonomy', () => ({
  incomeCategories: [
    { value: 'salary', label: 'Salario' },
    { value: 'capital_gains', label: 'Ganancias de capital' },
  ],
  incomeSubcategories: [
    { category: 'salary', value: 'employee_salary', label: 'Nomina' },
    {
      category: 'capital_gains',
      value: 'sale_financial_assets',
      label: 'Venta de activos financieros',
    },
  ],
  expenseCategories: [{ value: 'consumption_expenses', label: 'Gastos' }],
  expenseSubcategories: [
    { category: 'consumption_expenses', value: 'living_expenses', label: 'Alimentacion' },
    {
      category: 'financial_investments',
      value: 'deposits_fixed_income',
      label: 'Depositos / renta fija',
    },
  ],
  normalizeExpenseTaxonomy: (category: string, subcategory: string) => ({
    category,
    subcategory:
      category === 'financial_investments' && subcategory === 'index_funds_etf'
        ? 'etf_indexed'
        : subcategory,
  }),
}));

vi.mock('@/domains/budget/annual-entries', async () => ({
  AnnualEntryModalForm: defineComponent({
    name: 'AnnualEntryModalForm',
    template: '<div />',
  }),
  effectiveAnnualAmountForEntry: (entry: {
    amountAnnual: number;
    amountInputPeriod?: 'annual' | 'monthly';
    timeProfile?: string;
    termEndMonth?: number | null;
    termEndYear?: number | null;
    fiscalYear?: number | null;
  }) => {
    const annual = Number(entry.amountAnnual ?? 0);
    if (
      entry.amountInputPeriod === 'monthly' &&
      entry.timeProfile === 'term_recurrent' &&
      entry.fiscalYear != null &&
      (entry.termEndYear == null || entry.termEndYear === entry.fiscalYear)
    ) {
      return Math.round(((annual * Number(entry.termEndMonth ?? 12)) / 12) * 100) / 100;
    }
    return annual;
  },
  useAnnualIncomeStore: () => mockIncomeStore,
  termEntryActiveMonths: (
    await vi.importActual<typeof import('@/domains/budget/annual-entries/annualEntryUtils')>(
      '@/domains/budget/annual-entries/annualEntryUtils',
    )
  ).termEntryActiveMonths,
  useAnnualExpenseStore: () => mockExpenseStore,
}));
vi.mock('@/views/budget/useBudgetAnnualEntriesPage', () => ({
  useBudgetAnnualEntriesPage: () => mockBudgetAnnualEntriesPage,
}));

function makeMonthlySummary(executed = '0.00', overrides: Record<string, unknown> = {}) {
  return {
    fiscal_year: currentYear,
    planned_total: '12000.00',
    executed_total: executed,
    pending_total: '0.00',
    variance_total: '0.00',
    completion_ratio: 0,
    months_with_checkins: 0,
    has_executed_data: executed !== '0.00',
    months: [
      {
        month: currentMonth,
        planned: '1000.00',
        executed,
        pending: '0.00',
        completion_ratio: 0,
        checkins_confirmed: 0,
        checkins_expected: 1,
      },
    ],
    ...overrides,
  };
}

function makeLiquiditySummary(overrides: Record<string, unknown> = {}) {
  return {
    fiscal_year: currentYear,
    month: currentMonth,
    base_currency: 'EUR',
    planned_total: '0.00',
    executed_total: '0.00',
    deviation_total: '0.00',
    completion_ratio: 0,
    checkins_confirmed: 0,
    checkins_expected: 0,
    rows: [],
    ...overrides,
  };
}

function makeMonthlyCloseState(overrides: Record<string, unknown> = {}) {
  return {
    monthly_close: {
      id: 1,
      fiscal_year: currentYear,
      month: currentMonth,
      status: 'draft',
      finalized_at: null,
      locked_at: null,
      income_total_snapshot: null,
      expense_total_snapshot: null,
      liquidity_total_snapshot: null,
      notes: '',
    },
    income: {
      executed: '0.00',
      planned: '0.00',
      coverage_mode: 'none',
      completion_ratio: 0,
    },
    expense: {
      executed: '0.00',
      planned: '0.00',
      coverage_mode: 'none',
      completion_ratio: 0,
    },
    liquidity: {
      current_total: null,
      previous_total: null,
      delta: null,
      completion_ratio: 0,
      has_checkins: false,
    },
    financial_result: {
      eligible_income: '0.00',
      total_outflows: '0.00',
      living_expense: '0.00',
      financial_contributions: '0.00',
      financial_savings: '0.00',
      net_savings: '0.00',
      savings_rate: null,
      real_estate_formation: '0.00',
      tangible_asset_purchases: '0.00',
      debt_principal_repayment: '0.00',
      other_outflows: '0.00',
    },
    has_gaps: false,
    suggestions: {
      income: {},
      expense: {},
    },
    ...overrides,
  };
}

function configureCoreApi(overrides?: {
  incomeCheckins?: unknown[];
  expenseCheckins?: unknown[];
  assets?: unknown[];
  incomeSummaryExecuted?: string;
  expenseSummaryExecuted?: string;
  incomeSummary?: Record<string, unknown>;
  expenseSummary?: Record<string, unknown>;
  liquiditySummary?: Record<string, unknown>;
  monthlyCloseState?: Record<string, unknown>;
}) {
  mockCoreApiGet.mockImplementation(async (url: string) => {
    if (url.startsWith('/api/budget/monthly-close/')) {
      return { data: makeMonthlyCloseState(overrides?.monthlyCloseState ?? {}) };
    }
    if (url === '/api/budget/annual-income/monthly-summary/') {
      return {
        data: overrides?.incomeSummary ?? makeMonthlySummary(overrides?.incomeSummaryExecuted),
      };
    }
    if (url === '/api/budget/annual-expense/monthly-summary/') {
      return {
        data: overrides?.expenseSummary ?? makeMonthlySummary(overrides?.expenseSummaryExecuted),
      };
    }
    if (url === '/api/budget/annual-income-checkins/') {
      return { data: overrides?.incomeCheckins ?? [] };
    }
    if (url === '/api/budget/annual-expense-checkins/') {
      return { data: overrides?.expenseCheckins ?? [] };
    }
    if (url === '/api/net-worth/liquidity/monthly-summary/') {
      return { data: makeLiquiditySummary(overrides?.liquiditySummary ?? {}) };
    }
    if (url === '/api/net-worth/assets/') {
      return { data: overrides?.assets ?? [] };
    }
    throw new Error(`Unexpected GET ${url}`);
  });
}

async function openMonthlyStep(wrapper: ReturnType<typeof mount>, label: string) {
  const button = wrapper.findAll('button').find((candidate) => candidate.text().includes(label));
  await button?.trigger('click');
  await flushPromises();
}

function mountMonthlyCloseView() {
  return mount(MonthlyCloseView, {
    global: {
      stubs: {
        RouterLink: defineComponent({
          name: 'RouterLink',
          template: '<a><slot /></a>',
        }),
      },
    },
  });
}

function mountBudgetView() {
  return mount(BudgetView, {
    global: {
      stubs: {
        RouterLink: defineComponent({
          name: 'RouterLink',
          template: '<a><slot /></a>',
        }),
      },
    },
  });
}

describe('Budget & Monthly close views', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockCoreApiGet.mockReset();
    mockCoreApiPost.mockReset();
    mockCoreApiPatch.mockReset();
    mockCoreApiDelete.mockReset();
    mockCoreApiPost.mockResolvedValue({ data: {} });
    mockCoreApiPatch.mockResolvedValue({ data: {} });
    mockCoreApiDelete.mockResolvedValue({ data: {} });
    mockAccountingApi.getMonthlySummary.mockReset();
    mockAccountingApi.getTransactions.mockReset();
    mockAccountingApi.getBudgetSuggestions.mockReset();
    mockIncomeStore.entries.value = [];
    mockIncomeStore.totalAnnual.value = 0;
    mockExpenseStore.entries.value = [];
    mockExpenseStore.totalAnnual.value = 0;
    mockIncomeStore.loadAll.mockClear();
    mockExpenseStore.loadAll.mockClear();
    mockAccountingApi.getBudgetSuggestions.mockResolvedValue({
      data: {
        fiscal_year: currentYear,
        lookback_years: 2,
        window_months: 24,
        income: { series: [], categories: [], subcategories: [] },
        expense: { series: [], categories: [], subcategories: [] },
        method_note: '',
      },
    } as never);
    mockUseRoute.mockReturnValue({ name: 'budget', path: '/presupuesto', query: {} });
    mockBudgetAnnualEntriesPage.annualIncomeEntries.value = [];
    mockBudgetAnnualEntriesPage.annualExpenseEntries.value = [];
    mockBudgetAnnualEntriesPage.openIncomeModal.mockClear();
    mockBudgetAnnualEntriesPage.openExpenseModal.mockClear();
  });

  it('loads the selected month of a previous year', async () => {
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({ data: { months: [] } } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);
    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    const year = wrapper
      .findAllComponents(ASelect)
      .find((select) => select.vm.$attrs['aria-label'] === 'Año');
    const month = wrapper
      .findAllComponents(ASelect)
      .find((select) => select.vm.$attrs['aria-label'] === 'Mes');
    expect(year).toBeDefined();
    expect(month).toBeDefined();
    year!.vm.$emit('update:modelValue', String(currentYear - 1));
    month!.vm.$emit('update:modelValue', '12');
    await flushPromises();

    expect(mockCoreApiGet).toHaveBeenCalledWith(`/api/budget/monthly-close/${currentYear - 1}/12/`);
    expect(wrapper.text()).toContain(`FY ${currentYear - 1}`);
  });

  it('prioritizes role-aware savings in the monthly close hero', async () => {
    configureCoreApi({
      monthlyCloseState: {
        financial_result: {
          eligible_income: '5000.00',
          total_outflows: '4700.00',
          living_expense: '3000.00',
          financial_contributions: '1000.00',
          financial_savings: '1300.00',
          net_savings: '2000.00',
          savings_rate: '0.4000',
          real_estate_formation: '500.00',
          tangible_asset_purchases: '200.00',
          debt_principal_repayment: '0.00',
          other_outflows: '0.00',
        },
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    expect(wrapper.text()).toContain('Tasa de ahorro e inversión');
    expect(wrapper.text()).toContain('40 %');
    expect(wrapper.text()).toContain('+2.000,00 €');
    expect(wrapper.text()).toContain('ahorro e inversión netos');
    expect(wrapper.text()).toContain('1.000,00 €');
    expect(wrapper.text()).toContain('aportados a inversión financiera');
    expect(wrapper.text()).toContain('inversión financiera 1.000,00 €');
    expect(wrapper.text()).toContain('Formación inmobiliaria500,00');
    expect(wrapper.text()).toContain('activos materiales 200,00 €');
    expect(wrapper.text()).not.toContain('Residual del mes');
  });

  it('opens a budget income entry from a settlement readiness deep link', async () => {
    const entry = { id: 47, name: 'Dividendos' };
    mockUseRoute.mockReturnValue({
      name: 'budget',
      path: '/presupuesto',
      query: { editIncome: '47' },
    });
    mockBudgetAnnualEntriesPage.annualIncomeEntries.value = [entry];
    configureCoreApi();

    mountBudgetView();
    await flushPromises();

    expect(mockBudgetAnnualEntriesPage.openIncomeModal).toHaveBeenCalledWith(entry);
  });

  it('shows ledger liquidity balance without opening manual editing', async () => {
    configureCoreApi({
      liquiditySummary: {
        planned_total: '200.00',
        executed_total: '189.44',
        deviation_total: '-10.56',
        completion_ratio: 1,
        coverage_confirmed: 1,
        coverage_expected: 1,
        ledger_rows_confirmed: 1,
        fallback_rows_confirmed: 0,
        has_ledger_data: true,
        rows: [
          {
            asset_id: 42,
            asset_name: 'Cuenta ledger',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            currency: 'EUR',
            planned_closing_balance: '200.00',
            executed_closing_balance: '189.44',
            effective_closing_balance: '189.44',
            deviation: '-10.56',
            planned_closing_balance_base: '200.00',
            executed_closing_balance_base: '189.44',
            effective_closing_balance_base: '189.44',
            deviation_base: '-10.56',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
        ],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    expect(wrapper.text()).toContain('Libro contable activo');
    expect(wrapper.text()).toContain('Saldo cierre189,44 €');
    expect(wrapper.text()).toContain('Desviación -10,56 €');
    expect(wrapper.text()).toContain('Ajustar');
    expect(wrapper.find('input[placeholder="Saldo real"]').exists()).toBe(false);
    expect(wrapper.find('.ui-budget-checkin-confirm').exists()).toBe(false);
  });

  it('groups monthly close liquidity rows by financial category', async () => {
    configureCoreApi({
      liquiditySummary: {
        planned_total: '10400.00',
        executed_total: '10380.00',
        deviation_total: '-20.00',
        completion_ratio: 1,
        rows: [
          {
            asset_id: 1,
            asset_name: 'Cuenta nomina',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            annual_interest_tae: '0.00',
            currency: 'EUR',
            planned_closing_balance: '1000.00',
            executed_closing_balance: '1000.00',
            effective_closing_balance: '1000.00',
            deviation: '0.00',
            planned_closing_balance_base: '1000.00',
            executed_closing_balance_base: '1000.00',
            effective_closing_balance_base: '1000.00',
            deviation_base: '0.00',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            asset_id: 2,
            asset_name: 'Spot Binance',
            asset_category: 'cash',
            asset_subcategory: 'crypto_spot_earn',
            annual_interest_tae: '0.00',
            currency: 'EUR',
            planned_closing_balance: '3000.00',
            executed_closing_balance: '2980.00',
            effective_closing_balance: '2980.00',
            deviation: '-20.00',
            planned_closing_balance_base: '3000.00',
            executed_closing_balance_base: '2980.00',
            effective_closing_balance_base: '2980.00',
            deviation_base: '-20.00',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            asset_id: 3,
            asset_name: 'MyInvestor cuenta ahorro',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            annual_interest_tae: '2.00',
            currency: 'EUR',
            planned_closing_balance: '1200.00',
            executed_closing_balance: '1200.00',
            effective_closing_balance: '1200.00',
            deviation: '0.00',
            planned_closing_balance_base: '1200.00',
            executed_closing_balance_base: '1200.00',
            effective_closing_balance_base: '1200.00',
            deviation_base: '0.00',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            asset_id: 4,
            asset_name: 'Trade Republic efectivo',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            annual_interest_tae: '3.50',
            currency: 'EUR',
            planned_closing_balance: '900.00',
            executed_closing_balance: '900.00',
            effective_closing_balance: '900.00',
            deviation: '0.00',
            planned_closing_balance_base: '900.00',
            executed_closing_balance_base: '900.00',
            effective_closing_balance_base: '900.00',
            deviation_base: '0.00',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            asset_id: 5,
            asset_name: 'Deposito 6 meses',
            asset_category: 'cash',
            asset_subcategory: 'short_term_deposit',
            annual_interest_tae: '1.75',
            currency: 'EUR',
            planned_closing_balance: '7000.00',
            executed_closing_balance: '7000.00',
            effective_closing_balance: '7000.00',
            deviation: '0.00',
            planned_closing_balance_base: '7000.00',
            executed_closing_balance_base: '7000.00',
            effective_closing_balance_base: '7000.00',
            deviation_base: '0.00',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            asset_id: 6,
            asset_name: 'Urbanitae',
            asset_category: 'investments',
            asset_subcategory: 'real_estate_crowd',
            annual_interest_tae: '8.00',
            currency: 'EUR',
            planned_closing_balance: '2000.00',
            executed_closing_balance: '2087.29',
            effective_closing_balance: '2087.29',
            deviation: '87.29',
            planned_closing_balance_base: '2000.00',
            executed_closing_balance_base: '2087.29',
            effective_closing_balance_base: '2087.29',
            deviation_base: '87.29',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
          {
            row_type: 'liability',
            asset_id: -10,
            asset_name: 'Visa',
            asset_category: 'liability',
            asset_subcategory: 'credit_card',
            liability_id: 10,
            liability_name: 'Visa',
            liability_category: 'credit_card',
            currency: 'EUR',
            planned_closing_balance: '-600.00',
            executed_closing_balance: '-600.00',
            effective_closing_balance: '-600.00',
            deviation: '0.00',
            planned_closing_balance_base: '-600.00',
            executed_closing_balance_base: '-600.00',
            effective_closing_balance_base: '-600.00',
            deviation_base: '0.00',
            coverage_source: 'liability',
            ledger_available: false,
            checkin: null,
          },
        ],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    const summaries = wrapper.findAll('summary').map((summary) => summary.text());
    expect(summaries.some((text) => text.includes('Cuentas y efectivo'))).toBe(true);
    expect(
      summaries.some(
        (text) => text.includes('Cuentas remuneradas') && text.includes('3 posiciones'),
      ),
    ).toBe(true);
    expect(summaries.some((text) => text.includes('Depósitos líquidos'))).toBe(true);
    expect(summaries.some((text) => text.includes('Tarjetas de crédito'))).toBe(true);
    expect(summaries.some((text) => text.includes('Otros líquidos'))).toBe(true);
    expect(summaries.every((text) => text.includes('Cierre'))).toBe(true);
    expect(summaries.every((text) => text.includes('Previsto'))).toBe(true);
    expect(summaries.every((text) => text.includes('Desviación'))).toBe(true);
    expect(summaries.some((text) => text.includes('revisadas'))).toBe(true);
    expect(wrapper.text()).toContain('Cuenta bancaria - Cuenta nomina');
    expect(wrapper.text()).toContain('Spot/Earn - Spot Binance');
    expect(wrapper.text()).toContain('Cuenta bancaria - MyInvestor cuenta ahorro');
    expect(wrapper.text()).toContain('Cuenta bancaria - Trade Republic efectivo');
    expect(wrapper.text()).toContain('Deposito corto plazo - Deposito 6 meses');
    expect(wrapper.text()).toContain('Liquidez - Urbanitae');
    expect(wrapper.text()).toContain('Tarjeta de crédito - Visa');
  });

  it('opens linked manual liquidity checkins with the ledger adjustment controls', async () => {
    configureCoreApi({
      liquiditySummary: {
        planned_total: '0.00',
        executed_total: '10000.00',
        deviation_total: '10000.00',
        completion_ratio: 1,
        coverage_confirmed: 1,
        coverage_expected: 1,
        ledger_rows_confirmed: 0,
        fallback_rows_confirmed: 1,
        has_ledger_data: false,
        rows: [
          {
            asset_id: 43,
            asset_name: 'Deposito MyInvestor 3 meses',
            asset_category: 'cash',
            asset_subcategory: 'short_term_deposit',
            currency: 'EUR',
            planned_closing_balance: '0.00',
            executed_closing_balance: '10000.00',
            effective_closing_balance: '10000.00',
            deviation: '10000.00',
            planned_closing_balance_base: '0.00',
            executed_closing_balance_base: '10000.00',
            effective_closing_balance_base: '10000.00',
            deviation_base: '10000.00',
            coverage_source: 'checkin',
            ledger_available: true,
            checkin: {
              id: 9,
              status: 'confirmed',
              closing_balance_real: '10000.00',
              note: '',
              confirmed_at: '2026-01-31T12:00:00Z',
              updated_at: '2026-01-31T12:00:00Z',
            },
          },
        ],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    expect(wrapper.text()).toContain('Saldo cierre10.000,00 €');
    expect(wrapper.text()).toContain('Ajustar');
    expect(wrapper.find('input[placeholder="Saldo real"]').exists()).toBe(false);
    expect(wrapper.find('.ui-budget-checkin-confirm').exists()).toBe(false);

    const adjustButton = wrapper
      .findAll('button')
      .find((candidate) => candidate.text() === 'Ajustar');
    await adjustButton?.trigger('click');
    await flushPromises();

    const input = wrapper.find('input[placeholder="Saldo real"]');
    expect((input.element as HTMLInputElement).value).toBe('10000.00');
    expect(wrapper.text()).toContain('Libro contable activo');
    expect(wrapper.text()).toContain('Ajuste manual abierto');
    expect(wrapper.findAll('button').some((button) => button.text() === 'Borrar')).toBe(true);
    expect(wrapper.findAll('button').some((button) => button.text() === 'Referencia')).toBe(true);
    expect(wrapper.findAll('button').some((button) => button.text() === 'Usar libro')).toBe(true);
    expect(wrapper.find('.ui-budget-checkin-confirm').exists()).toBe(false);
  });

  it('uses the previous monthly close liquidity as the monthly close starting balance', async () => {
    configureCoreApi({
      monthlyCloseState: {
        liquidity: {
          current_total: '1200.00',
          previous_total: '900.00',
          delta: '300.00',
          completion_ratio: 1,
          has_checkins: true,
        },
      },
      liquiditySummary: {
        planned_total: '200.00',
        executed_total: '1200.00',
        deviation_total: '1000.00',
        completion_ratio: 1,
        rows: [],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    expect(wrapper.text()).toContain('Perímetro anterior900,00 €');
    expect(wrapper.text()).toContain('Variación perímetro+300,00 €');

    await openMonthlyStep(wrapper, 'Resultado');

    expect(wrapper.text()).toContain('Residual sin explicar');
    expect(wrapper.text()).toContain('Conciliación de cierre');
    expect(wrapper.text()).toContain('Diagnóstico del residual');
    expect(wrapper.find('.mc-bridge').exists()).toBe(true);
    expect(wrapper.find('.mc-diag').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('Composición del movimiento');
    expect(wrapper.text()).not.toContain('Variación perímetro');
  });

  it('deducts explicit liquidity adjustments before showing the unexplained residual', async () => {
    configureCoreApi({
      monthlyCloseState: {
        liquidity: {
          current_total: '110.00',
          previous_total: '100.00',
          delta: '10.00',
          completion_ratio: 1,
          has_checkins: true,
        },
        liquidity_adjustments: {
          total: '10.00',
          count: 1,
          entries: [
            {
              transaction_id: 7,
              booking_date: '2026-03-10',
              description: 'Ajuste banco',
              account_name: 'Cuenta corriente',
              amount: '10.00',
            },
          ],
        },
      },
      liquiditySummary: {
        planned_total: '100.00',
        executed_total: '110.00',
        completion_ratio: 1,
      },
    });

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    await openMonthlyStep(wrapper, 'Resultado');

    expect(wrapper.text()).toContain('Ajustes de conciliación');
    expect(wrapper.text()).toContain('+10,00 € en ajustes explícitos');
    expect(wrapper.text()).toContain('0,00 €');
  });

  it('excludes investment fees paid outside liquidity from the close residual', async () => {
    configureCoreApi({
      monthlyCloseState: {
        expense: {
          non_liquidity_investment_fees: '6.48',
        },
        liquidity: {
          current_total: '100.00',
          previous_total: '100.00',
          delta: '0.00',
          completion_ratio: 1,
          has_checkins: true,
        },
      },
      liquiditySummary: {
        planned_total: '100.00',
        executed_total: '100.00',
        perimeter_internal_expense_total: '0.00',
        completion_ratio: 1,
      },
    });

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    await openMonthlyStep(wrapper, 'Resultado');

    expect(wrapper.text()).toContain('Residual sin explicar');
    expect(wrapper.text()).toContain('0,00 €');
  });

  it('opens ledger liquidity manual editing without persisting until the user confirms', async () => {
    configureCoreApi({
      liquiditySummary: {
        planned_total: '200.00',
        executed_total: '189.44',
        deviation_total: '-10.56',
        completion_ratio: 1,
        rows: [
          {
            asset_id: 42,
            asset_name: 'Cuenta ledger',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            currency: 'EUR',
            planned_closing_balance: '200.00',
            executed_closing_balance: '189.44',
            effective_closing_balance: '189.44',
            deviation: '-10.56',
            planned_closing_balance_base: '200.00',
            executed_closing_balance_base: '189.44',
            effective_closing_balance_base: '189.44',
            deviation_base: '-10.56',
            coverage_source: 'ledger',
            ledger_available: true,
            checkin: null,
          },
        ],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    const adjustButton = wrapper
      .findAll('button')
      .find((candidate) => candidate.text() === 'Ajustar');
    await adjustButton?.trigger('click');
    await flushPromises();

    expect(mockCoreApiPost).not.toHaveBeenCalled();
    const input = wrapper.find('input[placeholder="Saldo real"]');
    expect((input.element as HTMLInputElement).value).toBe('189.44');

    await input.setValue('190,50');
    await input.trigger('blur');
    await flushPromises();

    expect(mockCoreApiPost).toHaveBeenCalledWith(
      '/api/net-worth/liquidity-checkins/',
      expect.objectContaining({
        asset_id: 42,
        status: 'adjusted',
        closing_balance_real: '190.50',
      }),
    );
  });

  it('removes a ledger liquidity manual override when returning to the ledger balance', async () => {
    configureCoreApi({
      liquiditySummary: {
        planned_total: '200.00',
        executed_total: '190.50',
        deviation_total: '-9.50',
        completion_ratio: 1,
        rows: [
          {
            asset_id: 42,
            asset_name: 'Cuenta ledger',
            asset_category: 'cash',
            asset_subcategory: 'bank_account',
            currency: 'EUR',
            planned_closing_balance: '200.00',
            executed_closing_balance: '190.50',
            effective_closing_balance: '189.44',
            deviation: '-9.50',
            planned_closing_balance_base: '200.00',
            executed_closing_balance_base: '190.50',
            effective_closing_balance_base: '189.44',
            deviation_base: '-9.50',
            coverage_source: 'checkin',
            ledger_available: true,
            checkin: {
              id: 77,
              status: 'adjusted',
              closing_balance_real: '190.50',
              note: '',
              confirmed_at: null,
              updated_at: null,
            },
          },
        ],
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();

    const adjustButton = wrapper
      .findAll('button')
      .find((candidate) => candidate.text() === 'Ajustar');
    await adjustButton?.trigger('click');
    await flushPromises();

    const relockButton = wrapper
      .findAll('button')
      .find((candidate) => candidate.text().includes('Usar libro'));
    await relockButton?.trigger('click');
    await flushPromises();

    expect(mockCoreApiDelete).toHaveBeenCalledWith('/api/net-worth/liquidity-checkins/77/');
  });

  it('uses ledger coverage for income rows and disables legacy check-in editing', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 1,
        name: 'Nomina',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 12000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 12000;
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: {
        fiscal_year: currentYear,
        months: [
          {
            month: currentMonth,
            income_total: '1000.00',
            expense_total: '0.00',
            uncategorized_total: '0.00',
          },
        ],
      },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            description: 'Nomina',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 101,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'credit',
                amount: '1000.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: 'salary',
                subcategory_key: 'employee_salary',
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 1,
      },
    } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    (
      wrapper.vm as unknown as {
        accountingPostedEntries: unknown[];
      }
    ).accountingPostedEntries = [
      {
        id: 101,
        account_id: 1,
        account_name: 'Cuenta corriente',
        side: 'credit',
        amount: '20.10',
        currency: 'EUR',
        flow_family: 'income',
        category_key: 'passive_income',
        subcategory_key: 'interest_income',
        asset_id: null,
        liability_id: null,
        notes: '',
        created_at: '',
        updated_at: '',
        bookingMonth: currentMonth,
        transactionMemberTag: '',
        transactionQuickEntryKind: '',
        assetSubcategory: '',
      },
    ];
    await flushPromises();
    await openMonthlyStep(wrapper, 'Ingresos');

    expect(wrapper.text()).not.toContain('Ledger categorizado');
    expect(wrapper.text()).not.toContain('Ledger subcategoría');
    expect(wrapper.find('input[placeholder="Importe ejecutado"]').exists()).toBe(false);
  });

  it('keeps legacy expense fallback editable when there is no ledger coverage', async () => {
    mockExpenseStore.entries.value = [
      {
        id: 2,
        sourceLiabilityId: null,
        isSystemGenerated: false,
        name: 'Supermercado',
        category: 'consumption_expenses',
        subcategory: 'living_expenses',
        owner: '',
        expenseType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 6000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockExpenseStore.totalAnnual.value = 6000;
    configureCoreApi({
      expenseCheckins: [
        {
          id: 7,
          annual_expense_entry_id: 2,
          fiscal_year: currentYear,
          month: currentMonth,
          status: 'confirmed',
          executed_amount: '500.00',
          note: '',
          confirmed_at: null,
          created_at: '',
          updated_at: '',
        },
      ],
      expenseSummaryExecuted: '500.00',
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    await openMonthlyStep(wrapper, 'Gastos');

    expect(wrapper.text()).toContain('Confirmado');
    const input = wrapper.find('input[placeholder="Importe ejecutado"]');
    expect(input.exists()).toBe(false);
    expect(wrapper.text()).toContain('Añadir gasto');
  });

  it('groups categorized ledger execution across multiple lines in the same taxonomy slot', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 1,
        name: 'Nomina A',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 12000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
      {
        id: 2,
        name: 'Nomina B',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 6000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 18000;
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: {
        fiscal_year: currentYear,
        months: [
          {
            month: currentMonth,
            income_total: '1500.00',
            expense_total: '0.00',
            uncategorized_total: '0.00',
          },
        ],
      },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            description: 'Nomina',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 101,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'credit',
                amount: '1500.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: 'salary',
                subcategory_key: 'employee_salary',
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 1,
      },
    } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    await openMonthlyStep(wrapper, 'Ingresos');

    expect(wrapper.text()).toContain('Nomina');
    expect(wrapper.text()).toContain('2 líneas agrupadas');
    expect(wrapper.text()).toContain('1.500,00 €');
    expect(wrapper.text()).not.toContain('Nomina A');
    expect(wrapper.text()).not.toContain('Nomina B');
  });

  it('clears every grouped income check-in when returning to detected movements', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 1,
        name: 'Intereses A',
        category: 'passive_income',
        subcategory: 'interest_income',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 240,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
      {
        id: 2,
        name: 'Intereses B',
        category: 'passive_income',
        subcategory: 'interest_income',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 80.52,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 320.52;
    const incomeCheckins = [
      {
        id: 77,
        annual_income_entry_id: 2,
        fiscal_year: currentYear,
        month: currentMonth,
        status: 'adjusted',
        executed_amount: '14.22',
        note: '',
        confirmed_at: null,
        created_at: '',
        updated_at: '',
      },
    ];
    configureCoreApi({ incomeCheckins });
    mockCoreApiDelete.mockImplementation(async () => {
      incomeCheckins.length = 0;
      return { data: null };
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: {
        fiscal_year: currentYear,
        months: [
          {
            month: currentMonth,
            income_total: '20.10',
            expense_total: '0.00',
            uncategorized_total: '0.00',
          },
        ],
      },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            booking_date: `${currentYear}-03-15`,
            value_date: `${currentYear}-03-15`,
            description: 'Intereses',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 101,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'credit',
                amount: '20.10',
                currency: 'EUR',
                flow_family: 'income',
                category_key: 'passive_income',
                subcategory_key: 'interest_income',
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 1,
      },
    } as never);

    const wrapper = mountMonthlyCloseView();
    await flushPromises();
    await openMonthlyStep(wrapper, 'Ingresos');

    expect(wrapper.text()).toContain('Ejecutado14,22 €');

    await wrapper
      .findAll('button')
      .find((candidate) => candidate.text().includes('Añadir ingreso'))
      ?.trigger('click');
    await flushPromises();
    await wrapper
      .findAll('button')
      .find((candidate) => candidate.text().includes('Usar detectado'))
      ?.trigger('click');
    await flushPromises();

    expect(mockCoreApiDelete).toHaveBeenCalledWith('/api/budget/annual-income-checkins/77/');
  });

  it('renders contextual management actions in budget detail rows', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 1,
        name: 'Nomina',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 12000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 12000;
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const expenseSection = wrapper.find('.bdg-sect-expense');
    expect(expenseSection.text()).toContain('Evolución previsto');
    expect(expenseSection.text()).toContain('Ejecutado real (YTD)');

    const toggleDetail = wrapper
      .findAll('button')
      .find((candidate) => candidate.text().includes('Ver desglose'));
    await toggleDetail?.trigger('click');
    await flushPromises();

    const firstRow = wrapper.find('.bdg-row-sub');
    await firstRow.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('NominaRecurrente');
    expect(wrapper.text()).toContain('✎');
  });

  it('opens the budget suggestions tab when user asks for them', async () => {
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    // Antes de abrir la pestaña, el contenido de sugerencias no está visible.
    expect(wrapper.text()).not.toContain('Importes recomendados para tus partidas');

    const toggleSuggestions = wrapper
      .findAll('button')
      .find((candidate) => candidate.text().includes('Sugerencias'));
    await toggleSuggestions?.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Importes recomendados para tus partidas');
  });

  it('shows ledger-backed YTD execution in annual expense detail', async () => {
    mockExpenseStore.entries.value = [
      {
        id: 2,
        sourceLiabilityId: null,
        isSystemGenerated: false,
        name: 'Supermercado',
        category: 'consumption_expenses',
        subcategory: 'living_expenses',
        owner: '',
        expenseType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 6000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockExpenseStore.totalAnnual.value = 6000;
    configureCoreApi({ expenseSummaryExecuted: '250.00' });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: {
        fiscal_year: currentYear,
        months: [
          {
            month: currentMonth,
            income_total: '0.00',
            expense_total: '250.00',
            uncategorized_total: '0.00',
          },
        ],
      },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-15`,
            description: 'Supermercado',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 101,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'debit',
                amount: '250.00',
                currency: 'EUR',
                flow_family: 'expense',
                category_key: 'consumption_expenses',
                subcategory_key: 'living_expenses',
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 1,
      },
    } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const expenseSection = wrapper.find('.bdg-sect-expense');
    const toggleDetail = expenseSection
      .findAll('button')
      .find((candidate) => candidate.text().includes('Ver desglose'));
    await toggleDetail?.trigger('click');
    await flushPromises();

    expect(mockAccountingApi.getTransactions).toHaveBeenCalledWith(
      expect.objectContaining({
        year: currentYear,
        status: 'posted',
        page_size: 200,
      }),
    );
    expect(mockAccountingApi.getTransactions).not.toHaveBeenCalledWith(
      expect.objectContaining({ month: currentMonth }),
    );
    expect(wrapper.text()).toContain(formatTestMoney((6000 / 12) * currentMonth));
  });

  it('shows unbudgeted detected expense rows with contextual CTA', async () => {
    configureCoreApi({
      expenseSummary: {
        fiscal_year: currentYear,
        planned_total: '0.00',
        executed_total: '40.00',
        executed_budgeted_total: '0.00',
        executed_unbudgeted_total: '40.00',
        pending_total: '0.00',
        variance_total: '40.00',
        completion_ratio: 0,
        months_with_checkins: 0,
        has_executed_data: true,
        months: [
          {
            month: currentMonth,
            planned: '0.00',
            executed: '40.00',
            executed_budgeted: '0.00',
            executed_unbudgeted: '40.00',
            executed_total: '40.00',
            pending: '0.00',
            completion_ratio: 0,
            checkins_confirmed: 0,
            checkins_expected: 0,
          },
        ],
        expense_execution_breakdown: {
          categories: [
            {
              category: 'consumption_expenses',
              planned_total: '0.00',
              executed_budgeted_total: '0.00',
              executed_unbudgeted_total: '40.00',
              executed_total: '40.00',
              has_budgeted_lines: false,
              has_unbudgeted_execution: true,
              subcategories: [
                {
                  subcategory: 'health_wellbeing',
                  planned_total: '0.00',
                  executed_budgeted_total: '0.00',
                  executed_unbudgeted_total: '40.00',
                  executed_total: '40.00',
                  has_budgeted_line: false,
                  has_unbudgeted_execution: true,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: '0.00',
                    executed_budgeted: '0.00',
                    executed_unbudgeted: idx + 1 === currentMonth ? '40.00' : '0.00',
                    executed_total: idx + 1 === currentMonth ? '40.00' : '0.00',
                  })),
                },
              ],
            },
          ],
          executed_budgeted_total: '0.00',
          executed_unbudgeted_total: '40.00',
          executed_total: '40.00',
        },
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const expenseSection = wrapper.find('.bdg-sect-expense');
    const toggleDetail = expenseSection
      .findAll('button')
      .find((candidate) => candidate.text().includes('Ver desglose'));
    await toggleDetail?.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Fuera de presupuesto (YTD)');
    expect(wrapper.text()).toContain('Detectado en movimientos');
    expect(wrapper.text()).toContain('Añadir al presupuesto');
  });

  it('shows unbudgeted income split and detected income rows', async () => {
    configureCoreApi({
      incomeSummary: {
        fiscal_year: currentYear,
        planned_total: '1200.00',
        executed_total: '165.00',
        executed_budgeted_total: '120.00',
        executed_unbudgeted_total: '45.00',
        pending_total: '0.00',
        variance_total: '-1035.00',
        completion_ratio: 1,
        months_with_checkins: 0,
        has_executed_data: true,
        months: [
          {
            month: currentMonth,
            planned: '100.00',
            executed: '165.00',
            executed_budgeted: '120.00',
            executed_unbudgeted: '45.00',
            executed_total: '165.00',
            pending: '0.00',
            completion_ratio: 1,
            checkins_confirmed: 1,
            checkins_expected: 1,
          },
        ],
        income_execution_breakdown: {
          categories: [
            {
              category: 'salary',
              planned_total: '100.00',
              executed_budgeted_total: '120.00',
              executed_unbudgeted_total: '45.00',
              executed_total: '165.00',
              has_budgeted_lines: true,
              has_unbudgeted_execution: true,
              subcategories: [
                {
                  subcategory: 'employee_salary',
                  planned_total: '100.00',
                  executed_budgeted_total: '120.00',
                  executed_unbudgeted_total: '0.00',
                  executed_total: '120.00',
                  has_budgeted_line: true,
                  has_unbudgeted_execution: false,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: idx + 1 === currentMonth ? '100.00' : '0.00',
                    executed_budgeted: idx + 1 === currentMonth ? '120.00' : '0.00',
                    executed_unbudgeted: '0.00',
                    executed_total: idx + 1 === currentMonth ? '120.00' : '0.00',
                  })),
                },
                {
                  subcategory: 'social_benefits',
                  planned_total: '0.00',
                  executed_budgeted_total: '0.00',
                  executed_unbudgeted_total: '45.00',
                  executed_total: '45.00',
                  has_budgeted_line: false,
                  has_unbudgeted_execution: true,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: '0.00',
                    executed_budgeted: '0.00',
                    executed_unbudgeted: idx + 1 === currentMonth ? '45.00' : '0.00',
                    executed_total: idx + 1 === currentMonth ? '45.00' : '0.00',
                  })),
                },
              ],
            },
          ],
          executed_budgeted_total: '120.00',
          executed_unbudgeted_total: '45.00',
          executed_total: '165.00',
        },
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({ data: [] } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const incomeSection = wrapper.find('.bdg-sect-income');
    expect(incomeSection.text()).toContain('Evolución previsto');
    expect(incomeSection.text()).toContain('Ejecutado real (YTD)');
    expect(incomeSection.text()).toContain('Previsto (YTD)');
    expect(incomeSection.text()).toContain('Fuera de presupuesto (YTD)');
    expect(incomeSection.text()).toContain('45,00 €');

    const toggleDetail = incomeSection
      .findAll('button')
      .find((candidate) => candidate.text().includes('Ver desglose'));
    await toggleDetail?.trigger('click');
    await flushPromises();

    expect(incomeSection.text()).toContain('Detectado en movimientos');
    expect(incomeSection.text()).toContain('Añadir al presupuesto');
  });

  it('nets only rotatory deposit sales out of the income KPI', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 7,
        name: 'Venta de activos financieros',
        category: 'capital_gains',
        subcategory: 'sale_financial_assets',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'asset_sale',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 1200,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 1200;
    configureCoreApi({
      assets: [{ id: 101, category: 'investments', subcategory: 'deposits' }],
      incomeSummary: {
        fiscal_year: currentYear,
        planned_total: '1200.00',
        executed_total: '1000.00',
        executed_budgeted_total: '1000.00',
        executed_unbudgeted_total: '0.00',
        pending_total: '0.00',
        variance_total: '-200.00',
        completion_ratio: 1,
        months_with_checkins: 0,
        has_executed_data: true,
        months: [
          {
            month: currentMonth,
            planned: '100.00',
            executed: '1000.00',
            executed_budgeted: '1000.00',
            executed_unbudgeted: '0.00',
            executed_total: '1000.00',
            pending: '0.00',
            completion_ratio: 1,
            checkins_confirmed: 1,
            checkins_expected: 1,
          },
        ],
        income_execution_breakdown: {
          categories: [
            {
              category: 'capital_gains',
              planned_total: '1200.00',
              executed_budgeted_total: '1000.00',
              executed_unbudgeted_total: '0.00',
              executed_total: '1000.00',
              has_budgeted_lines: true,
              has_unbudgeted_execution: false,
              subcategories: [
                {
                  subcategory: 'sale_financial_assets',
                  planned_total: '1200.00',
                  executed_budgeted_total: '1000.00',
                  executed_unbudgeted_total: '0.00',
                  executed_total: '1000.00',
                  has_budgeted_line: true,
                  has_unbudgeted_execution: false,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: idx + 1 === currentMonth ? '100.00' : '100.00',
                    executed_budgeted: idx + 1 === currentMonth ? '1000.00' : '0.00',
                    executed_unbudgeted: '0.00',
                    executed_total: idx + 1 === currentMonth ? '1000.00' : '0.00',
                  })),
                },
              ],
            },
          ],
          executed_budgeted_total: '1000.00',
          executed_unbudgeted_total: '0.00',
          executed_total: '1000.00',
        },
      },
      expenseSummary: {
        fiscal_year: currentYear,
        planned_total: '0.00',
        executed_total: '1000.00',
        executed_budgeted_total: '0.00',
        executed_unbudgeted_total: '1000.00',
        pending_total: '0.00',
        variance_total: '1000.00',
        completion_ratio: 1,
        months_with_checkins: 0,
        has_executed_data: true,
        months: [
          {
            month: currentMonth,
            planned: '0.00',
            executed: '1000.00',
            executed_budgeted: '0.00',
            executed_unbudgeted: '1000.00',
            executed_total: '1000.00',
            pending: '0.00',
            completion_ratio: 1,
            checkins_confirmed: 1,
            checkins_expected: 0,
          },
        ],
        expense_execution_breakdown: {
          categories: [
            {
              category: 'financial_investments',
              planned_total: '0.00',
              executed_budgeted_total: '0.00',
              executed_unbudgeted_total: '1000.00',
              executed_total: '1000.00',
              has_budgeted_lines: false,
              has_unbudgeted_execution: true,
              subcategories: [
                {
                  subcategory: 'deposits_fixed_income',
                  planned_total: '0.00',
                  executed_budgeted_total: '0.00',
                  executed_unbudgeted_total: '1000.00',
                  executed_total: '1000.00',
                  has_budgeted_line: false,
                  has_unbudgeted_execution: true,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: '0.00',
                    executed_budgeted: '0.00',
                    executed_unbudgeted: idx + 1 === currentMonth ? '1000.00' : '0.00',
                    executed_total: idx + 1 === currentMonth ? '1000.00' : '0.00',
                  })),
                },
              ],
            },
          ],
          executed_budgeted_total: '0.00',
          executed_unbudgeted_total: '1000.00',
          executed_total: '1000.00',
        },
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 31,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-05`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-05`,
            description: 'Renovacion deposito',
            status: 'posted',
            origin: 'manual',
            member_tag: '',
            ownership_id: null,
            quick_entry_kind: 'investment',
            investment_direction: 'inflow',
            realized_cost_basis: null,
            realized_gain_loss: null,
            activity_kind: 'investment',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 311,
                account_id: 3,
                account_name: 'Depositos',
                side: 'debit',
                amount: '1000.00',
                currency: 'EUR',
                flow_family: 'expense',
                category_key: 'financial_investments',
                subcategory_key: 'deposits_fixed_income',
                asset_id: 101,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
          {
            id: 32,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-07`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-07`,
            description: 'Vencimiento deposito',
            status: 'posted',
            origin: 'manual',
            member_tag: '',
            ownership_id: null,
            quick_entry_kind: 'investment',
            investment_direction: 'outflow',
            realized_cost_basis: null,
            realized_gain_loss: null,
            activity_kind: 'investment',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 321,
                account_id: 3,
                account_name: 'Depositos',
                side: 'credit',
                amount: '1000.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: 'capital_gains',
                subcategory_key: 'sale_financial_assets',
                asset_id: 101,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 2,
      },
    } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const incomeSection = wrapper.find('.bdg-sect-income');
    const toggleDetail = incomeSection
      .findAll('button')
      .find((candidate) => candidate.text().includes('Ver desglose'));
    await toggleDetail?.trigger('click');
    await flushPromises();

    expect(incomeSection.text()).toContain('Cambio neto en depósitos aplicado (YTD): -1.000,00 €');
    expect(incomeSection.text()).toContain('0,00 €');
  });

  it('keeps non-deposit investment sales on the gross income KPI', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 8,
        name: 'Venta de cripto',
        category: 'capital_gains',
        subcategory: 'sale_financial_assets',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'asset_sale',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 1200,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 1200;
    configureCoreApi({
      assets: [{ id: 202, category: 'investments', subcategory: 'cryptocurrencies' }],
      incomeSummary: {
        fiscal_year: currentYear,
        planned_total: '1200.00',
        executed_total: '1000.00',
        executed_budgeted_total: '1000.00',
        executed_unbudgeted_total: '0.00',
        pending_total: '0.00',
        variance_total: '-200.00',
        completion_ratio: 1,
        months_with_checkins: 0,
        has_executed_data: true,
        months: [
          {
            month: currentMonth,
            planned: '100.00',
            executed: '1000.00',
            executed_budgeted: '1000.00',
            executed_unbudgeted: '0.00',
            executed_total: '1000.00',
            pending: '0.00',
            completion_ratio: 1,
            checkins_confirmed: 1,
            checkins_expected: 1,
          },
        ],
        income_execution_breakdown: {
          categories: [
            {
              category: 'capital_gains',
              planned_total: '1200.00',
              executed_budgeted_total: '1000.00',
              executed_unbudgeted_total: '0.00',
              executed_total: '1000.00',
              has_budgeted_lines: true,
              has_unbudgeted_execution: false,
              subcategories: [
                {
                  subcategory: 'sale_financial_assets',
                  planned_total: '1200.00',
                  executed_budgeted_total: '1000.00',
                  executed_unbudgeted_total: '0.00',
                  executed_total: '1000.00',
                  has_budgeted_line: true,
                  has_unbudgeted_execution: false,
                  months: Array.from({ length: 12 }, (_, idx) => ({
                    month: idx + 1,
                    planned: idx + 1 === currentMonth ? '100.00' : '100.00',
                    executed_budgeted: idx + 1 === currentMonth ? '1000.00' : '0.00',
                    executed_unbudgeted: '0.00',
                    executed_total: idx + 1 === currentMonth ? '1000.00' : '0.00',
                  })),
                },
              ],
            },
          ],
          executed_budgeted_total: '1000.00',
          executed_unbudgeted_total: '0.00',
          executed_total: '1000.00',
        },
      },
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 41,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-07`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-07`,
            description: 'Venta cripto',
            status: 'posted',
            origin: 'manual',
            member_tag: '',
            ownership_id: null,
            quick_entry_kind: 'investment',
            investment_direction: 'outflow',
            realized_cost_basis: null,
            realized_gain_loss: null,
            activity_kind: 'investment',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 411,
                account_id: 4,
                account_name: 'Cripto',
                side: 'credit',
                amount: '1000.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: 'capital_gains',
                subcategory_key: 'sale_financial_assets',
                asset_id: 202,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 1,
      },
    } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const incomeSection = wrapper.find('.bdg-sect-income');
    expect(incomeSection.text()).not.toContain('Cambio neto en depósitos aplicado');
    expect(incomeSection.text()).not.toContain('Cambio neto dep. YTD');
    expect(incomeSection.text()).toContain('1.000,00 €');
  });

  it('updates income evolution executed bars when switching recurrent/one-off filter', async () => {
    mockIncomeStore.entries.value = [
      {
        id: 1,
        name: 'Nomina',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 12000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
      {
        id: 2,
        name: 'Bonus',
        category: 'salary',
        subcategory: 'employee_salary',
        owner: '',
        incomeType: 'one_off',
        timeProfile: 'non_structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: 1,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 1200,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockIncomeStore.totalAnnual.value = 13200;
    configureCoreApi();
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            booking_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-10`,
            value_date: `${currentYear}-${String(currentMonth).padStart(2, '0')}-10`,
            description: 'Nomina',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 101,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'credit',
                amount: '1000.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: null,
                subcategory_key: null,
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
          {
            id: 11,
            booking_date: `${currentYear}-01-15`,
            value_date: `${currentYear}-01-15`,
            description: 'Bonus puntual',
            status: 'posted',
            origin: 'manual',
            notes: '',
            created_at: '',
            updated_at: '',
            entries: [
              {
                id: 111,
                account_id: 1,
                account_name: 'Cuenta corriente',
                side: 'credit',
                amount: '1200.00',
                currency: 'EUR',
                flow_family: 'income',
                category_key: null,
                subcategory_key: null,
                asset_id: null,
                liability_id: null,
                notes: '',
                created_at: '',
                updated_at: '',
              },
            ],
          },
        ],
        next_cursor: null,
        total_count: 2,
      },
    } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const incomeSection = wrapper.find('.bdg-sect-income');
    const incomeFilterButtons = () => incomeSection.findAll('.ui-budget-filter-segment button');
    const januaryExec = () => {
      const monthCols = incomeSection.findAll('.bdg-evo-col');
      const januaryCol = monthCols[0];
      if (!januaryCol) throw new Error('Income January column not found');
      return januaryCol.find('.bdg-evo-exec');
    };

    await incomeFilterButtons()
      .find((candidate) => candidate.text().includes('Recurrentes'))
      ?.trigger('click');
    await flushPromises();
    expect(januaryExec().classes()).toContain('bdg-evo-exec-pending');

    await incomeFilterButtons()
      .find((candidate) => candidate.text().includes('Puntuales'))
      ?.trigger('click');
    await flushPromises();
    expect(januaryExec().classes()).toContain('bdg-evo-exec-pending');
  });

  it('updates expense YTD totals and evolution when switching recurrent/one-off filter', async () => {
    mockExpenseStore.entries.value = [
      {
        id: 1,
        name: 'Gasto recurrente',
        category: 'consumption_expenses',
        subcategory: 'living_expenses',
        owner: '',
        expenseType: 'recurrent',
        timeProfile: 'structural_recurrent',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: null,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 12000,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
      {
        id: 2,
        name: 'Gasto puntual',
        category: 'consumption_expenses',
        subcategory: 'living_expenses',
        owner: '',
        expenseType: 'one_off',
        timeProfile: 'one_off',
        cashflowRole: 'operating',
        eventGroup: '',
        targetMonth: currentMonth,
        termEndMonth: null,
        termEndYear: null,
        amountInputPeriod: 'annual',
        amountAnnual: 100,
        fiscalYear: currentYear,
        currency: 'EUR',
        notes: '',
        createdAt: '',
      },
    ];
    mockExpenseStore.totalAnnual.value = 13200;
    configureCoreApi({
      expenseSummary: makeMonthlySummary('1100.00', {
        planned_total: '13200.00',
        executed_total: '1100.00',
        months: [
          {
            month: currentMonth,
            planned: '1100.00',
            executed: '1100.00',
            pending: '0.00',
            completion_ratio: 1,
            checkins_confirmed: 1,
            checkins_expected: 1,
          },
        ],
        expense_execution_breakdown: {
          categories: [
            {
              category: 'consumption_expenses',
              planned_total: '1100.00',
              executed_budgeted_total: '1100.00',
              executed_unbudgeted_total: '0.00',
              executed_total: '1100.00',
              has_budgeted_lines: true,
              has_unbudgeted_execution: false,
              subcategories: [
                {
                  subcategory: 'living_expenses',
                  planned_total: '1100.00',
                  executed_budgeted_total: '1100.00',
                  executed_unbudgeted_total: '0.00',
                  executed_total: '1100.00',
                  has_budgeted_line: true,
                  has_unbudgeted_execution: false,
                  months: [
                    {
                      month: currentMonth,
                      planned: '1100.00',
                      executed_budgeted: '1100.00',
                      executed_unbudgeted: '0.00',
                      executed_total: '1100.00',
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    });
    mockAccountingApi.getMonthlySummary.mockResolvedValue({
      data: { fiscal_year: currentYear, months: [] },
    } as never);
    mockAccountingApi.getTransactions.mockResolvedValue({
      data: { results: [], next_cursor: null, total_count: 0 },
    } as never);

    const wrapper = mountBudgetView();
    await flushPromises();

    const selectEntryType = async (label: string) => {
      const value = label === 'Recurrentes' ? 'recurrent' : 'one_off';
      const entryTypeSelect = wrapper.findAllComponents({ name: 'ASelect' })[2];
      if (!entryTypeSelect) throw new Error('Entry type selector not found');
      entryTypeSelect.vm.$emit('update:modelValue', value);
      await flushPromises();
    };
    const expenseSection = () => wrapper.find('.bdg-sect-expense');
    const selectedMonthExecTitle = () => {
      const monthCol = expenseSection().findAll('.bdg-evo-col')[currentMonth - 1];
      if (!monthCol) throw new Error('Expense selected month column not found');
      return monthCol.find('.bdg-evo-exec').attributes('title');
    };

    await selectEntryType('Recurrentes');
    expect(expenseSection().text()).toContain('1.000,00 €');
    expect(selectedMonthExecTitle()).toContain('1.000,00 €');

    await selectEntryType('Puntuales');
    expect(expenseSection().text()).toContain('100,00 €');
    expect(selectedMonthExecTitle()).toContain('100,00 €');
  });
});
