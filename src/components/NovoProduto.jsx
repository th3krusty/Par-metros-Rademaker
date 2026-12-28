import { useState } from "react";
import { BASE_PADRAO, cadastrar } from "../lib/products";

const NOVO = "";

export default function NovoProduto({ products, variants, onCreated }) {
  const [open, setOpen] = useState(false);
  const [parentId, setParentId] = useState(NOVO);
  const [nome, setNome] = useState("");
  const [lista, setLista] = useState("");
  const [baseKey, setBaseKey] = useState(BASE_PADRAO);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  // ignora seleção de algo que acabou de ser excluído
  const pai = products.some((p) => p.id === parentId) ? parentId : NOVO;
  const base = variants.some((v) => v.productKey === baseKey) ? baseKey : BASE_PADRAO;

  async function salvar() {
    setBusy(true);
    setStatus(null);
    try {
      const { destinos, copiou } = await cadastrar({
        parentId: pai,
        nome: nome.trim(),
        variantes: [...new Set(lista.split(",").map((v) => v.trim()).filter(Boolean))],
        baseKey: base,
      });
      await onCreated(destinos[0]);
      setNome("");
      setLista("");
      setStatus(
        copiou
          ? { ok: true, msg: "Cadastrado com os parâmetros base. Já está selecionado no painel." }
          : { ok: false, msg: "Cadastrado, mas a cópia dos parâmetros falhou. Use “Copiar parâmetros entre produtos”." }
      );
    } catch (e) {
      setStatus({ ok: false, msg: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="copy-params novo-produto">
      <button type="button" className="copy-params-toggle" onClick={() => setOpen((o) => !o)}>
        {open ? "Fechar cadastro" : "Cadastrar produto ou variante"}
      </button>

      {open && (
        <div className="copy-params-body">
          <label className="copy-params-field">
            O que cadastrar
            <select value={pai} onChange={(e) => setParentId(e.target.value)}>
              <option value={NOVO}>Produto novo</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  Variante de {p.label}
                </option>
              ))}
            </select>
          </label>

          {pai === NOVO && (
            <label className="copy-params-field">
              Nome do produto
              <input value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
          )}

          <label className="copy-params-field">
            {pai === NOVO ? "Variantes (opcional, separadas por vírgula)" : "Variantes (separadas por vírgula)"}
            <input value={lista} onChange={(e) => setLista(e.target.value)} placeholder="Ex.: 50g, 75g" />
          </label>

          <label className="copy-params-field">
            Parâmetros base
            <select value={base} onChange={(e) => setBaseKey(e.target.value)}>
              {variants.map((v) => (
                <option key={v.productKey} value={v.productKey}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          {status && <p className={status.ok ? "copy-params-ok" : "copy-params-error"}>{status.msg}</p>}

          <button type="button" className="copy-params-run" onClick={salvar} disabled={busy}>
            {busy ? "Cadastrando…" : "Cadastrar"}
          </button>
        </div>
      )}
    </div>
  );
}
