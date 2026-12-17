const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

// Charge le code de production avec une DB en mémoire : aucun compte ni email réel.
function load(relative, mocks = {}) {
  const filename = path.resolve(relative);
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, { filename })(
    (name) => name in mocks ? mocks[name] : name.startsWith("@/")
      ? load(`src/${name.slice(2)}.ts`, mocks) : require(name), module, module.exports,
  );
  return module.exports;
}

function fixture() {
  const member = {
    id: "member", first_name: "Marie", last_name: "Dupont", phone: "0600000000",
    address: "1 rue Exemple", city: "Paris", postal_code: "75001", birth_date: "1990-01-01",
    terms_accepted: true, onboarding_status: "active", is_demo: false,
    created_at: "2026-10-28T10:00:00Z", sponsor_id: "parent",
  };
  const profiles = [member,
    { id: "parent", first_name: "Paul", last_name: "Martin", sponsor_id: "grandparent" },
    { id: "grandparent", first_name: "Anne", last_name: "Durand", sponsor_id: null },
  ];
  const users = Object.fromEntries(profiles.map(p => [p.id, {
    id: p.id, email: `${p.id}@example.com`, email_confirmed_at: "2026-10-28T10:01:00Z", user_metadata: {},
  }]));
  const queue = [];
  const tables = { profiles, email_queue: queue };
  const state = { tables, member, profiles, users, queue, failInsert: false, failRead: false };
  const db = {
    schema() { return this; },
    auth: { admin: { async getUserById(id) { return { data: { user: users[id] }, error: null }; } } },
    from(table) {
      const records = tables[table] ??= [];
      const filters = [];
      let insert, patch;
      let limit = Infinity;
      const builder = {
        select() { return this; },
        eq(key, value) { filters.push(row => row[key] === value); return this; },
        not(key, op, value) { assert.equal(op, "is"); filters.push(row => row[key] !== value); return this; },
        gte(key, value) { filters.push(row => row[key] >= value); return this; },
        in(key, values) { filters.push(row => values.includes(row[key])); return this; },
        like(key, value) { filters.push(row => (row[key] ?? "").includes(value.slice(1, -1))); return this; },
        order() { return this; },
        limit(value) { limit = value; return this; },
        update(value) { patch = value; return this; },
        insert(value) { insert = value; return this; },
        single() { return this.result(true); },
        maybeSingle() { return this.result(true); },
        then(resolve, reject) { return this.result(false).then(resolve, reject); },
        async result(single) {
          if (state.failRead && !insert) return { data: null, error: new Error("read failed") };
          if (insert) {
            if (state.failInsert) return { data: null, error: new Error("queue unavailable") };
            if (records.some(row => row.dedupe_key && row.dedupe_key === insert.dedupe_key)) {
              return { data: null, error: { code: "23505" } };
            }
            const row = { id: String(records.length + 1), created_at: new Date().toISOString(), ...insert };
            records.push(row);
            return { data: { id: row.id }, error: null };
          }
          const rows = records.filter(row => filters.every(f => f(row))).slice(0, limit);
          if (patch) rows.forEach(row => Object.assign(row, patch));
          return { data: single ? rows[0] ?? null : rows, error: null };
        },
      };
      return builder;
    },
  };
  state.db = db;
  state.notify = load("src/lib/notify-new-referral.ts", {
    "@/lib/supabase/admin": { supabaseAdmin: db },
  }).notifyNewReferral;
  return state;
}

test("profil déjà complet : une notification par niveau et lien Winelio", async () => {
  const s = fixture();
  assert.equal(await s.notify("member"), 2);
  assert.equal(s.queue[0].subject, "Marie Dupont a rejoint votre réseau Winelio");
  assert.match(s.queue[1].text_body, /Marie D\. vient de rejoindre/);
  assert.match(s.queue[0].html, /https:\/\/winelio.app\/network/);
  assert.equal(await s.notify("member"), 0);
  assert.equal(s.queue.length, 2);
});

test("appels concurrents : la contrainte unique empêche les doublons", async () => {
  const s = fixture();
  const results = await Promise.all([s.notify("member"), s.notify("member")]);
  assert.equal(results.reduce((a, b) => a + b), 2);
  assert.equal(s.queue.length, 2);
});

test("comptes non admissibles : aucun email", async () => {
  for (const mutate of [
    s => { s.users.member.email_confirmed_at = null; },
    s => { s.users.member.user_metadata.requires_password_setup = true; },
    s => { s.member.onboarding_status = "pending_confirmation"; },
    s => { s.member.phone = " "; },
    s => { s.member.is_demo = true; },
  ]) {
    const s = fixture(); mutate(s);
    assert.equal(await s.notify("member"), 0);
    assert.equal(s.queue.length, 0);
  }
});

