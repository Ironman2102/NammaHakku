"""Build frontend/public/data/schemes.json = curated 20 (verified) + Seva Sindhu 1,624 (agent rules)
+ Central + Karnataka research (CONTRACT_V5_CATALOG.md). Run: python backend/scripts/build_catalog.py"""
import json, re, html
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAT = ROOT / '.builds' / 'catalog'
OUT = ROOT / 'frontend' / 'public' / 'data' / 'schemes.json'
FIELDS = {'age', 'gender', 'marital_status', 'ration_card', 'annual_income', 'monthly_income', 'caste_category', 'is_student',
          'disability', 'ex_serviceman_family', 'receiving_pension', 'owns_business', 'is_farmer', 'occupation', 'is_minority',
          'residence', 'pregnant_or_new_mother', 'spouse_died_in_service', 'death_due_to_service', 'family_pension_type'}
OPS = {'eq', 'neq', 'in', 'gte', 'lte', 'gt', 'lt', 'true', 'false'}
SERVICE_CATS = {'certificate', 'licence', 'registration', 'utility'}

norm = lambda s: re.sub(r'[^a-z0-9]+', '', (s or '').lower())
def clean(t, n):
    t = re.sub(r'<[^>]+>', ' ', html.unescape(str(t or '')))
    t = re.sub(r'\s+', ' ', t).strip()
    return t[:n]
def num(v):
    try:
        n = int(float(v)); return n if n > 0 else None
    except (TypeError, ValueError):
        return None
def good_rules(rules, where):
    out = []
    for r in rules or []:
        if r.get('field') not in FIELDS or r.get('op') not in OPS:
            print('  drop rule', where, r); continue
        if r['op'] == 'in' and not isinstance(r.get('value'), list):
            r['value'] = [r.get('value')]
        r.setdefault('label_en', r['field'].replace('_', ' '))
        out.append({k: r.get(k) for k in ('field', 'op', 'value', 'label_en')})
    return out
def load(name):
    p = CAT / name
    return json.loads(p.read_text(encoding='utf8')) if p.exists() else []

curated = json.loads((ROOT / 'backend' / 'data' / 'schemes_curated.json').read_text(encoding='utf8'))
src = json.loads((ROOT / 'backend' / 'scripts' / 'sevasindhu_services_clean.json').read_text(encoding='utf8'))
docs = {int(d['id'][3:]): d for d in json.loads((ROOT / 'frontend' / 'public' / 'data' / 'services_docs.json').read_text(encoding='utf8'))}

out, seen = [], set()
for c in curated:
    c = dict(c); c.setdefault('kind', 'service' if c.get('category') == 'certificate' and c['id'] != 'senior-citizen-card' else 'benefit')
    c.setdefault('rules_source', 'official'); c.setdefault('level', 'state'); c['curated'] = True
    out.append(c); seen.add(norm(c['name']))

ss = {}
for k in range(1, 5):
    for e in load(f'ss_{k}.json'):
        ss[int(e['i'])] = e
print('seva sindhu entries with rules:', len(ss), '/', len(src))
n_ss = 0
for i, s in enumerate(src):
    name = (s.get('Service_name') or '').strip()
    if not name or norm(name) in seen: continue
    e = ss.get(i, {})
    d = docs.get(i, {})
    cat = e.get('category') or 'other'
    kind = e.get('kind') or ('service' if cat in SERVICE_CATS else 'benefit')
    out.append({
        'id': f'ss-{i:04d}', 'name': name, 'dept': s.get('dept_name'), 'level': 'state', 'source': 'Seva Sindhu',
        'kind': kind, 'category': cat,
        'benefit': {'amount_per_year': num(e.get('amount_per_year')), 'amount_one_time': num(e.get('amount_one_time')),
                    'text_en': e.get('benefit_en') or None, 'source_url': 'https://sevasindhu.karnataka.gov.in'},
        'delivery_days': num(s.get('delivery')), 'fee_text': clean(s.get('chargers'), 80),
        'documents': d.get('docs', []), 'definition': clean(s.get('definition'), 220),
        'eligibility_text': clean(s.get('eligibility'), 260),
        'rules': good_rules(e.get('rules'), f'ss-{i}') if e else [],
        'rules_source': e.get('rules_source') or ('ai_inferred' if e else None),
        'apply_url': 'https://sevasindhu.karnataka.gov.in', 'verified': False,
    })
    seen.add(norm(name)); n_ss += 1

n_ext = {}
for fname, level in (('karnataka.json', 'state'), ('central.json', 'central')):
    for e in load(fname):
        name = (e.get('name') or '').strip()
        n = norm(name)
        # skip duplicates: same name, or one name contained in a curated/earlier name (e.g. "Widow Pension")
        if not name or n in seen or (len(n) >= 10 and any(n in x or x in n for x in seen if len(x) >= 10)): continue
        eid = re.sub(r'[^a-z0-9-]+', '-', (e.get('id') or name).lower()).strip('-')
        cat = e.get('category') or 'other'
        out.append({
            'id': f'{"ka" if level == "state" else "in"}-{eid}', 'name': name, 'dept': e.get('dept'), 'level': level,
            'source': 'Government of Karnataka' if level == 'state' else 'Government of India',
            'kind': e.get('kind') or ('service' if cat in SERVICE_CATS else 'benefit'), 'category': cat,
            'benefit': {'amount_per_year': num(e.get('amount_per_year')), 'amount_one_time': num(e.get('amount_one_time')),
                        'text_en': e.get('benefit_en') or None, 'source_url': e.get('source_url')},
            'delivery_days': None, 'fee_text': None, 'documents': [],
            'definition': clean(e.get('benefit_en'), 220), 'eligibility_text': clean(e.get('eligibility_text'), 260),
            # research entries were compiled by AI agents and not checked line-by-line against official pages → always 'ai_inferred'
            'rules': good_rules(e.get('rules'), eid), 'rules_source': 'ai_inferred', 'research': True,
            'apply_url': e.get('apply_url') or e.get('source_url'), 'verified': False,
        })
        seen.add(norm(name)); n_ext[level] = n_ext.get(level, 0) + 1

ids = [x['id'] for x in out]
assert len(ids) == len(set(ids)), 'duplicate ids'
OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
from collections import Counter
print(f'wrote {len(out)} entries: curated {len(curated)}, seva sindhu {n_ss}, ext {n_ext}; {OUT.stat().st_size//1024} KB')
print('kind', Counter(x.get('kind') for x in out)); print('rules_source', Counter(x.get('rules_source') for x in out))
