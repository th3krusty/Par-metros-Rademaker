import { useCallback, useEffect, useMemo, useState } from "react";
import { PRODUCTS, flattenProducts } from "../data/schema";
import { supabase } from "./supabaseClient";
import { copyParameters } from "./parameters";
import { fetchSpecificFields, copySpecificFields } from "./specificFields";

// Produto de onde os novos cadastros copiam os parâmetros.
export const BASE_PADRAO = "pao_frances_75g";

let cache = []; // evita a lista "piscar" ao trocar de tela

async function fetchRows() {
  const { data, error } = await supabase
    .from("produtos")
    .select("id, label, parent_id, agrupador")
    .order("created_at", { ascending: true });
  if (error) {
    console.error("Erro ao buscar produtos:", error);
    return cache; // sem a tabela ou sem conexão, ficam os produtos fixos
  }
  cache = data;
  return data;
}

// Junta os produtos fixos (schema.js) com os cadastrados no banco.
function juntar(rows) {
  const produtos = [...PRODUCTS, ...rows.filter((r) => !r.parent_id)];
  return produtos.map((p) => {
    const novas = rows.filter((r) => r.parent_id === p.id).map((r) => ({ id: r.id, label: r.label }));
    let variants = p.variants ?? [];
    // produto que já tinha parâmetros próprios continua acessível como "Padrão"
    if (!variants.length && novas.length && !p.agrupador) variants = [{ id: p.id, label: "Padrão" }];
    variants = [...variants, ...novas];
    return { id: p.id, label: p.label, variants: variants.length ? variants : null };
  });
}

export function useProducts() {
  const [rows, setRows] = useState(cache);
  const reload = useCallback(() => fetchRows().then(setRows), []);
  useEffect(() => {
    reload();
  }, [reload]);
  const products = useMemo(() => juntar(rows), [rows]);
  const variants = useMemo(() => flattenProducts(products), [products]);
  return { products, variants, rows, reload };
}

function criarId(nome, usados) {
  const base =
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "produto";
  let id = base;
  for (let i = 2; usados.has(id); i++) id = `${base}_${i}`;
  usados.add(id);
  return id;
}

const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Cadastra um produto novo (com ou sem variantes) ou variantes de um
// produto existente (`parentId`). Depois copia os parâmetros base.
export async function cadastrar({ parentId, nome, variantes, baseKey }) {
  const produtos = juntar(await fetchRows());
  const usados = new Set(produtos.flatMap((p) => [p.id, ...(p.variants ?? []).map((v) => v.id)]));
  const pai = produtos.find((p) => p.id === parentId);
  const novas = [];

  if (pai) {
    if (!variantes.length) throw new Error("Informe o nome da variante.");
    const repetida = variantes.find((v) => pai.variants?.some((x) => igual(x.label, v)));
    if (repetida) throw new Error(`A variante "${repetida}" já existe em ${pai.label}.`);
  } else {
    if (!nome) throw new Error("Informe o nome do produto.");
    if (produtos.some((p) => igual(p.label, nome))) throw new Error(`O produto "${nome}" já existe.`);
  }

  const id = pai ? pai.id : criarId(nome, usados);
  if (!pai) novas.push({ id, label: nome, parent_id: null, agrupador: variantes.length > 0 });
  for (const v of variantes) {
    novas.push({ id: criarId(`${id} ${v}`, usados), label: v, parent_id: id, agrupador: false });
  }

  const { error } = await supabase.from("produtos").insert(novas);
  if (error) {
    console.error("Erro ao cadastrar produto:", error);
    throw new Error("Não foi possível cadastrar. Confira se a migração supabase-migracao-produtos.sql foi rodada no Supabase.");
  }

  // quem recebe parâmetros: as variantes novas, ou o próprio produto sem variantes
  const destinos = novas.filter((n) => !n.agrupador).map((n) => n.id);
  try {
    for (const destino of destinos) await copyParameters(baseKey, destino);
    // só copia os específicos se a base tiver algum
    if ((await fetchSpecificFields(baseKey)).size) await copySpecificFields(baseKey, destinos);
  } catch {
    return { destinos, copiou: false };
  }
  return { destinos, copiou: true };
}

const ERRO_MIGRACAO = "Rode de novo o arquivo supabase-migracao-produtos.sql no Supabase.";

// Muda só o nome: o id continua igual, então os parâmetros são mantidos.
export async function renomear(id, nome) {
  if (!nome) throw new Error("Informe o novo nome.");
  const rows = await fetchRows();
  const item = rows.find((r) => r.id === id);
  if (!item) throw new Error("Cadastro não encontrado. Recarregue a página.");
  const produtos = juntar(rows);
  const irmaos = item.parent_id ? produtos.find((p) => p.id === item.parent_id)?.variants : produtos;
  if (irmaos?.some((x) => x.id !== id && igual(x.label, nome))) throw new Error(`Já existe "${nome}".`);

  const { data, error } = await supabase.from("produtos").update({ label: nome }).eq("id", id).select("id");
  if (error || !data.length) throw new Error(`Não foi possível renomear. ${ERRO_MIGRACAO}`);
}

// Exclui o cadastro (e as variantes dele) junto com os parâmetros.
export async function excluir(id) {
  const rows = await fetchRows();
  const ids = rows.filter((r) => r.id === id || r.parent_id === id).map((r) => r.id);
  if (!ids.length) throw new Error("Cadastro não encontrado. Recarregue a página.");
  const falha = new Error(`Não foi possível excluir. ${ERRO_MIGRACAO}`);

  for (const tabela of ["parametros", "product_specific_fields"]) {
    const { error } = await supabase.from(tabela).delete().in("product_key", ids);
    if (error) throw falha;
  }
  // sem permissão o Supabase não acusa erro, só não apaga: confere antes de seguir
  const { count, error } = await supabase
    .from("parametros")
    .select("*", { count: "exact", head: true })
    .in("product_key", ids);
  if (error || count) throw falha;

  const apagados = await supabase.from("produtos").delete().in("id", ids).select("id");
  if (apagados.error || !apagados.data.length) throw falha;
}
