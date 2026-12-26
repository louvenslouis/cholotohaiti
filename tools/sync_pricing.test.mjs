import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPricing } from './sync_pricing.mjs';

function typed(value) {
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return { integerValue: String(value) };
  if (typeof value === 'string') return { stringValue: value };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typed(item)])) } };
}

function document(plans, paymentMethods) {
  return {
    fields: {
      ...(plans ? { plans: { arrayValue: { values: plans.map(typed) } } } : {}),
      paymentMethods: { arrayValue: { values: paymentMethods.map(typed) } },
    },
  };
}

test('publishes each active plan once with both prices and no payment coordinates', () => {
  const result = extractPricing(document([
    { id: 'month', name: 'Mensuel', amountHtgMinor: 250000, amountUsdMinor: 6000, months: 1, enabled: true },
    { id: 'quarter', name: 'Trimestriel', amountHtgMinor: 700000, amountUsdMinor: 17000, months: 3, enabled: true },
    { id: 'old', name: 'Ancien', amountHtgMinor: 100000, amountUsdMinor: 2000, months: 1, enabled: false },
  ], [{ name: 'MonCash', account: 'private-account', recipient: 'Private name', enabled: true }]));
  assert.deepEqual(result.plans.map(plan => plan.name), ['Mensuel', 'Trimestriel']);
  assert.deepEqual(result.plans[0], {name:'Mensuel',amountHtgMinor:250000,amountUsdMinor:6000,months:1});
  assert.doesNotMatch(JSON.stringify(result), /private-account|Private name|MonCash/);
});

test('legacy methods with conflicting prices hide that currency and duration', () => {
  const result = extractPricing(document(null, [
    { name: 'MonCash', currency: 'HTG', amountMinor: 250000, months: 1, enabled: true },
    { name: 'NatCash', currency: 'HTG', amountMinor: 300000, months: 1, enabled: true },
    { name: 'Zelle', currency: 'USD', amountMinor: 6000, months: 1, enabled: true },
  ]));
  assert.deepEqual(result.plans, []);
});

test('matching legacy methods become one plan with two currency equivalents', () => {
  const result = extractPricing(document(null, [
    { name: 'MonCash', currency: 'HTG', amountMinor: 250000, months: 1, enabled: true },
    { name: 'NatCash', currency: 'HTG', amountMinor: 250000, months: 1, enabled: true },
    { name: 'Zelle', currency: 'USD', amountMinor: 6000, months: 1, enabled: true },
  ]));
  assert.deepEqual(result.plans, [{ name: '1 mois', amountHtgMinor: 250000, amountUsdMinor: 6000, months: 1 }]);
});

test('an empty or disabled catalogue cannot revive old prices', () => {
  const methods = [
    { currency: 'HTG', amountMinor: 250000, months: 1, enabled: true },
    { currency: 'USD', amountMinor: 6000, months: 1, enabled: true },
  ];
  assert.deepEqual(extractPricing(document([], methods)).plans, []);
  assert.deepEqual(extractPricing(document([{ enabled: false }], methods)).plans, []);
  assert.deepEqual(extractPricing({ fields: { plans: { arrayValue: {} } } }).plans, []);
});
