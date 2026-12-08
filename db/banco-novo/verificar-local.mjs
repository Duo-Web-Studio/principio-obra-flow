// Verificação LOCAL da migração de segurança — não conecta a nenhum banco.
// Aplica supabase/migrations + drizzle/migrations + db/banco-novo/0001_seguranca_auth.sql num Postgres
// em memória (PGlite) com stubs mínimos do Supabase (papéis anon/authenticated/service_role, auth.users,
// auth.uid(), storage) e confere o comportamento de anon, usuário sem papel, admin e usuário desativado.
// Uso: bun run test:banco-novo
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ARQUIVO_UNICO, montar } from "./montar-arquivo-unico.mjs";

const raiz = process.argv[2] ?? process.cwd();
const db = new PGlite();
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "PASSOU" : "FALHOU"}  ${msg}`);
  if (!cond) falhas++;
};
async function erro(sql, params) {
  try {
    await db.query(sql, params);
    return null;
  } catch (e) {
    return String(e.message);
  }
}
async function comoPapel(papel, sub, fn) {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [
    sub ? JSON.stringify({ sub, role: papel }) : "",
  ]);
  await db.exec(`set role ${papel}`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
  }
}

// ---- Stubs mínimos do que o Supabase já traz ----
const STUBS = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  -- padrão do Supabase: tudo que for criado no public fica concedido aos três papéis
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub', '')::uuid $$;

  create schema storage; grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (id text primary key, name text not null, public boolean default false);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects, storage.buckets to anon, authenticated, service_role;

  create publication supabase_realtime;
`;
await db.exec(STUBS);

