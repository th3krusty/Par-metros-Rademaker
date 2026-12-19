-- MIGRAÇÃO: parâmetros específicos por produto
-- Rode este script UMA vez no SQL Editor do Supabase (projetos que já existem).
-- Projetos novos já recebem essa tabela pelo supabase-schema.sql.

-- Guarda quais campos (de cada máquina) o operador precisa ajustar em cada
-- produto/variante. Se não houver linha, o campo é considerado "fixo".
create table if not exists product_specific_fields (
  product_key text not null,
  machine_id text not null,
  field_key text not null,
  primary key (product_key, machine_id, field_key)
);

alter table product_specific_fields enable row level security;

drop policy if exists "Leitura pública de específicos" on product_specific_fields;
drop policy if exists "Inserção de específicos" on product_specific_fields;
drop policy if exists "Exclusão de específicos" on product_specific_fields;

create policy "Leitura pública de específicos" on product_specific_fields for select using (true);
create policy "Inserção de específicos" on product_specific_fields for insert with check (true);
create policy "Exclusão de específicos" on product_specific_fields for delete using (true);
