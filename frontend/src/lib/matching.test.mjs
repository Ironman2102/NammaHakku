// A2 – run: node frontend/src/lib/matching.test.mjs
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { matchSchemes, totalUnclaimed, missingDocs, nextQuestion, newlyUnlocked, evaluateRule } from './matching.js'
import { QUESTIONS } from './questions.js'

// unit tests run on the 20 hand-checked schemes; the full catalogue has its own sanity check (catalog.test.mjs)
const schemes = JSON.parse(readFileSync(new URL('../../../backend/data/schemes_curated.json', import.meta.url), 'utf8'))
const ids = ms => ms.map(m => m.scheme.id)
const statusOf = (ms, id) => ms.find(m => m.scheme.id === id)?.status

function show(title, profile) {
  const ms = matchSchemes(profile, schemes)
  console.log(`\n=== ${title} ===`)
  for (const m of ms) console.log(`  ${m.status.padEnd(8)} ${m.scheme.id.padEnd(30)} ₹${m.scheme.benefit.amount_per_year ?? '-'}  unknown=[${m.unknown}]`)
  console.log(`  TOTAL unclaimed/yr: ₹${totalUnclaimed(ms, profile)}`)
  return ms
}

// Simulate the questionnaire: answer with `truth`, "don't know" when truth has no value.
function questionnaire(start, truth) {
  let p = { ...start, answered: {} }
  const asked = []
  for (let q; (q = nextQuestion(p, schemes));) {
    asked.push(q.field)
    p = { ...p, [q.field]: truth[q.field] ?? null, answered: { ...p.answered, [q.field]: true } }
    assert.ok(asked.length <= 7, 'max 7 questions')
  }
  return { p, asked }
}

// --- unit checks
assert.equal(evaluateRule({ field: 'age', op: 'gte', value: 60 }, { age: 58 }), false)
assert.equal(evaluateRule({ field: 'age', op: 'gte', value: 60 }, { age: null }), null)
assert.equal(evaluateRule({ field: 'annual_income', op: 'lte', value: 120000 }, { monthly_income: 8000 }), true)
assert.equal(evaluateRule({ field: 'ration_card', op: 'in', value: ['BPL', 'AAY'] }, { ration_card: 'APL' }), false)
assert.equal(evaluateRule({ field: 'receiving_pension', op: 'false' }, { receiving_pension: false }), true)
for (const s of schemes) for (const r of s.rules) {
  assert.ok(QUESTIONS.some(q => q.field === r.field) || r.field === 'annual_income', `question exists for ${r.field}`)
}

// --- Lakshmi (fully known)
const lakshmi = { id: 'l', age: 58, gender: 'female', marital_status: 'widow', ration_card: 'BPL', monthly_income: 8000,
  ex_serviceman_family: true, receiving_pension: false, answered: {} }
const lm = show('Lakshmi (58, BPL army widow)', lakshmi)
assert.equal(statusOf(lm, 'widow-pension'), 'likely')
assert.equal(statusOf(lm, 'ex-servicemen-widow-id'), 'likely')
assert.equal(statusOf(lm, 'gruha-lakshmi'), 'likely')
assert.equal(statusOf(lm, 'old-age-pension'), undefined, '58 < 60')
assert.equal(statusOf(lm, 'sandhya-suraksha'), undefined)
assert.equal(statusOf(lm, 'manaswini'), undefined, 'widow not eligible for Manaswini')
const lLikPos = lm.filter(m => m.status !== 'check').length
assert.ok(lLikPos >= 4 && lLikPos <= 9, `mother likely/possible = ${lLikPos}`)
assert.equal(totalUnclaimed(lm, lakshmi), 9600 + 24000)
assert.equal(totalUnclaimed(lm, { ...lakshmi, receiving_pension: true }), 24000)

// Lakshmi questionnaire starting from OCR-only profile (Aadhaar + ration card)
const lq = questionnaire({ id: 'l', age: 58, gender: 'female', ration_card: 'BPL' },
  { marital_status: 'widow', monthly_income: 8000, ex_serviceman_family: true, receiving_pension: false, is_student: false, disability: false, caste_category: null })
console.log(`  question sequence (from OCR profile): ${lq.asked.join(' → ')}`)
assert.equal(lq.asked[0], 'marital_status')
const lm2 = show('Lakshmi after questionnaire', lq.p)
assert.equal(statusOf(lm2, 'widow-pension'), 'likely')

// missingDocs
const md = missingDocs(schemes.find(s => s.id === 'widow-pension'), { aadhaar: {}, ration_card: {} })
console.log('  widow-pension docs:', md.map(d => `${d.have ? '✓' : '✗'}${d.docType}`).join(' '))
assert.ok(md.find(d => d.docType === 'ration_card').have && !md.find(d => d.docType === 'death_certificate').have)