// ---- Migrações existentes, na ordem ----
const sup = readdirSync(join(raiz, "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => join(raiz, "supabase/migrations", f));
const dri = readdirSync(join(raiz, "drizzle/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => join(raiz, "drizzle/migrations", f));
for (const f of [...sup, ...dri]) await db.exec(readFileSync(f, "utf8"));
ok(true, `aplicadas ${sup.length} migrações supabase + ${dri.length} drizzle`);

await db.exec(`insert into public.obras (nome) values ('Obra teste')`);
const antes = await comoPapel("anon", null, () =>
  db.query(`select count(*)::int n from public.obras`),
);
ok(
  antes.rows[0].n === 1,
  "ANTES da migração de segurança, anon lê obras (confirma o buraco que o teste mede)",
);

// ---- Migração de segurança (duas vezes: deve ser idempotente) ----
const seguranca = readFileSync(join(raiz, "db/banco-novo/0001_seguranca_auth.sql"), "utf8");
await db.exec(seguranca);
ok(true, "migração de segurança aplicada (autoverificação interna passou)");
let reaplica = null;
try {
  await db.exec(seguranca);
} catch (e) {
  reaplica = String(e.message);
}
ok(
  reaplica === null,
  "migração de segurança pode ser reaplicada sem erro" + (reaplica ? ": " + reaplica : ""),
);

const tmp = await db.query(
  `select count(*)::int n from pg_policies where policyname like 'tmp\\_anon\\_%'`,
);
ok(tmp.rows[0].n === 0, "nenhuma política tmp_anon_* restante");

// ---- anon ----
ok(
  /permission denied/.test(
    (await comoPapel("anon", null, () => erro(`select * from public.obras`))) ?? "",
  ),
  "anon não lê obras",
);
ok(
  /permission denied/.test(
    (await comoPapel("anon", null, () => erro(`insert into public.obras (nome) values ('x')`))) ??
      "",
  ),
  "anon não cria obras",
);
ok(
  /permission denied/.test(
    (await comoPapel("anon", null, () => erro(`select * from public.analises`))) ?? "",
  ),
  "anon não lê analises",
);
ok(
  /permission denied/.test(
    (await comoPapel("anon", null, () => erro(`select public.admin_exists()`))) ?? "",
  ),
  "anon não executa admin_exists()",
);
const anonArq = await comoPapel("anon", null, () =>
  erro(`insert into storage.objects (bucket_id, name) values ('projetos', 'a.pdf')`),
);
ok(/row-level security/.test(anonArq ?? ""), "anon não envia arquivo ao bucket projetos");
await db.exec(
  `insert into storage.objects (bucket_id, name) values ('projetos', 'existente.pdf'), ('obras-capas', 'c.jpg')`,
);
const anonLe = await comoPapel("anon", null, () =>
  db.query(`select count(*)::int n from storage.objects`),
);
ok(anonLe.rows[0].n === 0, "anon não vê arquivos existentes");

// ---- usuários ----
const novoUsuario = async (email, confirmado = true) =>
  (
    await db.query(
      `insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, $2, '{"nome":"Teste"}') returning id`,
      [email, confirmado ? new Date() : null],
    )
  ).rows[0].id;
const semPapel = await novoUsuario("intruso@exemplo.com");
const admin = await novoUsuario("admin@exemplo.com");
const naoConfirmado = await novoUsuario("pendente@exemplo.com", false);
void naoConfirmado;

ok(
  (await erro(`select public.claim_first_admin()`)) !== null,
  "claim_first_admin() não existe mais",
);
const viaApp = await comoPapel("authenticated", semPapel, () =>
  erro(`select public.definir_admin_inicial('intruso@exemplo.com')`),
);
ok(
  /permission denied/.test(viaApp ?? ""),
  "usuário logado não consegue se promover via definir_admin_inicial",
);
const roles0 = await db.query(`select count(*)::int n from public.user_roles`);
ok(roles0.rows[0].n === 0, "nenhum admin criado por cadastro comum");

const vistoSemPapel = await comoPapel("authenticated", semPapel, () =>
  db.query(`select count(*)::int n from public.obras`),
);
ok(vistoSemPapel.rows[0].n === 0, "usuário logado sem papel não vê obras");
ok(
  /row-level security/.test(
    (await comoPapel("authenticated", semPapel, () =>
      erro(`insert into public.obras (nome) values ('x')`),
    )) ?? "",
  ),
  "usuário sem papel não cria obras",
);
ok(
  /permission denied|row-level/.test(
    (await comoPapel("authenticated", semPapel, () =>
      erro(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [semPapel]),
    )) ?? "",
  ),
  "usuário não se atribui papel admin",
);

// ---- admin inicial (operador do banco) ----
ok(
  /não foi confirmado/.test(
    (await erro(`select public.definir_admin_inicial('pendente@exemplo.com')`)) ?? "",
  ),
  "definir_admin_inicial recusa e-mail não confirmado",
);
ok(
  /não encontrado/.test(
    (await erro(`select public.definir_admin_inicial('nao-existe@exemplo.com')`)) ?? "",
  ),
  "definir_admin_inicial recusa usuário inexistente",
);
const def = await db.query(`select public.definir_admin_inicial(' Admin@Exemplo.com ') as id`);
ok(def.rows[0].id === admin, "operador define o admin inicial (e-mail sem diferenciar maiúsculas)");
ok(
  /Já existe um administrador/.test(
    (await erro(`select public.definir_admin_inicial('intruso@exemplo.com')`)) ?? "",
  ),
  "segunda chamada é recusada (já há admin)",
);

const vistoAdmin = await comoPapel("authenticated", admin, () =>
  db.query(`select count(*)::int n from public.obras`),
);
ok(vistoAdmin.rows[0].n === 1, "admin vê obras");
ok(
  (await comoPapel("authenticated", admin, () =>
    erro(`insert into public.obras (nome) values ('Nova')`),
  )) === null,
  "admin cria obras",
);
ok(
  (await comoPapel("authenticated", admin, () =>
    erro(`update public.profiles set nome = 'Novo nome' where id = $1`, [admin]),
  )) === null,
  "usuário altera o próprio nome",
);
ok(
  /permission denied/.test(
    (await comoPapel("authenticated", admin, () =>
      erro(`update public.profiles set ativo = false where id = $1`, [admin]),
    )) ?? "",
  ),
  "usuário não altera 'ativo' pelo navegador",
);
const arqAdmin = await comoPapel("authenticated", admin, () =>
  db.query(`select count(*)::int n from storage.objects`),
);
ok(arqAdmin.rows[0].n === 2, "admin vê arquivos dos buckets");

// ---- usuário desativado tentando se reativar ----
const compras = await novoUsuario("compras@exemplo.com");
await db.query(
  `insert into public.profiles (id, nome, email, ativo) values ($1, 'C', 'compras@exemplo.com', false)`,
  [compras],
);
await db.query(`insert into public.user_roles (user_id, role) values ($1, 'compras')`, [compras]);
ok(
  /permission denied/.test(
    (await comoPapel("authenticated", compras, () =>
      erro(`update public.profiles set ativo = true where id = $1`, [compras]),
    )) ?? "",
  ),
  "usuário desativado não se reativa",
);
const vistoDesativado = await comoPapel("authenticated", compras, () =>
  db.query(`select count(*)::int n from public.obras`),
);
ok(vistoDesativado.rows[0].n === 0, "usuário desativado não vê obras");

const buckets = await db.query(`select id, public from storage.buckets order by id`);
ok(
  buckets.rows.length === 2 && buckets.rows.every((b) => b.public === false),
  "buckets obras-capas e projetos existem e são privados",
);

// ---- Arquivo único (o que vai para o banco novo) ----
// Precisa estar atualizado e produzir exatamente o mesmo catálogo que os arquivos aplicados um a um.
const unico = readFileSync(join(raiz, ARQUIVO_UNICO), "utf8");
ok(unico === montar(raiz), `${ARQUIVO_UNICO} está atualizado (senão: bun run banco-novo:montar)`);
const CATALOGO = `
  select string_agg(x, E'\n' order by x) as f from (
    select 'col ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '')
      from information_schema.columns where table_schema = 'public'
    union all select 'pol ' || schemaname || '.' || tablename || '.' || policyname || ' ' || array_to_string(roles, ',') || ' ' || cmd || ' ' || coalesce(qual, '') || ' ' || coalesce(with_check, '')
      from pg_policies where schemaname in ('public', 'storage')
    union all select 'rel ' || c.relname || ' ' || c.relkind::text || ' rls=' || c.relrowsecurity || ' ' || coalesce(c.relacl::text, '')
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'
    union all select 'colacl ' || c.relname || '.' || a.attname || ' ' || a.attacl::text
      from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and a.attacl is not null
    union all select 'fn ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') secdef=' || p.prosecdef || ' ' || coalesce(p.proacl::text, '')
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    union all select 'bucket ' || id || ' public=' || public from storage.buckets
    union all select 'pub ' || pubname || ' ' || tablename from pg_publication_tables
    union all select 'defacl ' || defaclobjtype::text || ' ' || coalesce(defaclnamespace::regnamespace::text, '-') || ' ' || defaclacl::text from pg_default_acl
  ) t(x)`;
const db2 = new PGlite();
await db2.exec(STUBS);
let erroUnico = null;
try {
  await db2.exec(unico);
} catch (e) {
  erroUnico = String(e.message);
}
ok(
  erroUnico === null,
  "arquivo único aplica num banco vazio" + (erroUnico ? ": " + erroUnico : ""),
);
const [f1, f2] = [(await db.query(CATALOGO)).rows[0].f, (await db2.query(CATALOGO)).rows[0].f];
ok(f1 === f2, "arquivo único gera o mesmo catálogo (tabelas, políticas, grants, funções, buckets)");
if (f1 !== f2) {
  const [a, b] = [new Set(f1.split("\n")), new Set(f2.split("\n"))];
  for (const l of a) if (!b.has(l)) console.log("  só arquivos separados: " + l);
  for (const l of b) if (!a.has(l)) console.log("  só arquivo único:      " + l);
}
let erroRepetido = null;
try {
  await db2.exec(unico);
} catch (e) {
  erroRepetido = String(e.message);
  await db2.exec("rollback"); // a transação do arquivo fica abortada; o COMMIT final nunca rodou
}
ok(
  /não está vazio/.test(erroRepetido ?? ""),
  "arquivo único recusa banco que já tem tabelas (ex.: Lovable)",
);
ok((await db2.query(CATALOGO)).rows[0].f === f2, "recusa não altera nada (transação desfeita)");
await db2.close();

console.log(falhas ? `\n${falhas} verificação(ões) FALHARAM` : "\nTodas as verificações passaram");
process.exit(falhas ? 1 : 0);
