from pathlib import Path
import re

source = Path('ASSESSMENT_SOURCE.txt').read_text(encoding='utf-8')
rows = ['# Assessment matrix', '', 'Runtime evidence is blocked by Docker and package access. See docs/VERIFICATION.md.', '',
        '| Assessment | Requirement | Implementation | Verification | Evidence | Status |',
        '|---|---|---|---|---|---|']
modules = {
    '01': ('web/app/', 'Playwright and Vitest', 'PARTIAL'),
    '02': ('api/policies.mjs, api/claims.mjs, api/documents.mjs', 'Supertest lifecycle', 'PARTIAL'),
    '03': ('db/, api/db.mjs', 'Migration and persisted constraints', 'IMPLEMENTED'),
    '04': ('api/auth.mjs, api/documents.mjs, api/server.mjs', 'Role, ownership and session checks', 'PARTIAL'),
    '05': ('python/engine.py, python/premium.py', 'Decimal unit tests and FastAPI pytest', 'PARTIAL'),
    '06': ('python/analytics.py, api/catalog.mjs', 'Analytics pytest and dashboard check', 'IMPLEMENTED'),
    '07': ('api/claims.mjs, api/worker.mjs', 'State, retry and concurrency integration tests', 'IMPLEMENTED'),
    '08': ('api/storage.mjs, api/email-worker.mjs, api/catalog.mjs, api/claims.mjs', 'Storage and synthetic integration rehearsal', 'PARTIAL'),
    '09': ('compose.yaml, Dockerfiles, scripts/start.ps1', 'Compose build and health', 'PARTIAL'),
    '10': ('.github/CODEOWNERS, .github/pull_request_template.md', 'Repository settings and release review', 'PARTIAL'),
    '11': ('.github/workflows/', 'Hosted workflow runs', 'PARTIAL'),
    '12': ('api/test/, python/test_services.py, web/tests/', 'Persisted assertions and browser suites', 'PARTIAL'),
    '13': ('api/openapi.json, docs/InsureCore.postman_collection.json', 'Swagger and contract exercise', 'PARTIAL'),
    '14': ('deploy/, scripts/backup.sh, scripts/restore-drill.sh', 'HTTPS smoke test and restore drill', 'PARTIAL'),
    '15': ('docs/OPERATIONS.md, api/test/lifecycle.test.mjs', 'Reproduce incidents and inspect state', 'PARTIAL'),
}

def add(section, requirement, location, method, evidence, status):
    escaped = requirement.replace('|', '/')
    rows.append(f'| {section} | {escaped} | {location} | {method} | {evidence} | {status} |')

sections = re.split(r'(?m)^Assessment (\d\d) – (.+)$', source)
for i in range(1, len(sections), 3):
    number, title, body = sections[i:i+3]
    body = body.split('7. Domain-Specific Capstone Challenge')[0]
    location, method, baseline = modules[number]
    section = f'{number} {title}'
    for line in body.splitlines():
        if not line or line in ('Learner implementation checklist', 'Acceptance criteria', 'Required evidence and deliverables'):
            continue
        status, where, verify = baseline, location, method
        if 'committed to the project GitHub' in line:
            status, where, verify = 'PENDING', 'Local Git and .github/', 'Inspect hosted Git history'
        elif any(term in line for term in ('test results are included', 'captured test run')):
            status, where = 'PARTIAL', location + ', docs/VERIFICATION.md'
        elif 'learner can explain' in line:
            status, where, verify = 'PENDING', 'docs/DEMO.md', 'Live technical review'
        elif 'setup/configuration' in line or 'README or documentation' in line:
            status, where, verify = 'IMPLEMENTED', 'README.md, docs/ARCHITECTURE.md, docs/OPERATIONS.md', 'Review instructions and design'
        elif 'Screenshots, short screen recording' in line:
            status, where, verify = 'PARTIAL', 'docs/DEMO.md, docs/InsureCore.postman_collection.json', 'Capture local browser and API evidence'
        add(section, line, where, verify, 'docs/VERIFICATION.md', status)
    objective = next(line for line in body.splitlines() if line.startswith('Objective:'))
    for item in re.split(r',\s+|;\s+|\s+and\s+', objective.removeprefix('Objective: ')):
        if item.strip():
            add(section, item.strip().rstrip('.'), location, method, 'PROJECT_STATUS.md', baseline)

for section in re.split(r'(?m)^(?=\d+\. )', source):
    header, _, body = section.partition('\n')
    if not re.match(r'^\d+\. ', header) or header.startswith('6.'):
        continue
    for line in body.splitlines():
        if line.strip() and 'TECHNICAL SKILLS' not in line and 'Learner Project Brief' not in line:
            pending = any(term in line.lower() for term in ('live application url', 'deployed application', 'github repository url', 'live review', 'ci/cd run evidence'))
            add(header, line, 'README.md, PROJECT_STATUS.md', 'Review source and submission evidence',
                'docs/VERIFICATION.md', 'PENDING' if pending else 'PARTIAL')
Path('ASSESSMENT_MATRIX.md').write_text('\n'.join(rows)+'\n', encoding='utf-8')
