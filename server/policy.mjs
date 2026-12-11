import { isDeepStrictEqual as equal } from 'node:util';

const collections = [
  'pages', 'staff', 'groups', 'children', 'users', 'attendance', 'plans',
  'messages', 'news', 'events', 'announcements', 'menus', 'gallery',
  'documents', 'achievements', 'faq', 'library', 'requests', 'surveys',
  'devnotes', 'consents', 'slots', 'audit'
];
const publicCollections = ['pages', 'groups', 'staff', 'events', 'menus', 'documents', 'achievements', 'faq'];
const roles = ['admin', 'head', 'teacher'];
const list = value => Array.isArray(value) ? value : [];
const pick = (row, fields) => Object.fromEntries(fields.filter(k => Object.hasOwn(row, k)).map(k => [k, row[k]]));
const includes = (values, key) => list(values).includes(key);

function scope(db, user) {
  const family = new Set(list(user?.childIds));
  const children = list(db.children);
  const groupIds = user?.role === 'parent'
    ? children.filter(c => family.has(c.id) && !c.archived).map(c => c.groupId)
    : list(user?.groupIds);
  const groups = new Set(groupIds);
  const teacher = user?.role === 'teacher';
  const parent = user?.role === 'parent';
  const management = user?.role === 'head' || user?.role === 'admin';
  const kids = new Set(children.filter(c => teacher ? groups.has(c.groupId) && !c.archived : parent && family.has(c.id)).map(c => c.id));
  const contact = person => person.active && (
    management || (teacher && person.role === 'parent' && list(person.childIds).some(id => kids.has(id))) ||
    (parent && person.role === 'teacher' && list(person.groupIds).some(id => groups.has(id)))
  );
  function message(row) {
    if (!user) return false;
    if (row.fromId === user.id) return true;
    switch (row.toType) {
      case 'user': return row.toId === user.id;
      case 'group': return parent && groups.has(row.toId);
      case 'allparents': return parent;
      case 'admin': return management;
      case 'staff': return teacher || user.role === 'head';
      default: return false;
    }
  }
  return { groups, kids, teacher, parent, management, contact, message };
}

const accountFields = ['id','name','role','active','login','groupIds','childIds','lastLogin','mustChange','createdAt','updatedAt','demo'];
const childFields = ['id','name','groupId','birthDate','enrolled','archived','photoConsent','consentDate'];

export function projectState(db, actor) {
  const user = actor?.active && roles.includes(actor.role) ? actor : null;
  // A first-login session may reach its password form, before any private data.
  const restricted = user?.mustChange === true;
  const acl = scope(db, restricted ? null : user);
  const admin = !restricted && user?.role === 'admin';
  const { management, groups, kids, teacher, parent } = acl;
  const out = Object.fromEntries(collections.map(k => [k, []]));
  Object.assign(out, {
    version: db.version, createdAt: db.createdAt, settings: db.settings || {},
    publicStats: { children: list(db.children).filter(c => !c.archived && !c.demo).length },
    counters: {}, views: management ? db.views || {} : {}
  });
  for (const key of publicCollections) out[key] = list(db[key]);
  out.news = list(db.news).filter(r => admin || r.published === true || (teacher && groups.has(r.groupId)));
  out.gallery = list(db.gallery).map(r => admin ? r : { ...r, items: list(r.items).filter(i => i.consent === true) });
  out.announcements = list(db.announcements).filter(r => management || r.audience === 'all' || groups.has(r.audience));
  out.library = list(db.library).filter(r => admin || r.public === true || (teacher && r.authorId === user.id));
  out.slots = management ? list(db.slots) : list(db.slots).filter(r => !r.takenBy).map(r => pick(r, ['id','date','time']));
  out.surveys = management ? list(db.surveys) : list(db.surveys).filter(r => r.active === true).map(r => ({ ...pick(r, ['id','date','active','title','questions']), responses: [] }));
  if (user) {
    for (const person of list(db.users)) {
      if (!roles.includes(person.role)) continue;
      if (person.id === user.id || admin) out.users.push(pick(person, accountFields));
      else if (!restricted && acl.contact(person)) {
        const contact = pick(person, ['id','role','name','active']);
        contact.childIds = teacher ? list(person.childIds).filter(id => kids.has(id)) : management ? list(person.childIds) : [];
        contact.groupIds = parent ? list(person.groupIds).filter(id => groups.has(id)) : management ? list(person.groupIds) : [];
        out.users.push(contact);
      }
    }
  }
  out.children = management ? list(db.children) : list(db.children).filter(r => kids.has(r.id)).map(r => pick(r, childFields));
  out.attendance = list(db.attendance).filter(r => management || (kids.has(r.childId) && (parent || groups.has(r.groupId))));
  out.plans = list(db.plans).filter(r => management || (teacher && groups.has(r.groupId)));
  out.devnotes = list(db.devnotes).filter(r => management || (kids.has(r.childId) && (teacher || (parent && r.shared === true))));
  out.consents = list(db.consents).filter(r => management || (parent && r.userId === user.id && kids.has(r.childId)));
  out.requests = list(db.requests).filter(r => management || (!restricted && user && r.userId === user.id));
  out.messages = list(db.messages).filter(acl.message).map(r =>
    r.fromId === user.id ? r : { ...r, readBy: list(r.readBy).filter(id => id === user.id) }
  );
  if (management) out.audit = list(db.audit);
  return structuredClone(out);
}