test("ancien email sans clé préservé, autre membre niveau 2 non confondu", async () => {
  const s = fixture();
  s.queue.push({ id: "old", to_email: "parent@example.com", created_at: "2026-10-28T10:02:00Z",
    subject: "Marie Dupont a rejoint votre réseau Winelio", text_body: "Marie Dupont a rejoint votre réseau Winelio." });
  s.queue.push({ id: "other", to_email: "grandparent@example.com", created_at: "2026-10-28T10:02:00Z",
    subject: "Nouveau membre niveau 2 dans votre réseau Winelio", text_body: "Jean D. vient de rejoindre Winelio" });
  assert.equal(await s.notify("member"), 1);
  assert.equal(s.queue.length, 3);
});

test("panne DB remontée et reprise sans doublon", async () => {
  const s = fixture();
  s.failInsert = true;
  await assert.rejects(s.notify("member"), /queue unavailable/);
  s.failInsert = false;
  assert.equal(await s.notify("member"), 2);
  s.failRead = true;
  await assert.rejects(s.notify("member"), /read failed/);
});

test("cycle de parrainage : arrêt avant de notifier le membre lui-même", async () => {
  const s = fixture(); s.profiles[2].sponsor_id = "member";
  assert.equal(await s.notify("member"), 2);
});

test("confirmation : session vérifiée, parrain rattaché puis notification attendue", async () => {
  const calls = [];
  const user = { id: "member", user_metadata: { sponsor_code: "PARENT" } };
  const auth = {
    async signOut() {},
    async verifyOtp() { return { data: { session: {}, user }, error: null }; },
    async setSession() { return { data: { user }, error: null }; },
  };
  const route = load("src/app/api/auth/confirm-referral/route.ts", {
    "@/lib/supabase/server": { createClient: async () => ({ auth }) },
    "@/lib/notify-welcome": { sendWelcomeEmail: async id => calls.push(["welcome", id]) },
    "@/lib/notify-admin-new-signup": { notifyAdminNewSignup: async () => {} },
    "@/lib/assign-sponsor": { assignSponsorIfNeeded: async (...args) => calls.push(["assign", ...args]) },
    "@/lib/notify-new-referral": { notifyNewReferral: async id => calls.push(["notify", id]) },
  });
  const request = () => new Request("https://winelio.app/api/auth/confirm-referral", {
    method: "POST", body: JSON.stringify({ tokenHash: "fake-test-token", type: "signup" }),
  });
  assert.equal((await route.POST(request())).status, 200);
  assert.deepEqual(calls, [["assign", "member", "PARENT"], ["welcome", "member"], ["notify", "member"]]);
  calls.length = 0;
  user.user_metadata.requires_password_setup = true;
  assert.equal((await route.POST(request())).status, 200);
  assert.equal(calls.some(([kind]) => kind === "welcome"), false);
  calls.length = 0;
  auth.verifyOtp = async () => ({ data: {}, error: { message: "expired" } });
  assert.equal((await route.POST(request())).status, 400);
  assert.equal(calls.length, 0);
});

test("bienvenue et relances : uniquement après activation complète, une seule fois", async () => {
  const s = fixture();
  s.member.sponsor_code = "MEMBER";
  const { sendWelcomeEmail } = load("src/lib/notify-welcome.ts", {
    "@/lib/supabase/admin": { supabaseAdmin: s.db },
  });
  const welcome = () => sendWelcomeEmail("member");
  for (const [object, key, value] of [
    [s.member, "terms_accepted", false], [s.member, "onboarding_status", "pending_confirmation"],
    [s.users.member, "email_confirmed_at", null], [s.users.member.user_metadata, "requires_password_setup", true],
  ]) {
    const saved = object[key];
    object[key] = value;
    await welcome();
    assert.equal(s.queue.length, 0);
    object[key] = saved;
  }
  await Promise.all([welcome(), welcome()]);
  assert.deepEqual(s.queue.map(row => row.dedupe_key), ["welcome-member", "cta-invite-member", "cta-pro-member"]);
});

