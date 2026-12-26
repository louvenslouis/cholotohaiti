import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const documentUrl = 'https://firestore.googleapis.com/v1/projects/choloto-6aa5b/databases/(default)/documents/support_bot/config?mask.fieldPaths=plans';

function field(map, key) {
  return map?.[key];
}

function string(map, key) {
  return field(map, key)?.stringValue;
}

function integer(map, key) {
  const raw = field(map, key)?.integerValue;
  const parsed = Number(raw);
  return raw === undefined || !Number.isSafeInteger(parsed) ? null : parsed;
}

function boolean(map, key) {
  return field(map, key)?.booleanValue === true;
}

function records(fields, key) {
  return (field(fields, key)?.arrayValue?.values ?? [])
    .map(value => value.mapValue?.fields)
    .filter(Boolean);
}

function valid(plan) {
  return typeof plan.name === 'string' && plan.name.trim().length > 0 &&
    Number.isSafeInteger(plan.amountHtgMinor) && plan.amountHtgMinor > 0 &&
    Number.isSafeInteger(plan.amountUsdMinor) && plan.amountUsdMinor > 0 &&
    Number.isInteger(plan.months) && plan.months >= 1 && plan.months <= 36;
}

export function extractPricing(document) {
  const fields = document?.fields ?? {};
  const configured = records(fields, 'plans');
  let plans;
  if (fields.plans !== undefined) {
    plans = configured
      .filter(record => boolean(record, 'enabled'))
      .map(record => ({
        name: string(record, 'name')?.trim(),
        amountHtgMinor: integer(record, 'amountHtgMinor'),
        amountUsdMinor: integer(record, 'amountUsdMinor'),
        months: integer(record, 'months'),
      }))
      .filter(valid);
  } else {
    const groups = new Map();
    for (const record of records(fields, 'paymentMethods')) {
      if (!boolean(record, 'enabled')) continue;
      const currency = string(record, 'currency');
      const amount = integer(record, 'amountMinor');
      const months = integer(record, 'months');
      if (!['HTG', 'USD'].includes(currency) || !Number.isSafeInteger(amount) || amount <= 0 || !Number.isInteger(months)) continue;
      const group = groups.get(months) ?? { HTG: new Set(), USD: new Set() };
      group[currency].add(amount);
      groups.set(months, group);
    }
    plans = [...groups.entries()]
      .filter(([, group]) => group.HTG.size === 1 && group.USD.size === 1)
      .map(([months, group]) => ({
        name: `${months} mois`,
        amountHtgMinor: group.HTG.values().next().value,
        amountUsdMinor: group.USD.values().next().value,
        months,
      }))
      .filter(valid);
  }
  plans.sort((a, b) => a.months - b.months || a.name.localeCompare(b.name));
  return { plans };
}

async function main() {
  const output = process.argv[2];
  if (!output) throw new Error('Output path required');
  const response = await fetch(documentUrl, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    throw new Error(`Pricing fetch failed: HTTP ${response.status}`);
  }
  const document = await response.json();
  if (!document.fields?.plans?.arrayValue) throw new Error('Published plans not found');
  await writeFile(output, `${JSON.stringify(extractPricing(document), null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
