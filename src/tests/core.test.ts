import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doctidexHome, repository, selector, revisionPath, installationKey } from '../model.ts';
import { reachable } from "../graph.ts";
import { emptyLocal } from "../workspace.ts";

// Exercise default and configured home resolution without touching a filesystem.
test('resolves home from the supplied environment', () => {
  assert.equal(doctidexHome({ HOME: '/fixture' }), '/fixture/.doctidex');
  assert.equal(doctidexHome({ HOME: '/fixture', DOCTIDEX_HOME: '/cache' }), '/cache');
});

// Repository identity is transport-neutral and revision paths reserve intermediate directories.
test('normalizes Git identities and projects branch and tag paths', () => {
  assert.deepEqual(repository('https://EXAMPLE.test/team/Guide.git').identity,
    repository('git@example.test:team/Guide.git').identity);
  assert.equal(revisionPath(selector('branch:release/v3')), 'branch~release/v3~');
  assert.equal(revisionPath(selector('branch:release')), 'branch~release~');
  assert.throws(() => selector('tag:release/'));
  assert.throws(() => repository('https://example.test/team/../../outside.git'));
});

// Graph reachability retains reachable back edges and excludes a disconnected cycle.
test('computes reachability for connected and disconnected cycles', () => {
  const a = { url: 'https://example.test/team/a.git', selector: selector('branch:main'), commit: 'a'.repeat(40) };
  const b = { url: 'https://example.test/team/b.git', selector: selector('branch:main'), commit: 'b'.repeat(40) };
  const aKey = installationKey(a), bKey = installationKey(b);
  const graph = emptyLocal();
  graph.bindings = [
    { source: aKey, ref: b, temporary: false },
    { source: bKey, ref: a, temporary: false }
  ];
  assert.equal(reachable(graph).size, 0);
  graph.bindings.push({ source: '', ref: a, temporary: false });
  assert.deepEqual(reachable(graph), new Set([aKey, bKey]));
});
