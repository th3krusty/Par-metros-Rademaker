-- MIGRAÇÃO: cadastro de produtos e variantes pelo admin
-- Rode UMA vez no SQL Editor do Supabase.
create table if not exists produtos (
  id text primary key,            -- chave usada em parametros.product_key
  label text not null,
  parent_id text,                 -- nulo = produto; preenchido = variante
  agrupador boolean not null default false, -- produto que só agrupa variantes
  created_at timestamptz not null default now()
);

alter table produtos enable row level security;

drop policy if exists "Leitura pública de produtos" on produtos;
drop policy if exists "Inserção de produtos" on produtos;

create policy "Leitura pública de produtos" on produtos for select using (true);
create policy "Inserção de produtos" on produtos for insert with check (true);

-- Renomear e excluir cadastros
drop policy if exists "Atualização de produtos" on produtos;
drop policy if exists "Exclusão de produtos" on produtos;
drop policy if exists "Exclusão de parâmetros" on parametros;

create policy "Atualização de produtos" on produtos for update using (true);
create policy "Exclusão de produtos" on produtos for delete using (true);
create policy "Exclusão de parâmetros" on parametros for delete using (true);
