import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Apenas administradores podem gerenciar usuários.");
}

export const criarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        nome: z.string().trim().min(1).max(120),
        email: z.string().trim().email().max(255),
        senha: z.string().min(8).max(128),
        role: z.enum(["admin", "compras"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.senha,
      email_confirm: true,
      user_metadata: { nome: data.nome },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Não foi possível criar o usuário.");
    const id = created.user.id;
    const p = await supabaseAdmin.from("profiles").upsert({ id, nome: data.nome, email: data.email, ativo: true });
    if (p.error) throw new Error(p.error.message);
    const r = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: data.role });
    if (r.error) throw new Error(r.error.message);
    return { id };
  });

export const alterarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        userId: z.string().uuid(),
        ativo: z.boolean().optional(),
        role: z.enum(["admin", "compras"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("Você não pode alterar o seu próprio acesso.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.ativo !== undefined) {
      const u = await supabaseAdmin.from("profiles").update({ ativo: data.ativo }).eq("id", data.userId);
      if (u.error) throw new Error(u.error.message);
      await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: data.ativo ? "none" : "876000h" });
    }
    if (data.role) {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
      const r = await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role: data.role });
      if (r.error) throw new Error(r.error.message);
    }
    return { ok: true };
  });