// --- Daughter
const daughter = { id: 'd', relation: 'daughter', age: 19, gender: 'female', marital_status: 'single', is_student: true, ration_card: 'BPL', answered: {} }
const dm = show('Daughter (19, student, BPL)', daughter)
const dq = questionnaire(daughter, { monthly_income: 8000, ex_serviceman_family: true, caste_category: 'OBC', disability: false, receiving_pension: false })
console.log(`  question sequence: ${dq.asked.join(' → ')}`)
const dm2 = show('Daughter after questionnaire', dq.p)
assert.ok(dm.filter(m => m.scheme.category === 'scholarship').length >= 2, 'daughter gets 2+ scholarships')
assert.equal(statusOf(dm, 'girl-tuition-fee'), 'likely')
assert.equal(statusOf(dm, 'widow-pension'), undefined)
assert.equal(statusOf(dm, 'gruha-lakshmi'), undefined, 'single daughter is not head of family')
assert.equal(statusOf(dm2, 'soldier-children-scholarship'), 'likely')
assert.equal(statusOf(dm2, 'bc-post-matric'), 'likely')

// --- Life event: "turned 60" unlocks IGNOAP; "child joined college"
const before = matchSchemes(lakshmi, schemes)
const after = matchSchemes({ ...lakshmi, age: 60 }, schemes)
const unlocked = newlyUnlocked(before, after)
console.log(`\nLife event "turned 60" unlocks: ${unlocked}`)
assert.deepEqual(unlocked.sort(), ['old-age-pension', 'senior-citizen-card'])
assert.deepEqual(newlyUnlocked(ids(before), after).sort(), ['old-age-pension', 'senior-citizen-card'])

// sorting
const order = { likely: 0, possible: 1, check: 2 }
for (let i = 1; i < lm.length; i++) assert.ok(order[lm[i - 1].status] <= order[lm[i].status])

// 7-question cap
// 7 real questions answered → stop (OCR-filled fields like name/address must NOT count)
assert.equal(nextQuestion({ answered: { marital_status: 1, monthly_income: 1, receiving_pension: 1, ex_serviceman_family: 1, disability: 1, is_student: 1, caste_category: 1 } }, schemes), null)
assert.notEqual(nextQuestion({ age: 58, gender: 'female', ration_card: 'BPL', answered: { name: 1, dob: 1, age: 1, gender: 1, aadhaarLast4: 1, address: 1, district: 1, ration_card: 1, family_members: 1 } }, schemes), null)

// special family pension (Naik Dharambir pattern): army widow, death in service, aggravated by service, only ordinary FP
const sfpBase = { age: 58, gender: 'female', marital_status: 'widow', ex_serviceman_family: true, receiving_pension: true }
assert.equal(statusOf(matchSchemes(sfpBase, schemes), 'special-family-pension'), 'possible')
const sfpFull = { ...sfpBase, spouse_died_in_service: true, death_due_to_service: true, family_pension_type: 'ordinary' }
assert.equal(statusOf(matchSchemes(sfpFull, schemes), 'special-family-pension'), 'likely')
assert.equal(statusOf(matchSchemes({ ...sfpFull, family_pension_type: 'special' }, schemes), 'special-family-pension'), undefined)
assert.equal(statusOf(matchSchemes({ ...sfpFull, death_due_to_service: false }, schemes), 'special-family-pension'), undefined)
assert.equal(statusOf(matchSchemes({ ...sfpFull, ex_serviceman_family: false }, schemes), 'special-family-pension'), undefined)

// --- Money-first (doc-free) Lakshmi: nothing known, everything asked (≤10 questions)
{
  const truth = { age: 58, gender: 'female', marital_status: 'widow', ration_card: 'BPL', monthly_income: 8000,
    ex_serviceman_family: true, receiving_pension: false, is_student: false, disability: false }
  let p = { id: 'lf', relation: 'self', answered: {} }
  const asked = []
  for (let q; (q = nextQuestion(p, schemes, { docFree: true }));) {
    asked.push(q.field)
    p = { ...p, [q.field]: truth[q.field] ?? null, answered: { ...p.answered, [q.field]: true } }
    assert.ok(asked.length <= 10, 'doc-free max 10 questions')
  }
  console.log(`\nDoc-free Lakshmi sequence (${asked.length}): ${asked.join(' → ')}`)
  assert.equal(asked[0], 'gender')   // money-first order: gender → marital → age unlocks ₹24,000 by answer 3
  for (const f of ['age', 'gender', 'marital_status', 'ration_card', 'monthly_income', 'ex_serviceman_family', 'receiving_pension'])
    assert.ok(asked.includes(f), `doc-free asks ${f}`)
  const fm = show('Doc-free Lakshmi result', p)
  assert.ok(totalUnclaimed(fm, p) >= 33600, 'doc-free Lakshmi ≥ ₹33,600')
  // SFP follow-ups never asked for a non-army / non-widow person
  const q2 = nextQuestion({ age: 30, gender: 'male', marital_status: 'married', ex_serviceman_family: false,
    answered: { age: 1, gender: 1, marital_status: 1, ex_serviceman_family: 1 } }, schemes, { docFree: true })
  assert.ok(!q2 || !['spouse_died_in_service', 'death_due_to_service', 'family_pension_type'].includes(q2.field))
  // maxQuestions override
  assert.equal(nextQuestion({ answered: { age: 1, gender: 1 } }, schemes, { docFree: true, maxQuestions: 2 }), null)
}

console.log('\nALL TESTS PASSED')
