/**
 * Fibbl Client-Side Repository Layer
 * All CRUD operations execute directly against IndexedDB (FibblDB).
 */
(function (global) {
  'use strict';

  const DB = () => global.FibblDB;
  const nowISO = () => new Date().toISOString();

  const AccountRepository = {
    async getAll(includeArchived = false) {
      const items = await DB().getAll('accounts');
      return includeArchived ? items : items.filter((a) => !a.archived);
    },

    async getById(id) {
      return DB().get('accounts', Number(id));
    },

    async create(data) {
      const opening = Number(data.opening_balance ?? data.current_balance ?? 0);
      const record = {
        name: String(data.name || '').trim(),
        type: data.type || 'bank',
        institution: String(data.institution || '').trim(),
        account_number: String(data.account_number || '').trim(),
        opening_balance: opening,
        current_balance: Number(data.current_balance ?? opening),
        color: data.color || '#6366F1',
        icon: data.icon || 'bank_building.png',
        archived: false,
        notes: String(data.notes || '').trim(),
        created_at: nowISO(),
        updated_at: nowISO()
      };
      const id = await DB().add('accounts', record);
      return { ...record, id };
    },

    async update(id, patch) {
      const existing = await this.getById(id);
      if (!existing) throw new Error('Account not found');
      const updated = {
        ...existing,
        ...patch,
        id: existing.id,
        updated_at: nowISO()
      };
      if (patch.opening_balance !== undefined) updated.opening_balance = Number(patch.opening_balance);
      if (patch.current_balance !== undefined) updated.current_balance = Number(patch.current_balance);
      await DB().put('accounts', updated);
      return updated;
    },

    async adjustBalance(id, delta) {
      const existing = await this.getById(id);
      if (!existing) return null;
      const next = Number(existing.current_balance || 0) + Number(delta || 0);
      return this.update(id, { current_balance: Math.round(next * 100) / 100 });
    },

    async toggleArchive(id) {
      const existing = await this.getById(id);
      if (!existing) throw new Error('Account not found');
      return this.update(id, { archived: !existing.archived });
    },

    async delete(id) {
      return DB().delete('accounts', Number(id));
    },

    async getTotalBalance() {
      const active = await this.getAll(false);
      return active.reduce((sum, a) => sum + Number(a.current_balance || 0), 0);
    },

    async transfer(fromAccountId, toAccountId, amount, note, date) {
      const amt = Number(amount);
      if (!amt || amt <= 0) throw new Error('Transfer amount must be greater than 0');
      if (Number(fromAccountId) === Number(toAccountId)) {
        throw new Error('Select two different accounts');
      }
      const fromAcc = await this.getById(fromAccountId);
      const toAcc = await this.getById(toAccountId);
      if (!fromAcc || !toAcc) throw new Error('Account not found');
      return TransactionRepository.create({
        type: 'transfer',
        amount: amt,
        account_id: Number(fromAccountId),
        to_account_id: Number(toAccountId),
        category: 'Transfer',
        description: note || `Transfer: ${fromAcc.name} → ${toAcc.name}`,
        date: date || global.StorageService.todayISO()
      });
    }
  };

  const CategoryRepository = {
    async getAll(type) {
      const items = await DB().getAll('categories');
      return type ? items.filter((c) => c.type === type) : items;
    },
    async create(data) {
      const record = {
        name: String(data.name || '').trim(),
        type: data.type === 'income' ? 'income' : 'expense',
        icon: data.icon || 'tag',
        color: data.color || '#6366F1'
      };
      const id = await DB().add('categories', record);
      return { ...record, id };
    },
    async delete(id) {
      return DB().delete('categories', Number(id));
    }
  };

  const TransactionRepository = {
    async getAll(filters = {}) {
      let items = await DB().getAll('transactions');
      if (filters.type && filters.type !== 'all') {
        items = items.filter((t) => t.type === filters.type);
      }
      if (filters.account_id && filters.account_id !== 'all') {
        const aid = Number(filters.account_id);
        items = items.filter((t) => Number(t.account_id) === aid || Number(t.to_account_id) === aid);
      }
      if (filters.category && filters.category !== 'all') {
        items = items.filter((t) => t.category === filters.category);
      }
      if (filters.month) {
        items = items.filter((t) => String(t.date || '').startsWith(filters.month));
      }
      if (filters.from) {
        items = items.filter((t) => String(t.date || '') >= filters.from);
      }
      if (filters.to) {
        items = items.filter((t) => String(t.date || '') <= filters.to);
      }
      if (filters.query) {
        const q = String(filters.query).toLowerCase();
        items = items.filter((t) =>
          [t.description, t.category, t.notes, t.payment_method]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q))
        );
      }
      items.sort((a, b) => {
        const dCmp = String(b.date || '').localeCompare(String(a.date || ''));
        if (dCmp !== 0) return dCmp;
        return Number(b.id || 0) - Number(a.id || 0);
      });
      return items;
    },

    async getById(id) {
      return DB().get('transactions', Number(id));
    },

    async applyBalanceEffect(txn, sign = 1) {
      const amt = Number(txn.amount || 0) * sign;
      if (txn.type === 'income' && txn.account_id) {
        await AccountRepository.adjustBalance(txn.account_id, amt);
      } else if (txn.type === 'expense' && txn.account_id) {
        await AccountRepository.adjustBalance(txn.account_id, -amt);
      } else if (txn.type === 'transfer' && txn.account_id && txn.to_account_id) {
        await AccountRepository.adjustBalance(txn.account_id, -amt);
        await AccountRepository.adjustBalance(txn.to_account_id, amt);
      }
    },

    async create(data) {
      const record = {
        type: data.type || 'expense',
        amount: Number(data.amount || 0),
        account_id: data.account_id ? Number(data.account_id) : null,
        to_account_id: data.to_account_id ? Number(data.to_account_id) : null,
        category: String(data.category || (data.type === 'transfer' ? 'Transfer' : 'General')).trim(),
        description: String(data.description || '').trim(),
        notes: String(data.notes || '').trim(),
        payment_method: String(data.payment_method || 'UPI / Bank').trim(),
        date: data.date || global.StorageService.todayISO(),
        tags: Array.isArray(data.tags) ? data.tags : [],
        created_at: nowISO(),
        updated_at: nowISO()
      };
      const id = await DB().add('transactions', record);
      const saved = { ...record, id };
      await this.applyBalanceEffect(saved, 1);
      return saved;
    },

    async update(id, patch) {
      const existing = await this.getById(id);
      if (!existing) throw new Error('Transaction not found');
      await this.applyBalanceEffect(existing, -1);
      const updated = {
        ...existing,
        ...patch,
        id: existing.id,
        amount: patch.amount !== undefined ? Number(patch.amount) : existing.amount,
        account_id: patch.account_id !== undefined ? (patch.account_id ? Number(patch.account_id) : null) : existing.account_id,
        to_account_id: patch.to_account_id !== undefined ? (patch.to_account_id ? Number(patch.to_account_id) : null) : existing.to_account_id,
        updated_at: nowISO()
      };
      await DB().put('transactions', updated);
      await this.applyBalanceEffect(updated, 1);
      return updated;
    },

    async delete(id) {
      const existing = await this.getById(id);
      if (!existing) return;
      await this.applyBalanceEffect(existing, -1);
      await DB().delete('transactions', Number(id));
    },

    async getSummary(monthISO) {
      const txns = await this.getAll(monthISO ? { month: monthISO } : {});
      let income = 0;
      let expense = 0;
      const byCategory = {};
      txns.forEach((t) => {
        const amt = Number(t.amount || 0);
        if (t.type === 'income') income += amt;
        else if (t.type === 'expense') {
          expense += amt;
          byCategory[t.category] = (byCategory[t.category] || 0) + amt;
        }
      });
      return { income, expense, net: income - expense, count: txns.length, byCategory };
    },

    groupByDate(txns) {
      const groups = new Map();
      txns.forEach((t) => {
        const key = String(t.date || '').slice(0, 10) || 'Unknown';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(t);
      });
      return Array.from(groups.entries());
    }
  };

  const BillsSubscriptionsRepository = {
    async getAll() {
      const items = await DB().getAll('bills_subscriptions');
      return items.sort((a, b) => String(a.next_due_date || '').localeCompare(String(b.next_due_date || '')));
    },
    async create(data) {
      const record = {
        name: String(data.name || '').trim(),
        amount: Number(data.amount || 0),
        kind: data.kind || 'bill',
        frequency: data.frequency || 'monthly',
        next_due_date: data.next_due_date || global.StorageService.todayISO(),
        account_id: data.account_id ? Number(data.account_id) : null,
        category: data.category || 'Bills & Subscriptions',
        auto_renew: Boolean(data.auto_renew),
        status: data.status || 'active',
        last_paid_date: data.last_paid_date || null,
        notes: String(data.notes || '').trim(),
        created_at: nowISO()
      };
      const id = await DB().add('bills_subscriptions', record);
      return { ...record, id };
    },
    async update(id, patch) {
      const existing = await DB().get('bills_subscriptions', Number(id));
      if (!existing) throw new Error('Bill not found');
      const updated = { ...existing, ...patch, id: existing.id };
      await DB().put('bills_subscriptions', updated);
      return updated;
    },
    async markPaid(id, accountId) {
      const bill = await DB().get('bills_subscriptions', Number(id));
      if (!bill) throw new Error('Bill not found');
      const targetAccount = accountId || bill.account_id;
      await TransactionRepository.create({
        type: 'expense',
        amount: Number(bill.amount),
        account_id: targetAccount ? Number(targetAccount) : null,
        category: bill.category || 'Bills & Subscriptions',
        description: `${bill.name} (${bill.frequency})`,
        date: global.StorageService.todayISO()
      });
      const d = new Date(bill.next_due_date || global.StorageService.todayISO());
      if (bill.frequency === 'weekly') d.setDate(d.getDate() + 7);
      else if (bill.frequency === 'quarterly') d.setMonth(d.getMonth() + 3);
      else if (bill.frequency === 'yearly') d.setFullYear(d.getFullYear() + 1);
      else d.setMonth(d.getMonth() + 1);
      const nextDue = d.toISOString().slice(0, 10);
      return this.update(id, {
        last_paid_date: global.StorageService.todayISO(),
        next_due_date: bill.auto_renew ? nextDue : bill.next_due_date,
        status: bill.auto_renew ? 'active' : 'paid'
      });
    },
    async delete(id) {
      return DB().delete('bills_subscriptions', Number(id));
    }
  };

  const CreditCardRepository = {
    async getAll() {
      return DB().getAll('credit_cards');
    },
    async create(data) {
      const record = {
        name: String(data.name || '').trim(),
        issuer: String(data.issuer || '').trim(),
        last4: String(data.last4 || '').slice(-4),
        credit_limit: Number(data.credit_limit || 0),
        current_balance: Number(data.current_balance || 0),
        billing_day: Number(data.billing_day || 1),
        due_day: Number(data.due_day || 20),
        apr: Number(data.apr || 0),
        color: data.color || '#1E293B',
        created_at: nowISO()
      };
      const id = await DB().add('credit_cards', record);
      return { ...record, id };
    },
    async update(id, patch) {
      const existing = await DB().get('credit_cards', Number(id));
      if (!existing) throw new Error('Card not found');
      const updated = { ...existing, ...patch, id: existing.id };
      await DB().put('credit_cards', updated);
      return updated;
    },
    async addCharge(id, amount, description) {
      const card = await DB().get('credit_cards', Number(id));
      if (!card) throw new Error('Card not found');
      const next = Number(card.current_balance || 0) + Number(amount || 0);
      await TransactionRepository.create({
        type: 'expense',
        amount: Number(amount),
        account_id: null,
        category: 'Shopping',
        payment_method: `Credit Card • ${card.name}`,
        description: description || `${card.name} purchase`,
        date: global.StorageService.todayISO()
      });
      return this.update(id, { current_balance: Math.round(next * 100) / 100 });
    },
    async recordPayment(id, amount, fromAccountId) {
      const card = await DB().get('credit_cards', Number(id));
      if (!card) throw new Error('Card not found');
      const amt = Number(amount || 0);
      const next = Math.max(0, Number(card.current_balance || 0) - amt);
      if (fromAccountId) {
        await TransactionRepository.create({
          type: 'expense',
          amount: amt,
          account_id: Number(fromAccountId),
          category: 'Bills & Subscriptions',
          description: `Credit Card Payment - ${card.name}`,
          date: global.StorageService.todayISO()
        });
      }
      return this.update(id, { current_balance: Math.round(next * 100) / 100 });
    },
    async delete(id) {
      return DB().delete('credit_cards', Number(id));
    }
  };

  const LoanRepository = {
    async getAll() {
      return DB().getAll('loans');
    },
    calculateEMI(principal, annualRate, months) {
      const P = Number(principal) || 0;
      const n = Number(months) || 1;
      const r = (Number(annualRate) || 0) / 12 / 100;
      if (r === 0) return P / n;
      const pow = Math.pow(1 + r, n);
      return (P * r * pow) / (pow - 1);
    },
    async create(data) {
      const principal = Number(data.principal || 0);
      const rate = Number(data.interest_rate || 0);
      const tenure = Number(data.tenure_months || 12);
      const emi = Number(data.emi) || Math.round(this.calculateEMI(principal, rate, tenure));
      const record = {
        name: String(data.name || '').trim(),
        lender: String(data.lender || '').trim(),
        principal,
        remaining_balance: Number(data.remaining_balance ?? principal),
        interest_rate: rate,
        tenure_months: tenure,
        emi,
        start_date: data.start_date || global.StorageService.todayISO(),
        due_day: Number(data.due_day || 5),
        status: 'active',
        payments: [],
        created_at: nowISO()
      };
      const id = await DB().add('loans', record);
      return { ...record, id };
    },
    async logPayment(id, amount, accountId) {
      const loan = await DB().get('loans', Number(id));
      if (!loan) throw new Error('Loan not found');
      const amt = Number(amount || loan.emi || 0);
      const remaining = Math.max(0, Number(loan.remaining_balance || 0) - amt);
      const payments = Array.isArray(loan.payments) ? [...loan.payments] : [];
      payments.push({ date: global.StorageService.todayISO(), amount: amt });
      if (accountId) {
        await TransactionRepository.create({
          type: 'expense',
          amount: amt,
          account_id: Number(accountId),
          category: 'EMI & Loans',
          description: `EMI Payment - ${loan.name}`,
          date: global.StorageService.todayISO()
        });
      }
      const updated = {
        ...loan,
        remaining_balance: Math.round(remaining * 100) / 100,
        status: remaining <= 0.01 ? 'closed' : 'active',
        payments
      };
      await DB().put('loans', updated);
      return updated;
    },
    async delete(id) {
      return DB().delete('loans', Number(id));
    }
  };

  const PersonLedgerRepository = {
    async getAll() {
      return DB().getAll('person_ledger');
    },
    async create(data) {
      const record = {
        person_name: String(data.person_name || '').trim(),
        phone: String(data.phone || '').trim(),
        type: data.type === 'borrowed' ? 'borrowed' : 'lent',
        amount: Number(data.amount || 0),
        settled_amount: Number(data.settled_amount || 0),
        date: data.date || global.StorageService.todayISO(),
        due_date: data.due_date || '',
        notes: String(data.notes || '').trim(),
        status: 'open',
        created_at: nowISO()
      };
      const id = await DB().add('person_ledger', record);
      return { ...record, id };
    },
    async settle(id, amount) {
      const entry = await DB().get('person_ledger', Number(id));
      if (!entry) throw new Error('Entry not found');
      const totalSettled = Math.min(
        Number(entry.amount || 0),
        Number(entry.settled_amount || 0) + Number(amount ?? entry.amount)
      );
      const updated = {
        ...entry,
        settled_amount: totalSettled,
        status: totalSettled >= Number(entry.amount || 0) - 0.01 ? 'settled' : 'open'
      };
      await DB().put('person_ledger', updated);
      return updated;
    },
    async delete(id) {
      return DB().delete('person_ledger', Number(id));
    }
  };

  const ReminderRepository = {
    async getAll() {
      const items = await DB().getAll('reminders');
      return items.sort((a, b) => String(a.due_date || '').localeCompare(String(b.due_date || '')));
    },
    async create(data) {
      const record = {
        title: String(data.title || '').trim(),
        amount: Number(data.amount || 0),
        due_date: data.due_date || global.StorageService.todayISO(),
        recurrence: data.recurrence || 'once',
        priority: data.priority || 'normal',
        notes: String(data.notes || '').trim(),
        completed: false,
        created_at: nowISO()
      };
      const id = await DB().add('reminders', record);
      return { ...record, id };
    },
    async toggleComplete(id) {
      const item = await DB().get('reminders', Number(id));
      if (!item) throw new Error('Reminder not found');
      const updated = { ...item, completed: !item.completed };
      await DB().put('reminders', updated);
      return updated;
    },
    async delete(id) {
      return DB().delete('reminders', Number(id));
    }
  };

  const PlanningRepository = {
    // Budgets
    async getBudgets() { return DB().getAll('budgets'); },
    async saveBudget(data) {
      const record = {
        category: String(data.category || '').trim(),
        limit: Number(data.limit || 0),
        month: data.month || global.StorageService.currentMonthISO()
      };
      if (data.id) {
        record.id = Number(data.id);
        await DB().put('budgets', record);
        return record;
      }
      const id = await DB().add('budgets', record);
      return { ...record, id };
    },
    async deleteBudget(id) { return DB().delete('budgets', Number(id)); },

    // Financial Goals
    async getGoals() { return DB().getAll('financial_goals'); },
    async addGoal(data) {
      const record = {
        name: String(data.name || '').trim(),
        target_amount: Number(data.target_amount || 0),
        current_amount: Number(data.current_amount || 0),
        target_date: data.target_date || '',
        created_at: nowISO()
      };
      const id = await DB().add('financial_goals', record);
      return { ...record, id };
    },
    async updateGoalProgress(id, amountToAdd) {
      const g = await DB().get('financial_goals', Number(id));
      if (!g) return null;
      const updated = { ...g, current_amount: Math.max(0, Number(g.current_amount || 0) + Number(amountToAdd || 0)) };
      await DB().put('financial_goals', updated);
      return updated;
    },
    async deleteGoal(id) { return DB().delete('financial_goals', Number(id)); },

    // Wishlist
    async getWishlist() { return DB().getAll('wishlist'); },
    async addWishlist(data) {
      const record = {
        name: String(data.name || '').trim(),
        estimated_cost: Number(data.estimated_cost || 0),
        priority: data.priority || 'medium',
        purchased: false,
        created_at: nowISO()
      };
      const id = await DB().add('wishlist', record);
      return { ...record, id };
    },
    async toggleWishlist(id) {
      const w = await DB().get('wishlist', Number(id));
      if (!w) return null;
      const updated = { ...w, purchased: !w.purchased };
      await DB().put('wishlist', updated);
      return updated;
    },
    async deleteWishlist(id) { return DB().delete('wishlist', Number(id)); },

    // Shopping List
    async getShoppingList() { return DB().getAll('shopping_list'); },
    async addShoppingItem(data) {
      const record = {
        name: String(data.name || '').trim(),
        estimated_cost: Number(data.estimated_cost || 0),
        checked: false,
        created_at: nowISO()
      };
      const id = await DB().add('shopping_list', record);
      return { ...record, id };
    },
    async toggleShoppingItem(id) {
      const s = await DB().get('shopping_list', Number(id));
      if (!s) return null;
      const updated = { ...s, checked: !s.checked };
      await DB().put('shopping_list', updated);
      return updated;
    },
    async deleteShoppingItem(id) { return DB().delete('shopping_list', Number(id)); },

    // Emergency Fund
    async getEmergencyFund() {
      const items = await DB().getAll('emergency_fund');
      return items[0] || { id: 1, monthly_expenses: 0, target_months: 6, current_saved: 0 };
    },
    async saveEmergencyFund(data) {
      const record = {
        id: 1,
        monthly_expenses: Number(data.monthly_expenses || 0),
        target_months: Number(data.target_months || 6),
        current_saved: Number(data.current_saved || 0),
        updated_at: nowISO()
      };
      await DB().put('emergency_fund', record);
      return record;
    },

    // No-spend challenge
    async getNoSpendChallenge() {
      const items = await DB().getAll('no_spend_challenge');
      return items[0] || { id: 1, streak: 0, best_streak: 0, last_check_in: null, active: true };
    },
    async checkInNoSpend() {
      const current = await this.getNoSpendChallenge();
      const today = global.StorageService.todayISO();
      if (current.last_check_in === today) return current;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yISO = yesterday.toISOString().slice(0, 10);
      const nextStreak = current.last_check_in === yISO ? (current.streak || 0) + 1 : 1;
      const updated = {
        id: 1,
        streak: nextStreak,
        best_streak: Math.max(current.best_streak || 0, nextStreak),
        last_check_in: today,
        active: true
      };
      await DB().put('no_spend_challenge', updated);
      return updated;
    }
  };

  const SettingsRepository = {
    defaults: {
      currency: typeof DEFAULT_CURRENCY !== 'undefined' ? DEFAULT_CURRENCY : 'INR',
      currency_symbol: typeof DEFAULT_CURRENCY_SYMBOL !== 'undefined' ? DEFAULT_CURRENCY_SYMBOL : '₹',
      date_format: typeof DEFAULT_DATE_FORMAT !== 'undefined' ? DEFAULT_DATE_FORMAT : 'd/m/Y',
      theme: typeof DEFAULT_THEME !== 'undefined' ? DEFAULT_THEME : 'light',
      profile_name: 'Personal Account',
      profile_email: '',
      profile_bio: 'Local-first privacy finance workspace',
      profile_avatar: ''
    },

    async get(key, fallback) {
      const row = await DB().get('settings', key);
      return row !== undefined ? row.value : (fallback !== undefined ? fallback : this.defaults[key]);
    },

    async set(key, value) {
      await DB().put('settings', { key, value, updated_at: nowISO() });
      return value;
    },

    async getAll() {
      const rows = await DB().getAll('settings');
      const map = { ...this.defaults };
      rows.forEach((r) => {
        map[r.key] = r.value;
      });
      return map;
    }
  };

  const BackupRepository = {
    async exportData() {
      const data = {};
      for (const storeName of DB().STORES) {
        data[storeName] = await DB().getAll(storeName);
      }
      const payload = {
        app: 'Fibbl',
        version: DB().DB_VERSION,
        exported_at: nowISO(),
        data
      };
      return JSON.stringify(payload, null, 2);
    },

    async importData(jsonContent) {
      const parsed = typeof jsonContent === 'string' ? JSON.parse(jsonContent) : jsonContent;
      if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error('Invalid Fibbl backup file format.');
      }
      await DB().clearAll();
      for (const storeName of DB().STORES) {
        const records = parsed.data[storeName];
        if (!Array.isArray(records) || records.length === 0) continue;
        for (const rec of records) {
          await DB().put(storeName, rec);
        }
      }
      return true;
    },

    async deleteAllData() {
      await DB().clearAll();
      try { global.localStorage.clear(); } catch (_err) { /* ignore */ }
      try { global.sessionStorage.clear(); } catch (_err) { /* ignore */ }
      try {
        if (global.caches && global.caches.keys) {
          const keys = await global.caches.keys();
          await Promise.all(keys.map((k) => global.caches.delete(k)));
        }
      } catch (_err) { /* ignore */ }
      return true;
    }
  };

  global.AccountRepository = AccountRepository;
  global.CategoryRepository = CategoryRepository;
  global.TransactionRepository = TransactionRepository;
  global.BillsSubscriptionsRepository = BillsSubscriptionsRepository;
  global.CreditCardRepository = CreditCardRepository;
  global.LoanRepository = LoanRepository;
  global.PersonLedgerRepository = PersonLedgerRepository;
  global.ReminderRepository = ReminderRepository;
  global.PlanningRepository = PlanningRepository;
  global.SettingsRepository = SettingsRepository;
  global.BackupRepository = BackupRepository;
})(window);
