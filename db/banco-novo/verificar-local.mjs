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

// ---- 0003_compras.sql, aplicado depois do arquivo único (como no banco novo) ----
const comprasSql = readFileSync(join(raiz, "db/banco-novo/0003_compras.sql"), "utf8");
let erroCompras = null;
try {
  await db2.exec(comprasSql);
} catch (e) {
  erroCompras = String(e.message);
}
ok(erroCompras === null, "0003_compras aplica depois do arquivo único" + (erroCompras ? ": " + erroCompras : ""));
let erroCompras2 = null;
try {
  await db2.exec(comprasSql);
} catch (e) {
  erroCompras2 = String(e.message);
  await db2.exec("rollback");
}
ok(/já foi aplicado/.test(erroCompras2 ?? ""), "0003_compras recusa segunda aplicação");

const como2 = async (papel, sub, fn) => {
  await db2.query(`select set_config('request.jwt.claims', $1, false)`, [sub ? JSON.stringify({ sub, role: papel }) : ""]);
  await db2.exec(`set role ${papel}`);
  try {
    return await fn();
  } catch (e) {
    return { erro: String(e.message) };
  } finally {
    await db2.exec(`reset role`);
  }
};
const usuario2 = async (email, papel, ativo = true) => {
  const id = (await db2.query(`insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id`, [email])).rows[0].id;
  await db2.query(
    `insert into public.profiles (id, nome, email, ativo) values ($1, 'T', $2, $3) on conflict (id) do update set ativo = excluded.ativo`,
    [id, email, ativo],
  );
  if (papel) await db2.query(`insert into public.user_roles (user_id, role) values ($1, $2)`, [id, papel]);
  return id;
};
const cAtivo = await usuario2("compras@exemplo.com", "compras");
const cInativo = await usuario2("inativo@exemplo.com", "compras", false);
const cSemPapel = await usuario2("intruso@exemplo.com", null);
const obra2 = (await db2.query(`insert into public.obras (nome) values ('Obra compras') returning id`)).rows[0].id;

const criou = await como2("authenticated", cAtivo, async () => {
  const f = (await db2.query(`insert into public.fornecedores (nome) values ('Fornecedor A') returning id`)).rows[0].id;
  const c = (
    await db2.query(
      `insert into public.compras (obra_id, fornecedor_id, setor, categoria, descricao) values ($1, $2, 'estrutura', 'materiais', 'Aço') returning id, codigo, created_by`,
      [obra2, f],
    )
  ).rows[0];
  await db2.query(`insert into public.compra_itens (compra_id, descricao, quantidade, preco_unitario) values ($1, 'Aço CA-50', 10, 52.5)`, [c.id]);
  const n = (
    await db2.query(
      `insert into public.notas_fiscais (compra_id, obra_id, fornecedor_id, setor, categoria, numero, valor) values ($1, $2, $3, 'estrutura', 'materiais', 'NF 1', 525) returning id`,
      [c.id, obra2, f],
    )
  ).rows[0].id;
  await db2.query(`insert into public.compra_documentos (compra_id, nota_id, tipo, nome, arquivo_path) values ($1, $2, 'Nota fiscal', 'nf.pdf', 'x/nf.pdf')`, [c.id, n]);
  await db2.query(`insert into public.compra_historico (compra_id, descricao) values ($1, 'cadastrou a compra.')`, [c.id]);
  await db2.query(`insert into storage.objects (bucket_id, name) values ('compras-docs', 'x/nf.pdf')`);
  return c;
});
ok(!criou.erro && criou.codigo === "CMP-00001", "perfil Compras cadastra fornecedor, compra (código CMP-00001), item, nota, documento e histórico" + (criou.erro ? ": " + criou.erro : ""));
ok(criou.created_by === cAtivo, "compra registra quem cadastrou (auth.uid())");
const leInativo = await como2("authenticated", cInativo, () => db2.query(`select count(*)::int n from public.compras`));
ok(leInativo.rows?.[0].n === 0, "usuário desativado não vê compras");
const escreveSemPapel = await como2("authenticated", cSemPapel, () => db2.query(`insert into public.fornecedores (nome) values ('X')`));
ok(/row-level security/.test(escreveSemPapel.erro ?? ""), "usuário sem papel não cadastra fornecedor");
const docSemPapel = await como2("authenticated", cSemPapel, () => db2.query(`select count(*)::int n from storage.objects where bucket_id = 'compras-docs'`));
ok(docSemPapel.rows?.[0].n === 0, "usuário sem papel não vê documentos de compras");
const anonCompras = await como2("anon", null, () => db2.query(`select count(*) from public.compras`));
ok(/permission denied/.test(anonCompras.erro ?? ""), "anon não acessa compras");
const truncate = await como2("authenticated", cAtivo, () => db2.query(`truncate public.compras cascade`));
ok(/permission denied/.test(truncate.erro ?? ""), "authenticated não faz TRUNCATE em compras");
const apagaObra = await erroDb2(`delete from public.obras where id = $1`, [obra2]);
ok(/foreign key|violates/.test(apagaObra ?? ""), "obra com compras não pode ser apagada (arquivo financeiro preservado)");
const b2 = await db2.query(`select public from storage.buckets where id = 'compras-docs'`);
ok(b2.rows[0]?.public === false, "bucket compras-docs existe e é privado");

