-- Execute no SQL Editor do Supabase para usar o app sem login.
-- ATENCAO: qualquer pessoa com acesso ao app pode ler, criar, alterar e excluir
-- todos os registros destas tabelas.
do $$
declare
  target_table text;
  existing_policy record;
begin
  create table if not exists public.tasks (
    id text primary key,
    title text not null,
    kind text not null default 'Tarefa' check (kind in ('Tarefa', 'Ideia')),
    due_date date not null,
    completed boolean not null default false
  );

  foreach target_table in array array['config_products', 'products', 'orders', 'cash', 'tasks']
  loop
    if to_regclass(format('public.%I', target_table)) is null then
      raise exception 'A tabela public.% não existe.', target_table;
    end if;

    execute format('alter table public.%I enable row level security', target_table);
    execute format(
      'grant select, insert, update, delete on table public.%I to anon, authenticated',
      target_table
    );

    for existing_policy in
      select policyname
      from pg_policies
      where schemaname = 'public' and tablename = target_table
    loop
      execute format('drop policy %I on public.%I', existing_policy.policyname, target_table);
    end loop;

    execute format(
      'create policy %I on public.%I for all to anon, authenticated using (true) with check (true)',
      target_table || '_public_access',
      target_table
    );
  end loop;
end
$$;
