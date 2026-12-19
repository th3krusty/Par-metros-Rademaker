import { supabase } from "./supabaseClient";

// Quais campos são "específicos" de um produto/variante (os que o operador
// precisa ajustar na troca de produto). Retorna um Set de "machineId.fieldKey".
// Se a tabela ainda não existe (migração não rodada), devolve vazio.
export async function fetchSpecificFields(productKey) {
  const { data, error } = await supabase
    .from("product_specific_fields")
    .select("machine_id, field_key")
    .eq("product_key", productKey);

  if (error) {
    console.error("Erro ao buscar parâmetros específicos:", error);
    return new Set();
  }
  return new Set(data.map((r) => `${r.machine_id}.${r.field_key}`));
}

// Marca ou desmarca um campo como específico daquele produto.
export async function setFieldSpecific(productKey, machineId, fieldKey, isSpecific) {
  const query = supabase.from("product_specific_fields");
  const { error } = isSpecific
    ? await query.upsert(
        { product_key: productKey, machine_id: machineId, field_key: fieldKey },
        { onConflict: "product_key,machine_id,field_key" }
      )
    : await query
        .delete()
        .eq("product_key", productKey)
        .eq("machine_id", machineId)
        .eq("field_key", fieldKey);

  if (error) {
    console.error("Erro ao salvar parâmetro específico:", error);
    throw error;
  }
}

// Marca/desmarca vários campos de uma máquina de uma vez.
export async function setMachineFieldsSpecific(productKey, machineId, fieldKeys, isSpecific) {
  if (!fieldKeys.length) return;
  const query = supabase.from("product_specific_fields");
  const { error } = isSpecific
    ? await query.upsert(
        fieldKeys.map((field_key) => ({ product_key: productKey, machine_id: machineId, field_key })),
        { onConflict: "product_key,machine_id,field_key" }
      )
    : await query
        .delete()
        .eq("product_key", productKey)
        .eq("machine_id", machineId)
        .in("field_key", fieldKeys);

  if (error) {
    console.error("Erro ao salvar parâmetros específicos:", error);
    throw error;
  }
}

// Copia a seleção de específicos de um produto para outros (útil quando
// vários produtos usam os mesmos campos). Substitui a seleção do destino.
export async function copySpecificFields(fromProductKey, toProductKeys) {
  const origem = await fetchSpecificFields(fromProductKey);
  const rows = [...origem].map((k) => {
    const [machine_id, ...rest] = k.split(".");
    return { machine_id, field_key: rest.join(".") };
  });

  for (const destino of toProductKeys) {
    const { error: delError } = await supabase
      .from("product_specific_fields")
      .delete()
      .eq("product_key", destino);
    if (delError) throw delError;

    if (rows.length) {
      const { error } = await supabase
        .from("product_specific_fields")
        .insert(rows.map((r) => ({ ...r, product_key: destino })));
      if (error) throw error;
    }
  }
  return rows.length;
}

// Modo de exibição vindo da URL (?modo=especificos). Qualquer outra coisa = todos.
export function parseModo(searchParams) {
  return searchParams.get("modo") === "especificos" ? "especificos" : "todos";
}
