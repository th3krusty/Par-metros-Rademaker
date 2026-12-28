-- MIGRAÇÃO: campos da Faca rotativa (Linha 2). Pode rodar mais de uma vez.
insert into machine_fields (machine_id, field_key, label, type, unit, options, description, order_index)
select v.machine_id, v.field_key, v.label, v.type, v.unit, null, null, v.order_index
from (values
  ('faca_rotativa', 'velocidade', 'Velocidade', 'number', '%', 0),
  ('faca_rotativa', 'qtd_discos', 'Quantidade de discos', 'number', 'discos', 1),
  ('faca_rotativa', 'distancia_discos', 'Distância entre os discos', 'number', 'mm', 2)
) as v(machine_id, field_key, label, type, unit, order_index)
where not exists (
  select 1 from machine_fields m where m.machine_id = v.machine_id and m.field_key = v.field_key
);