test("mot de passe : refus, échec partiel, reprise, doublon et changement ordinaire", async () => {
  const s = fixture();
  const user = s.users.member;
  user.user_metadata.requires_password_setup = true;
  Object.assign(s.member, { terms_accepted: false, onboarding_status: "pending_confirmation", sponsor_code: "MEMBER" });
  let fail = true;
  s.db.auth.admin.updateUserById = async (_, patch) => {
    if (patch.user_metadata && fail) return { error: new Error("metadata") };
    if (patch.user_metadata) user.user_metadata = patch.user_metadata;
    return { error: null };
  };
  let sessionUser = null;
  const route = load("src/app/api/auth/set-password/route.ts", {
    "@/lib/supabase/server": { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: sessionUser } }) } }) },
    "@/lib/supabase/admin": { supabaseAdmin: s.db },
    "@/lib/notify-new-referral": { notifyNewReferral: async () => {} },
  });
  const submit = async patch => (await route.POST({ json: async () => ({
    activation: true, activationUserId: user.id, termsAccepted: true, password: crypto.randomUUID(), ...patch,
  }) })).status;
  assert.equal(await submit(), 401);
  sessionUser = user;
  assert.equal(await submit({ activationUserId: "other" }), 409);
  assert.equal(await submit({ password: "" }), 400);
  assert.equal(await submit({ termsAccepted: false }), 400);
  assert.equal(await submit(), 500);
  assert.equal(s.queue.length, 0);
  fail = false;
  assert.equal(await submit(), 200);
  assert.equal(s.queue.length, 3);
  assert.equal(await submit(), 409);
  s.queue.length = 0;
  assert.equal(await submit({ activation: false }), 200);
  assert.equal(s.queue.length, 0);
});

function refusalFixture(path, status = "PENDING") {
  const s = fixture();
  const rec = {
    id: "rec", status, professional_id: "pro", professional: { first_name: "Alice" },
    contact: { first_name: "Alex" }, referrer: { first_name: "Marie", email: "ref@example.org" },
  };
  s.tables.recommendations = [rec];
  s.tables.recommendation_followups = [
    { id: "fu", recommendation_id: rec.id, after_step_order: 4, status: "sent" },
    { id: "next", recommendation_id: rec.id, status: "pending" },
  ];
  s.actor = "pro";
  const { POST } = load("src/app/api/recommendations/" + path + "/route.ts", {
    "@/lib/supabase/admin": { supabaseAdmin: s.db },
    "@/lib/supabase/get-user": { getUser: async () => ({ id: s.actor }) },
    "@/lib/pending-reminder": { verifyReminderToken: () => ({ ok: true, rid: rec.id }) },
    "@/lib/followup-token": { verifyFollowupToken: () => ({ ok: true, payload: { fid: "fu" } }) },
    "@/lib/notify-referrer-step": {}, "@/lib/stripe-automatic-commission": {},
  });
  const post = body => POST(new Request("https://example.org/", {
    method: "POST", body: JSON.stringify(body),
  }), { params: Promise.resolve({ id: rec.id }) });
  return { s, rec, post };
}

for (const [path, action, status] of [
  ["[id]/refuse", undefined, "PENDING"],
  ["reminder-action", "cancel", "PENDING"],
  ["followup-action", "abandon", "MEETING_SCHEDULED"],
]) {
  test(path + " : motif facultatif, HTML échappé et envoi unique au recommandeur", async () => {
    const { s, rec, post } = refusalFixture(path, status);
    const reason = "  Indisponible & absent\n<test>  ";
    assert.equal((await post({ action, reason })).status, 200);
    assert.equal(rec.status, "CANCELLED");
    assert.equal(rec.rejection_reason, reason.trim());
    assert.equal(s.tables.recommendation_followups[1].status, "cancelled");
    await post({ action, reason: "autre" });
    assert.equal(rec.rejection_reason, reason.trim());
    assert.equal(s.queue.length, 1);
    assert.equal(s.queue[0].to_email, "ref@example.org");
    assert.match(s.queue[0].html, /Motif du refus.*Indisponible &amp; absent<br>&lt;test&gt;/);
    assert.doesNotMatch(s.queue[0].html, /<test>/);
  });
  test(path + " : refus sans motif, y compris ancien client", async () => {
    const { s, rec, post } = refusalFixture(path, status);
    assert.equal((await post(action ? { action, reason: "  " } : undefined)).status, 200);
    assert.equal(rec.rejection_reason, null);
    assert.doesNotMatch(s.queue[0].html, /Motif du refus/);
  });
}

test("refus : contrôles avant écriture et concurrence", async () => {
  const { s, rec, post } = refusalFixture("[id]/refuse");
  s.actor = "autre";
  assert.equal((await post({ reason: "test" })).status, 403);
  s.actor = "pro";
  for (const reason of ["x".repeat(501), {}, 42]) assert.equal((await post({ reason })).status, 400);
  assert.equal(rec.status, "PENDING");
  assert.equal(s.queue.length, 0);
  const responses = await Promise.all([post({ reason: "x".repeat(500) }), post({ reason: "autre" })]);
  assert.equal(responses.filter(r => r.ok).length, 1);
  assert.equal(s.queue.length, 1);
});

