/**
 * Fibbl IndexedDB Database Layer (FibblDB v1)
 * Manages all 19 client-side object stores completely offline.
 */
(function (global) {
  'use strict';

  const DB_NAME = 'FibblDB';
  const DB_VERSION = 1;

  const STORES = [
    'accounts',
    'transactions',
    'categories',
    'credit_cards',
    'loans',
    'person_ledger',
    'reminders',
    'settings',
    'bills_subscriptions',
    'budgets',
    'attachments',
    'reports_cache',
    'wishlist',
    'shopping_list',
    'emergency_fund',
    'debt_payoff',
    'no_spend_challenge',
    'financial_goals',
    'insights'
  ];

  const KEY_PATH_BY_STORE = {
    settings: 'key',
    reports_cache: 'key'
  };

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = global.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        STORES.forEach((storeName) => {
          if (!db.objectStoreNames.contains(storeName)) {
            const keyPath = KEY_PATH_BY_STORE[storeName] || 'id';
            const opts = KEY_PATH_BY_STORE[storeName]
              ? { keyPath }
              : { keyPath, autoIncrement: true };
            const store = db.createObjectStore(storeName, opts);
            if (storeName === 'transactions') {
              store.createIndex('date', 'date', { unique: false });
              store.createIndex('type', 'type', { unique: false });
              store.createIndex('account_id', 'account_id', { unique: false });
            } else if (storeName === 'bills_subscriptions') {
              store.createIndex('next_due_date', 'next_due_date', { unique: false });
            } else if (storeName === 'reminders') {
              store.createIndex('due_date', 'due_date', { unique: false });
            } else if (storeName === 'categories') {
              store.createIndex('type', 'type', { unique: false });
            }
          }
        });
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error('Failed to open IndexedDB'));
      };
    });
    return dbPromise;
  }

  async function withStore(storeName, mode, callback) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      try {
        result = callback(store, tx);
      } catch (err) {
        reject(err);
        return;
      }
      if (result && typeof result.onsuccess === 'object') {
        result.onsuccess = () => resolve(result.result);
        result.onerror = () => reject(result.error);
      } else {
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
      }
    });
  }

  const DEFAULT_CATEGORIES = [
    { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981' },
    { name: 'Freelance', type: 'income', icon: 'laptop', color: '#06B6D4' },
    { name: 'Investments', type: 'income', icon: 'trending-up', color: '#6366F1' },
    { name: 'Gifts', type: 'income', icon: 'gift', color: '#EC4899' },
    { name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#14B8A6' },
    { name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#F97316' },
    { name: 'Groceries', type: 'expense', icon: 'shopping-bag', color: '#22C55E' },
    { name: 'Transport', type: 'expense', icon: 'car', color: '#3B82F6' },
    { name: 'Housing & Rent', type: 'expense', icon: 'home', color: '#8B5CF6' },
    { name: 'Utilities', type: 'expense', icon: 'zap', color: '#EAB308' },
    { name: 'Healthcare', type: 'expense', icon: 'heart', color: '#EF4444' },
    { name: 'Shopping', type: 'expense', icon: 'tag', color: '#EC4899' },
    { name: 'Entertainment', type: 'expense', icon: 'film', color: '#A855F7' },
    { name: 'Education', type: 'expense', icon: 'book', color: '#0EA5E9' },
    { name: 'Bills & Subscriptions', type: 'expense', icon: 'repeat', color: '#64748B' },
    { name: 'EMI & Loans', type: 'expense', icon: 'percent', color: '#DC2626' },
    { name: 'Other Expense', type: 'expense', icon: 'more-horizontal', color: '#94A3B8' }
  ];

  async function seedDefaults() {
    const existingCats = await FibblDB.count('categories');
    if (existingCats === 0) {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('categories', 'readwrite');
        const store = tx.objectStore('categories');
        DEFAULT_CATEGORIES.forEach((cat) => store.add(cat));
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }
  }

  const FibblDB = {
    DB_NAME,
    DB_VERSION,
    STORES,
    open: openDB,
    ready: async () => {
      await openDB();
      await seedDefaults();
    },
    getAll: (storeName) => withStore(storeName, 'readonly', (s) => s.getAll()),
    get: (storeName, key) => withStore(storeName, 'readonly', (s) => s.get(key)),
    add: (storeName, value) => withStore(storeName, 'readwrite', (s) => s.add(value)),
    put: (storeName, value) => withStore(storeName, 'readwrite', (s) => s.put(value)),
    delete: (storeName, key) => withStore(storeName, 'readwrite', (s) => s.delete(key)),
    clear: (storeName) => withStore(storeName, 'readwrite', (s) => s.clear()),
    count: (storeName) => withStore(storeName, 'readonly', (s) => s.count()),
    clearAll: async () => {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORES, 'readwrite');
        STORES.forEach((name) => tx.objectStore(name).clear());
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    },
    resetDatabase: async () => {
      if (dbPromise) {
        const db = await dbPromise;
        db.close();
        dbPromise = null;
      }
      await new Promise((resolve) => {
        const req = global.indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }
  };

  global.FibblDB = FibblDB;
})(window);
