import { useEffect, useRef, useState } from "react";
import { fetchParameters, saveParameter } from "../lib/parameters";

// Especificações do produto (tamanho e peso). Salvas na tabela `parametros`.
export const ESPEC_MACHINE = "especificacoes";
const CAMPO = "dados";
const DOC_PADRAO = "EP-0000";
const GRUPOS = [
  { id: "tamanho", titulo: "Tamanho", padrao: "Ex.: 12 cm", variacao: "Ex.: 12 a 14 cm" },
  { id: "peso", titulo: "Peso", padrao: "Ex.: 75 g", variacao: "Ex.: 71 a 79 g" },
];

const nota = (dados) => (
  <p className="espec-nota">
    Para mais informações, consultar o documento <strong>{dados.documento || DOC_PADRAO}</strong> na
    Plataforma ESA.
  </p>
);

// Somente leitura: tela do operador e folha de impressão.
export function EspecificacoesQuadro({ dados = {} }) {
  return (
    <section className="espec">
      <h2>Especificações do produto</h2>
      <div className="espec-grupos">
        {GRUPOS.map((g) => (
          <div key={g.id}>
            <h3>{g.titulo}</h3>
            <p><strong>Padrão:</strong> {dados[`${g.id}_padrao`] || "—"}</p>
            <p><strong>Variação:</strong> {dados[`${g.id}_variacao`] || "—"}</p>
          </div>
        ))}
      </div>
      {nota(dados)}
    </section>
  );
}

// Com `editable`, o admin preenche e cada campo é salvo ao sair dele.
export default function Especificacoes({ productKey, editable = false }) {
  const [dados, setDados] = useState(null);
  const [status, setStatus] = useState("");
  const salvo = useRef("{}");
  const fila = useRef(Promise.resolve()); // garante a ordem das gravações

  useEffect(() => {
    let ativo = true;
    setDados(null);
    setStatus("");
    fetchParameters(productKey, { throwOnError: true })
      .then((v) => {
        if (!ativo) return;
        const d = v[`${ESPEC_MACHINE}.${CAMPO}`] || {};
        salvo.current = JSON.stringify(d);
        setDados(d);
      })
      .catch(() => ativo && setStatus("Não foi possível carregar as especificações."));
    return () => {
      ativo = false;
    };
  }, [productKey]);

  if (!dados) return <p className="empty-state">{status || "Carregando especificações…"}</p>;
  if (!editable) return <EspecificacoesQuadro dados={dados} />;

  function salvar() {
    const texto = JSON.stringify(dados);
    if (texto === salvo.current) return;
    setStatus("Salvando…");
    fila.current = fila.current
      .then(() => saveParameter(productKey, ESPEC_MACHINE, CAMPO, dados))
      .then(() => {
        salvo.current = texto;
        setStatus("Salvo");
      })
      .catch(() => setStatus("Não foi possível salvar. Verifique a conexão e tente de novo."));
  }

  const campo = (chave, rotulo, placeholder) => (
    <label className="copy-params-field">
      {rotulo}
      <input
        value={dados[chave] ?? ""}
        placeholder={placeholder}
        onChange={(e) => setDados({ ...dados, [chave]: e.target.value })}
        onBlur={salvar}
      />
    </label>
  );

  return (
    <section className="espec">
      <h2>Especificações do produto</h2>
      <div className="espec-grupos">
        {GRUPOS.map((g) => (
          <div key={g.id}>
            <h3>{g.titulo}</h3>
            {campo(`${g.id}_padrao`, "Padrão", g.padrao)}
            {campo(`${g.id}_variacao`, "Variação", g.variacao)}
          </div>
        ))}
      </div>
      {campo("documento", "Documento na Plataforma ESA", DOC_PADRAO)}
      <small>{status}</small>
    </section>
  );
}
