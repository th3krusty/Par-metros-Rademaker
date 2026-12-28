import { useState } from "react";
import { excluir, renomear } from "../lib/products";

// Renomeia ou exclui o que foi cadastrado pelo admin.
// Os produtos fixos do schema.js não aparecem aqui.
export default function GerenciarProdutos({ products, rows, onChanged }) {
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  const nomeCompleto = (r) => {
    const pai = products.find((p) => p.id === r.parent_id);
    return pai ? `${pai.label} ${r.label}` : r.label;
  };

  async function executar(acao) {
    setBusy(true);
    setErro("");
    try {
      await acao();
      setEditId(null);
    } catch (e) {
      setErro(e.message);
    }
    await onChanged();
    setBusy(false);
  }

  function pedirExclusao(r) {
    const extra = rows.some((x) => x.parent_id === r.id) ? " e todas as variantes dele" : "";
    if (confirm(`Excluir ${nomeCompleto(r)}${extra}?\n\nOs parâmetros salvos serão apagados e não dá para desfazer.`)) {
      executar(() => excluir(r.id));
    }
  }

  return (
    <div className="copy-params novo-produto">
      <button type="button" className="copy-params-toggle" onClick={() => setOpen((o) => !o)}>
        {open ? "Fechar gerenciamento" : "Renomear ou excluir cadastros"}
      </button>

      {open && (
        <div className="copy-params-body">
          {!rows.length && <p className="field-manager-empty">Nenhum produto ou variante cadastrado pelo admin.</p>}
          {erro && <p className="copy-params-error">{erro}</p>}
          <ul className="field-manager-list">
            {rows.map((r) => (
              <li key={r.id} className="field-manager-item">
                {editId === r.id ? (
                  <>
                    <label className="copy-params-field">
                      Novo nome
                      <input value={nome} autoFocus onChange={(e) => setNome(e.target.value)} />
                    </label>
                    <span className="produto-acoes">
                      <button type="button" disabled={busy} onClick={() => executar(() => renomear(r.id, nome.trim()))}>
                        Salvar
                      </button>
                      <button type="button" disabled={busy} onClick={() => setEditId(null)}>
                        Cancelar
                      </button>
                    </span>
                  </>
                ) : (
                  <>
                    <span>{nomeCompleto(r)}</span>
                    <span className="produto-acoes">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditId(r.id);
                          setNome(r.label);
                          setErro("");
                        }}
                      >
                        Renomear
                      </button>
                      <button type="button" disabled={busy} onClick={() => pedirExclusao(r)}>
                        Excluir
                      </button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
