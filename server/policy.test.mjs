import test from 'node:test';
import assert from 'node:assert/strict';
import { projectState, authorizeMutation, canReadFile } from './policy.mjs';

const user = (id, role, extra = {}) => ({ id, role, name: id, active: true, pass: 'private hash', ...extra });
const parent = user('p1', 'parent', { childIds: ['c1'] });
const secondParent = user('p2', 'parent', { childIds: ['c2','c3'] });
const teacher = user('t1', 'teacher', { groupIds: ['g1'] });
const otherTeacher = user('t2', 'teacher', { groupIds: ['g2'] });
const head = user('h1', 'head');
const admin = user('a1', 'admin');
const db = {
  settings: { logo: 'f_logo' },
  groups: [{ id: 'g1' }, { id: 'g2' }],
  users: [parent, secondParent, teacher, otherTeacher, head, admin],
  children: [
    { id: 'c1', groupId: 'g1', name: 'First', medical: 'private', notes: 'restricted' },
    { id: 'c2', groupId: 'g1', name: 'Second' }, { id: 'c3', groupId: 'g2', name: 'Third' }
  ],
  attendance: [{ id: 'at', groupId: 'g1', childId: 'c1', by: 't1', date: '2026-12-11', status: 'p' }],
  requests: [{ id: 'r', userId: 'p2' }, { id: 'r1', userId: 'p1' }],
  messages: [
    { id: 'm', toType: 'group', toId: 'g1', fromId: 't1', readBy: ['p2'] },
    { id: 'm2', toType: 'user', toId: 'p2', fromId: 't2' }
  ],
  news: [{ id: 'draft', groupId: 'g1', images: ['f_draft'], published: false }],
  gallery: [{ items: [{ src: 'f_ok', consent: true }, { src: 'f_no', consent: false }] }],
  slots: [{ id: 's', takenBy: 'r' }, { id: 's2', date: '2026-12-12', time: '09:00' }],
  surveys: [{ id: 'v', active: true, questions: [], responses: [{ answers: { q1: 'test' } }] }],
  library: [{ id: 'l', public: true, desc: 'f_secret' }],
  devnotes: [{ id: 'n', childId: 'c1', shared: true }, { id: 'draft', childId: 'c1', shared: false }]
};
const ids = rows => rows.map(r => r.id);

test('public counters do not expose child, account, appointment, response or draft records', () => {
  for (const guest of [null, { ...admin, active: false }]) {
    const view = projectState(db, guest);
    assert.equal(view.publicStats.children, 3);
    for (const k of ['children','users','requests','messages','devnotes','attendance','news']) assert.deepEqual(view[k], []);
    assert.deepEqual(ids(view.slots), ['s2']);
    assert.deepEqual(view.surveys[0].responses, []);
  }
});
test('retired parent accounts receive only public data', () => {
  assert.deepEqual(projectState(db, parent), projectState(db, null));
});
test('teacher roster projects only relevant children, parent associations, and educational data', () => {
  const view = projectState(db, teacher);
  assert.deepEqual(ids(view.children), ['c1','c2']);
  assert.ok(view.users.every(u => u.role !== 'parent'));
  assert.equal(view.children[0].medical, undefined);
  assert.equal(view.children[0].notes, undefined);
  assert.deepEqual(ids(view.devnotes), ['n','draft']);
});
test('first-login and management projections retain no password material', () => {
  assert.deepEqual(projectState(db, { ...admin, mustChange: true }).children, []);
  assert.equal(projectState(db, head).children[0].medical, 'private');
  assert.ok(projectState(db, admin).users.every(u => !Object.hasOwn(u, 'pass')));
});
test('file visibility follows publication, consent and file-bearing fields', () => {
  assert.ok(canReadFile(db, null, 'f_ok'));
  assert.ok(canReadFile(db, null, 'f_logo'));
  assert.ok(!canReadFile(db, null, 'f_no'));
  assert.ok(!canReadFile(db, null, 'f_secret'));
  assert.ok(!canReadFile(db, otherTeacher, 'f_draft'));
  assert.ok(canReadFile(db, teacher, 'f_draft'));
});
test('attendance checks both assigned group and actual child, and protects existing record identity', () => {
  const old = db.attendance[0];
  const mark = { ...old, status: 's' };
  assert.ok(authorizeMutation(db, teacher, 'update', 'attendance', old, mark));
  assert.ok(!authorizeMutation(db, otherTeacher, 'update', 'attendance', old, mark));
  assert.ok(!authorizeMutation(db, teacher, 'create', 'attendance', null, { ...mark, childId: 'c3' }));
  assert.ok(!authorizeMutation(db, teacher, 'create', 'attendance', null, mark));
  assert.ok(!authorizeMutation(db, teacher, 'update', 'attendance', old, { ...mark, childId: 'c2' }));
});
test('parent consent edits reject changes to protected fields and other children', () => {
  const update = c => authorizeMutation(db, parent, 'update', 'children', c, { ...c, photoConsent: true });
  assert.ok(!update(db.children[0]));
  assert.ok(!update(db.children[1]));
  assert.ok(!authorizeMutation(db, parent, 'update', 'children', db.children[0], { ...db.children[0], medical: '' }));
});
test('receipts require an authentic recipient and preserve other recipients; authored messages require an allowed audience', () => {
  const msg = db.messages[0];
  assert.ok(!authorizeMutation(db, parent, 'update', 'messages', msg, { ...msg, readBy: ['p2','p1'] }));
  assert.ok(!authorizeMutation(db, parent, 'update', 'messages', msg, { ...msg, readBy: ['p1'] }));
  assert.ok(!authorizeMutation(db, otherTeacher, 'update', 'messages', msg, { ...msg, readBy: ['p2','t2'] }));
  const fresh = { fromId: 'p1', fromName: 'p1', toType: 'user', toId: 't1', readBy: [] };
  assert.ok(!authorizeMutation(db, parent, 'create', 'messages', null, fresh));
  assert.ok(!authorizeMutation(db, parent, 'create', 'messages', null, { ...fresh, toId: 't2' }));
});
test('role changes, closure of applications and site settings obey management permissions', () => {
  const req = db.requests[0];
  assert.ok(authorizeMutation(db, head, 'update', 'requests', req, { ...req, status: 'closed' }));
  assert.ok(!authorizeMutation(db, head, 'update', 'requests', req, { ...req, userId: 'p1' }));
  assert.ok(!authorizeMutation(db, head, 'update', 'users', admin, { ...admin, active: false }));
  assert.ok(!authorizeMutation(db, parent, 'set', 'settings', {}, {}));
  assert.ok(authorizeMutation(db, admin, 'set', 'settings', {}, {}));
});
