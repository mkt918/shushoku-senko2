// 合否を返す小さなテストの仕組み（tools/e2e/lib.mjs の上に作る）
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
import { launch } from '../e2e/lib.mjs';

export const SITE = fileURLToPath(new URL('../../site', import.meta.url));

/** suite(名前, async ({ b, check }) => {...}, { boot: 起動の引数 }) */
export async function suite(name, fn, { boot = {} } = {}) {
  const b = await launch({ site: SITE });
  let pass = 0, fail = 0;
  const check = async (title, js, expected) => {
    let got;
    try {
      got = await b.ev(`(async()=>{ ${js} })()`);
      assert.deepStrictEqual(got, expected);
      pass++; console.log(`  ok   ${title}`);
    } catch (e) {
      fail++; console.log(`  FAIL ${title}\n       ${String(e.message).split('\n').slice(0, 12).join('\n       ')}`);
    }
  };
  console.log(`# ${name}`);
  try {
    await b.boot(undefined, boot);
    await fn({ b, check });
  } catch (e) {
    fail++; console.log(`  FAIL (中断) ${e.message.slice(0, 600)}`);
  } finally {
    if (b.log.length) console.log('  ブラウザの記録:', b.log.slice(0, 10));
    await b.close();
  }
  console.log(`# ${name}: ${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}
