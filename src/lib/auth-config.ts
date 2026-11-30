// Login ativo no sistema próprio: o banco novo não tem acesso anônimo
// (db/banco-novo/0001_seguranca_auth.sql remove as políticas tmp_anon_*).
// Só volte para true junto com políticas anônimas — nunca em produção.
export const AUTH_DISABLED = false;
