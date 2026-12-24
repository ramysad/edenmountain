"""Validate canonical component inventory and its synchronized CSV view."""
from pathlib import Path
from collections import Counter
import csv
import json

root = Path(__file__).resolve().parents[1]
rows = json.loads((root / 'assets/component-registry.json').read_text())['components']
assert len(rows) == 105, 'Expected 105 inventory entries'
ids = [row['id'] for row in rows]
assert len(set(ids)) == len(ids), 'Duplicate component ID'
expected = {'foundations': 22, 'core-inputs-actions': 21, 'feedback-status': 11, 'navigation': 10, 'overlays-disclosure': 8, 'data-display': 14, 'selection-filtering': 8, 'product-patterns': 11}
assert Counter(row['tier'] for row in rows) == expected, 'Tier count mismatch'
allowed = {'backlog', 'specified', 'in-design', 'in-development', 'qa', 'released', 'deprecated'}
graph = {}
for row in rows:
    assert row['status'] in allowed, f"Invalid status: {row['id']}"
    assert all(dep in ids for dep in row['dependencies']), f"Missing dependency: {row['id']}"
    graph[row['id']] = row['dependencies']
    if row['implementation']:
        for key in ('source', 'stories', 'evidence'):
            assert (root / row['implementation'][key]).is_file(), f"Missing implementation {key}: {row['id']}"
    if row['status'] == 'released':
        assert row['owner'] and row['implementation'], f"Release requires ownership/evidence: {row['id']}"
seen, active = set(), set()
def visit(key):
    assert key not in active, f'Dependency cycle at {key}'
    if key in seen:
        return
    active.add(key)
    for dep in graph[key]:
        visit(dep)
    active.remove(key)
    seen.add(key)
for key in graph:
    visit(key)
with (root / 'assets/component-backlog.csv').open(newline='') as f:
    csv_rows = list(csv.DictReader(f))
assert len(csv_rows) == len(rows), 'CSV row count mismatch'
for source, view in zip(rows, csv_rows):
    for key, value in view.items():
        expected_value = ' | '.join(source[key]) if isinstance(source[key], list) else str(source[key])
        assert value == expected_value, f"CSV out of sync: {source['id']}/{key}"
print(f"Validated {len(rows)} unique components, eight tiers, acyclic dependencies and synchronized CSV.")
print('Statuses:', dict(Counter(row['status'] for row in rows)))