test("une relance obsolète ne peut pas annuler un dossier terminé", async () => {
  const { s, rec, post } = refusalFixture("followup-action", "COMPLETED");
  assert.equal((await post({ action: "abandon", reason: "test" })).status, 409);
  assert.equal(rec.status, "COMPLETED");
  assert.equal(s.queue.length, 0);
});

test("fiche : après refus, seul le recommandeur retrouve le motif à chaque lecture", async () => {
  const { s, rec, post } = refusalFixture("[id]/refuse");
  rec.referrer_id = "member";
  const reason = "Hors secteur.\nMerci quand même.";
  assert.equal((await post({ reason })).status, 200);
  let actor;
  const { GET } = load("src/app/api/recommendations/[id]/route.ts", {
    "@/lib/supabase/admin": { supabaseAdmin: s.db },
    "@/lib/supabase/get-user": { getUser: async () => actor },
    "@/lib/professional-lead-access": {
      getProfessionalLeadAccessBlock: async () => null, isFutureLeadBlocked: () => false,
    },
    "@/lib/recommendation-review": { hasPaidProfessionalCommission: async () => false },
  });
  async function read(id, role) {
    actor = { id, app_metadata: { role } };
    const response = await GET(null, { params: Promise.resolve({ id: rec.id }) });
    return { status: response.status, ...await response.json() };
  }
  for (let i = 0; i < 2; i++) {
    const { recommendation } = await read("member");
    assert.equal(recommendation.rejection_reason, reason);
    assert.equal(recommendation.professional.first_name, "Professionnel Winelio");
  }
  assert.equal((await read("other")).status, 403);
  assert.equal((await read("admin", "super_admin")).recommendation.rejection_reason, null);
  assert.equal((await read("pro")).recommendation.rejection_reason, null);
  rec.rejection_reason = "  ";
  assert.equal((await read("member")).recommendation.rejection_reason, null);
  rec.rejection_reason = reason;
  rec.status = "PENDING";
  assert.equal((await read("member")).recommendation.rejection_reason, null);
});

test("fiche administration : motif du refus réservé au super_admin et aux dossiers réels annulés", async () => {
  const { renderToStaticMarkup } = require("react-dom/server");
  const { s, rec, post } = refusalFixture("[id]/refuse");
  const reason = "Secteur <hors zone>\nMerci.";
  assert.equal((await post({ reason })).status, 200);
  let user = null;
  const { default: page } = load("src/app/gestion-reseau/recommandations/[id]/page.tsx", {
    "@/lib/supabase/admin": { supabaseAdmin: s.db },
    "@/lib/supabase/server": { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user } }) },
    }) },
    "next/navigation": { notFound() { throw new Error("notFound"); } },
    "../../actions": {}, "./actions": {},
    "@/components/admin/RecoJourneyView": load("src/components/admin/RecoJourneyView.tsx"),
  });
  const render = async () => renderToStaticMarkup(await page({ params: Promise.resolve({ id: rec.id }) }));
  s.tables.recommendations_real = [{ id: rec.id }];
  await assert.rejects(render, /notFound/);
  user = { id: "member", app_metadata: {} };
  await assert.rejects(render, /notFound/);
  user = { id: "admin", app_metadata: { role: "super_admin" } };
  const html = await render();
  assert.match(html, /Motif du refus/);
  assert.match(html, /Secteur &lt;hors zone&gt;\nMerci\./);
  assert.ok(html.indexOf("Motif du refus") < html.indexOf("Modifier le devis final"));
  rec.status = "PENDING";
  assert.doesNotMatch(await render(), /Motif du refus|Secteur/);
  rec.status = "CANCELLED";
  for (const empty of [null, "", "  "]) {
    rec.rejection_reason = empty;
    assert.doesNotMatch(await render(), /Motif du refus/);
  }
  s.tables.recommendations_real = [];
  await assert.rejects(render, /notFound/);
});

test("activation : seul le compte confirmé en attente reçoit le formulaire", async () => {
  const pending = { id: "member", email: "member@example.org", email_confirmed_at: "2026-12-17", user_metadata: { requires_password_setup: true } };
  let user = pending;
  let error = null;
  const page = load("src/app/auth/create-password/page.tsx", {
    "@/lib/supabase/server": { createClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error }) } }) },
    "./activation-form": { default: () => null },
  });
  const account = async () => (await page.default()).props.account;
  assert.deepEqual(await account(), { id: pending.id, email: pending.email });
  error = new Error("offline");
  assert.equal(await account(), null);
  error = null;
  for (user of [null, { ...pending, email_confirmed_at: null }, { ...pending, user_metadata: {} }]) {
    assert.equal(await account(), null);
  }
});
