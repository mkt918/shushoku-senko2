import { suite } from './t.mjs';
await suite('ブラウザ内の保存の名前', async ({ check }) => {
  await check('storage-names', `
    Store.changed(); await E2E.wait(600); await Watch._db();
    const keys = Object.keys(localStorage);
    const dbs = (await indexedDB.databases()).map(d => d.name);
    return { keys: keys.every(k => k.startsWith('shushoku-senko2:')), hasAutosave: keys.includes('shushoku-senko2:autosave'), db: dbs.includes('shushoku-senko2') && !dbs.includes('shushoku-senko') };
  `, { keys: true, hasAutosave: true, db: true });
});
