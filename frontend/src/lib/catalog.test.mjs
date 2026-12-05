// v5 catalogue sanity – run: node frontend/src/lib/catalog.test.mjs
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { matchSchemes, totalUnclaimed, nextQuestion } from './matching.js'
import { funnel } from './funnel.js'
import { QUESTIONS, FIELD_ALIASES } from './questions.js'

const all = JSON.parse(readFileSync(new URL('../../public/data/schemes.json', import.meta.url), 'utf8'))
const qf = new Set(QUESTIONS.map(q => q.field))
for (const s of all) for (const r of s.rules || []) assert.ok(qf.has(FIELD_ALIASES[r.field] || r.field), `${s.id}: no question for ${r.field}`)
const benefit = ms => ms.filter(m => m.status !== 'check' && m.scheme.kind === 'benefit')

const lakshmi = { age: 58, gender: 'female', marital_status: 'widow', ration_card: 'BPL', monthly_income: 8000, ex_serviceman_family: true,
  receiving_pension: false, is_student: false, disability: false, owns_business: false, is_farmer: false, occupation: 'none', residence: 'rural' }
const lm = matchSchemes(lakshmi, all)
const lb = benefit(lm)
console.log(`catalogue ${all.length} · Lakshmi: ${lb.filter(m => m.status === 'likely').length} likely + ${lb.filter(m => m.status === 'possible').length} possible benefits, `
  + `${lm.length - lb.length} services · ₹${totalUnclaimed(lm, lakshmi)}/yr · funnel open ${funnel(all, lakshmi).open}`)
assert.ok(lb.length >= 15, 'Lakshmi should see many benefits')
  assert.ok(lb.filter(m => m.status === 'likely').every(m => m.scheme.curated), 'only curated benefits are likely')
assert.ok(totalUnclaimed(lm, lakshmi) >= 33600)
const man = { age: 30, gender: 'male', marital_status: 'married', is_student: false, owns_business: true, is_farmer: true }
const mm = benefit(matchSchemes(man, all))
assert.ok(!mm.some(m => /widow/i.test(m.scheme.name) && m.status === 'likely'), 'no likely widow schemes for a married man')
console.log(`30-yr farmer with a shop: ${mm.length} benefits`)
// question flow ends
let p = { answered: {} }, n = 0
for (let q; (q = nextQuestion(p, all, { docFree: true, maxQuestions: 15 })) && n < 40; n++) p = { ...p, [q.field]: null, answered: { ...p.answered, [q.field]: true } }
assert.ok(n <= 15, 'question budget respected')
console.log('CATALOG TESTS PASSED')
