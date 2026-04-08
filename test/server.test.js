'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

let server;
let baseUrl;

before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    baseUrl = `http://localhost:${server.address().port}`;
    resolve();
  });
}));

after(() => new Promise((resolve) => {
  server.close(resolve);
}));

async function postFiles(content1, content2, filename1 = 'a.txt', filename2 = 'b.txt') {
  const form = new FormData();
  form.append('file1', new Blob([content1], { type: 'text/plain' }), filename1);
  form.append('file2', new Blob([content2], { type: 'text/plain' }), filename2);

  const res = await fetch(`${baseUrl}/compare`, { method: 'POST', body: form });
  return { status: res.status, body: await res.json() };
}

describe('POST /compare', () => {
  it('returns 400 when no files are uploaded', async () => {
    const res = await fetch(`${baseUrl}/compare`, { method: 'POST' });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.error);
  });

  it('returns additions and deletions for changed files', async () => {
    const { status, body } = await postFiles('line1\nline2\n', 'line1\nline3\n');
    assert.equal(status, 200);
    assert.equal(body.additions, 1);
    assert.equal(body.deletions, 1);
    assert.equal(body.file1Name, 'a.txt');
    assert.equal(body.file2Name, 'b.txt');
  });

  it('returns zero changes for identical files', async () => {
    const { status, body } = await postFiles('same\ncontent\n', 'same\ncontent\n');
    assert.equal(status, 200);
    assert.equal(body.additions, 0);
    assert.equal(body.deletions, 0);
  });

  it('handles added lines', async () => {
    const { status, body } = await postFiles('line1\n', 'line1\nline2\n');
    assert.equal(status, 200);
    assert.equal(body.additions, 1);
    assert.equal(body.deletions, 0);
  });

  it('handles removed lines', async () => {
    const { status, body } = await postFiles('line1\nline2\n', 'line1\n');
    assert.equal(status, 200);
    assert.equal(body.additions, 0);
    assert.equal(body.deletions, 1);
  });

  it('includes diffLines in the response', async () => {
    const { status, body } = await postFiles('a\n', 'b\n');
    assert.equal(status, 200);
    assert.ok(Array.isArray(body.diffLines));
    assert.ok(body.diffLines.length > 0);
    assert.ok(body.diffLines.some((p) => p.removed));
    assert.ok(body.diffLines.some((p) => p.added));
  });

  it('serves the index page', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('File Comparison Tool'));
  });
});