function changesOnly(before, after, fields) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .every(k => fields.includes(k) || k === 'updatedAt' || equal(before[k], after[k]));
}
function maySend(db, user, row, acl) {
  if (row.fromId !== user.id || row.fromName !== user.name || !Array.isArray(row.readBy) || row.readBy.length) return false;
  switch (row.toType) {
    case 'user': return list(db.users).some(p => p.id === row.toId && acl.contact(p));
    case 'group': return list(db.groups).some(g => g.id === row.toId) && (acl.management || (acl.teacher && acl.groups.has(row.toId)));
    case 'admin': return !row.toId;
    case 'staff':
    case 'allparents': return acl.management && !row.toId;
    default: return false;
  }
}

// Called inside the write transaction, with the current authoritative rows.
// Registration, voting, password changes, stats and audit use dedicated routes.
export function authorizeMutation(db, user, op, key, before, after) {
  if (!user?.active || user.mustChange || !roles.includes(user.role)) return false;
  if (op === 'set') return key === 'settings' && user.role === 'admin';
  if (!collections.includes(key) || key === 'audit' || !['create','update','delete'].includes(op)) return false;
  if ((op !== 'create' && !before) || (op !== 'delete' && !after) || (op === 'update' && before.id !== after.id)) return false;
  const acl = scope(db, user);
  if (key === 'messages') {
    if (op === 'create') return maySend(db, user, after, acl);
    return op === 'update' && acl.message(before) && before.fromId !== user.id &&
      changesOnly(before, after, ['readBy']) && !includes(before.readBy, user.id) &&
      equal(after.readBy, [...list(before.readBy), user.id]);
  }
  if (user.role === 'admin') return true;
  if (user.role === 'head') {
    if (key === 'requests') return op === 'update' && changesOnly(before, after, ['status','history','response','readByAdmin']);
    if (key === 'slots') return op === 'create' ? !after.takenBy : op === 'delete' && !before.takenBy;
    return key === 'announcements';
  }
  if (acl.parent) {
    if (key === 'children') return op === 'update' && acl.kids.has(before.id) &&
      changesOnly(before, after, ['photoConsent','consentDate']) && typeof after.photoConsent === 'boolean';
    return key === 'consents' && op === 'create' && acl.kids.has(after.childId) &&
      after.userId === user.id && typeof after.value === 'boolean';
  }
  if (!acl.teacher) return false;
  const row = after || before;
  switch (key) {
    case 'attendance': {
      const child = list(db.children).find(c => c.id === row.childId);
      return op !== 'delete' && acl.kids.has(row.childId) && child.groupId === row.groupId &&
        row.by === user.id && ['p','a','s','v'].includes(row.status) && /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
        (op === 'create' ? !list(db.attendance).some(r => r.date === row.date && r.childId === row.childId) :
          changesOnly(before, after, ['status','by']));
    }
    case 'plans': return acl.groups.has(row.groupId) && (op === 'delete' || (op === 'create' && row.authorId === user.id));
    case 'devnotes':
      return acl.kids.has(row.childId) && (op === 'delete' || (op === 'create' ? row.authorId === user.id :
        changesOnly(before, after, ['shared']) && typeof after.shared === 'boolean'));
    case 'events': return acl.groups.has(row.groupId) && (op === 'create' || op === 'delete');
    case 'news': return op === 'create' && acl.groups.has(row.groupId) && row.authorId === user.id && row.published === false;
    case 'library': return op === 'create' && row.authorId === user.id && row.authorName === user.name && row.public === false;
    default: return false;
  }
}

// Only designated attachment fields grant file access. Free text cannot.
export function fileReferences(key, row) {
  let refs;
  switch (key) {
    case 'settings': refs = [row.logo, row.heroImage, row.perspectiveMenu, row.director?.photo]; break;
    case 'staff': refs = [row.photo]; break;
    case 'groups':
    case 'achievements': refs = [row.image]; break;
    case 'library':
    case 'plans':
    case 'documents': refs = [row.fileId]; break;
    case 'news': refs = [...list(row.images), row.video, ...list(row.docs).map(d => d.fileId)]; break;
    case 'gallery': refs = list(row.items).flatMap(i => [i.src, i.thumb]); break;
    default: refs = [];
  }
  return refs.filter(v => typeof v === 'string' && v.startsWith('f_'));
}
export function canReadFile(db, user, id) {
  if (typeof id !== 'string' || !id.startsWith('f_')) return false;
  const view = projectState(db, user);
  return fileReferences('settings', view.settings).includes(id) ||
    collections.some(key => view[key].some(row => fileReferences(key, row).includes(id)));
}
