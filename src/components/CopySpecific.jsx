import { useState } from "react";
import { copySpecificFields } from "../lib/specificFields";

// Replica a escolha de "parâmetros específicos" de um produto para outros,
// pra não precisar marcar tudo de novo em cada variante.
export default function CopySpecific({ products, currentProductKey, onCopied }) {
  const [open, setOpen] = useState(false);
  const [targetKeys, setTargetKeys] = useState([]);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const origem = products.find((p) => p.productKey === currentProductKey);

  function toggleTarget(key) {
    setTargetKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function handleCopy() {
    if (targetKeys.length === 0) {
      setStatus({ type: "erro", msg: "Escolha pelo menos um produto de destino." });
      return;
    }
    const nomes = targetKeys.map((k) => products.find((p) => p.productKey === k)?.label).join(", ");
    if (
      !confirm(
        `Copiar a seleção de parâmetros específicos de ${origem.label} para: ${nomes}?\n\nA seleção atual desses produtos será SUBSTITUÍDA.`
      )
    )
      return;

    setBusy(true);
    setStatus(null);
    try {
      const total = await copySpecificFields(currentProductKey, targetKeys);
      setStatus({ type: "ok", msg: `${total} parâmetro(s) específico(s) copiado(s) para ${targetKeys.length} produto(s).` });
      setTargetKeys([]);
      onCopied?.();
    } catch {
      setStatus({ type: "erro", msg: "Erro ao copiar. Tente novamente." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="copy-params">
      <button className="copy-params-toggle" onClick={() => setOpen((o) => !o)}>
        {open ? "Fechar cópia de específicos" : "Copiar seleção de específicos para outros produtos"}
      </button>

      {open && (
        <div className="copy-params-body">
          <p className="copy-params-hint">
            Copia quais parâmetros são específicos de <strong>{origem?.label}</strong> (só a seleção, não os valores).
          </p>
          <div className="copy-params-field">
            <span>Copiar PARA</span>
            <div className="copy-params-targets">
              {products
                .filter((p) => p.productKey !== currentProductKey)
                .map((p) => (
                  <label key={p.productKey} className="copy-params-check">
                    <input
                      type="checkbox"
                      checked={targetKeys.includes(p.productKey)}
                      onChange={() => toggleTarget(p.productKey)}
                    />
                    {p.label}
                  </label>
                ))}
            </div>
          </div>

          {status && <p className={status.type === "ok" ? "copy-params-ok" : "copy-params-error"}>{status.msg}</p>}

          <button className="copy-params-run" onClick={handleCopy} disabled={busy}>
            {busy ? "Copiando…" : "Copiar seleção"}
          </button>
        </div>
      )}
    </div>
  );
}