// ---- 0004_levantamento_manual.sql ----
const levSql = readFileSync(join(raiz, "db/banco-novo/0004_levantamento_manual.sql"), "utf8");
let erroLev = null;
try {
  await db2.exec(levSql);
} catch (e) {
  erroLev = String(e.message);
}
ok(erroLev === null, "0004_levantamento_manual aplica" + (erroLev ? ": " + erroLev : ""));
let erroLev2 = null;
try {
  await db2.exec(levSql);
} catch (e) {
  erroLev2 = String(e.message);
  await db2.exec("rollback");
}
ok(/já foi aplicado/.test(erroLev2 ?? ""), "0004_levantamento_manual recusa segunda aplicação");
const admin2 = await usuario2("admin2@exemplo.com", "admin");
const etapa2 = (await db2.query(`insert into public.etapas (obra_id, nome) values ($1, 'Fundação') returning id`, [obra2])).rows[0].id;
const servico2 = (await db2.query(`insert into public.servicos (etapa_id, nome) values ($1, 'Sapatas') returning id`, [etapa2])).rows[0].id;
const manual = await como2("authenticated", admin2, () =>
  db2.query(
    `insert into public.obra_materiais_previstos (obra_id, etapa_id, servico_id, etapa, material, unidade, quantidade, memoria_calculo, perda, editado_manual)
     values ($1, $2, $3, 'Fundação', 'Concreto', 'm³', 12.6, '12 × 1', 5, true) returning id`,
    [obra2, etapa2, servico2],
  ),
);
ok(!manual.erro && manual.rows?.length === 1, "admin registra material no levantamento manual (serviço, fórmula, perda)" + (manual.erro ? ": " + manual.erro : ""));
const levCompras = await como2("authenticated", cAtivo, () =>
  db2.query(`insert into public.obra_materiais_previstos (obra_id, material, quantidade) values ($1, 'Areia', 1)`, [obra2]),
);
ok(/row-level security/.test(levCompras.erro ?? ""), "perfil Compras não altera o levantamento (só admin)");
const levNeg = await erroDb2(`insert into public.obra_materiais_previstos (obra_id, material, quantidade) values ($1, 'X', -1)`, [obra2]);
ok(/check constraint/.test(levNeg ?? ""), "quantidade negativa é recusada");
const levAnon = await como2("anon", null, () => db2.query(`select count(*) from public.obra_materiais_previstos`));
ok(/permission denied/.test(levAnon.erro ?? ""), "anon não acessa o levantamento");

// ---- 0005_consumo_servico.sql ----
const consSql = readFileSync(join(raiz, "db/banco-novo/0005_consumo_servico.sql"), "utf8");
let erroCons = null;
try {
  await db2.exec(consSql);
} catch (e) {
  erroCons = String(e.message);
}
ok(erroCons === null, "0005_consumo_servico aplica" + (erroCons ? ": " + erroCons : ""));
let erroCons2 = null;
try {
  await db2.exec(consSql);
} catch (e) {
  erroCons2 = String(e.message);
  await db2.exec("rollback");
}
ok(/já foi aplicado/.test(erroCons2 ?? ""), "0005_consumo_servico recusa segunda aplicação");
const uso = await como2("authenticated", admin2, () =>
  db2.query(
    `insert into public.estoque_movimentos (obra_id, servico_id, material, unidade, tipo, quantidade) values ($1, $2, 'Concreto', 'm³', 'saida', 10), ($1, $2, 'Concreto', 'm³', 'descarte', 0.5) returning id`,
    [obra2, servico2],
  ),
);
ok(!uso.erro && uso.rows?.length === 2, "registra uso e descarte de material no serviço" + (uso.erro ? ": " + uso.erro : ""));
const tipoRuim = await erroDb2(`insert into public.estoque_movimentos (obra_id, material, tipo, quantidade) values ($1, 'X', 'sumiu', 1)`, [obra2]);
ok(/check constraint/.test(tipoRuim ?? ""), "tipo de movimento desconhecido é recusado");
const consAnon = await como2("anon", null, () => db2.query(`select count(*) from public.estoque_movimentos`));
ok(/permission denied/.test(consAnon.erro ?? ""), "anon não acessa movimentos de estoque");
await db2.close();

async function erroDb2(sql, params) {
  try {
    await db2.query(sql, params);
    return null;
  } catch (e) {
    return String(e.message);
  }
}

console.log(falhas ? `\n${falhas} verificação(ões) FALHARAM` : "\nTodas as verificações passaram");
process.exit(falhas ? 1 : 0);
