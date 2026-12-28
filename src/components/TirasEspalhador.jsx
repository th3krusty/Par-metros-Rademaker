import { useEffect, useRef, useState } from "react";
import { fetchParameters, saveParameter } from "../lib/parameters";

const ENTRADA = 54;
const SAIDA = 100;
const MACHINE = "espalhar_conveyor1";
const CAMPO = "tiras_mapa"; // salvo na tabela `parametros`: { entrada: saida }

const W = 600;
const H = 1220;
const X_IN = 90;
const X_OUT = 510;
const nums = (n) => Array.from({ length: n }, (_, i) => i + 1);
const yIn = (n) => 30 + ((n - 1) * (H - 60)) / (ENTRADA - 1);
const yOut = (n) => 30 + ((n - 1) * (H - 60)) / (SAIDA - 1);
const caminho = (e, s) =>
  `M${X_IN},${yIn(e)} C${W / 2},${yIn(e)} ${W / 2},${yOut(s)} ${X_OUT},${yOut(s)}`;

export default function TirasEspalhador({ productKey, editable = false }) {
  const [mapa, setMapa] = useState({});
  const [sel, setSel] = useState(null);
  const [status, setStatus] = useState("carregando");
  const [aviso, setAviso] = useState("");
  const fila = useRef(Promise.resolve()); // garante a ordem das gravações

  useEffect(() => {
    let ativo = true;
    setStatus("carregando");
    setMapa({});
    setSel(null);
    setAviso("");
    fetchParameters(productKey, { throwOnError: true })
      .then((v) => {
        if (!ativo) return;
        setMapa(v[`${MACHINE}.${CAMPO}`] || {});
        setStatus("ok");
      })
      .catch(() => ativo && setStatus("erro"));
    return () => {
      ativo = false;
    };
  }, [productKey]);

  function salvar(novo) {
    setMapa(novo);
    setAviso("Salvando…");
    fila.current = fila.current
      .then(() => saveParameter(productKey, MACHINE, CAMPO, novo))
      .then(() => setAviso("Salvo"))
      .catch(() => setAviso("Não foi possível salvar. Verifique a conexão e tente de novo."));
  }

  const dono = (s) => Object.keys(mapa).find((e) => mapa[e] === s);
  const livre = (s) => !dono(s);

  function clicarEntrada(e) {
    if (!editable) return;
    if (!mapa[e]) {
      // cria a tira na cavidade de saída livre mais próxima da posição proporcional
      const alvo = Math.round(1 + ((e - 1) * (SAIDA - 1)) / (ENTRADA - 1));
      const s = nums(SAIDA)
        .filter(livre)
        .sort((a, b) => Math.abs(a - alvo) - Math.abs(b - alvo))[0];
      salvar({ ...mapa, [e]: s });
    }
    setSel(e);
  }

  function clicarSaida(s) {
    const ocupada = dono(s);
    if (!editable) return;
    if (ocupada) return setSel(Number(ocupada));
    if (editable && sel && mapa[sel]) salvar({ ...mapa, [sel]: s });
  }

  function mover(passo) {
    let s = mapa[sel] + passo;
    while (s >= 1 && s <= SAIDA && !livre(s)) s += passo;
    if (s >= 1 && s <= SAIDA) salvar({ ...mapa, [sel]: s });
  }

  function remover() {
    const novo = { ...mapa };
    delete novo[sel];
    setSel(null);
    salvar(novo);
  }

  if (status === "carregando") return <p className="empty-state">Carregando tiras…</p>;
  if (status === "erro")
    return <p className="empty-state">Não foi possível carregar as tiras. Recarregue a página.</p>;

  const tiras = Object.entries(mapa)
    .map(([e, s]) => [Number(e), s])
    .sort((a, b) => (a[0] === sel) - (b[0] === sel)); // selecionada por cima

  return (
    <section className="tiras">
      <h2 className="tiras-title">Posição das tiras</h2>
      <p className="tiras-help">
        {tiras.length} tira(s) · entrada {ENTRADA} cavidades · saída {SAIDA} cavidades.{" "}
        {editable
          ? "Toque numa cavidade vazia da entrada para criar a tira, depois toque na cavidade de saída."
          : "Todas as tiras estão listadas abaixo (entrada → saída)."}
      </p>

      {!editable && (
        <ol className="tiras-lista">
          {Object.entries(mapa)
            .map(([e, s]) => [Number(e), s])
            .sort((a, b) => a[0] - b[0])
            .map(([e, s]) => (
              <li key={e}>
                {e} → <strong>{s}</strong>
              </li>
            ))}
        </ol>
      )}

      {editable && <div className="tiras-bar">
        <span>
          {sel && mapa[sel]
            ? `Entrada ${sel} → Saída ${mapa[sel]}`
            : "Nenhuma tira selecionada"}
        </span>
        {sel && mapa[sel] && (
          <>
            <button type="button" onClick={() => mover(-1)}>▲ Subir</button>
            <button type="button" onClick={() => mover(1)}>▼ Descer</button>
            <button type="button" onClick={remover}>Remover tira</button>
          </>
        )}
        <small>{aviso}</small>
      </div>}

      <svg className="tiras-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Posição das tiras">
        <text x={X_IN} y="12" className="tiras-label">ENTRADA</text>
        <text x={X_OUT} y="12" className="tiras-label">SAÍDA</text>
        <rect x={X_IN - 24} y="18" width="30" height={H - 36} rx="8" className="tiras-rolo" />
        <rect x={X_OUT - 6} y="18" width="30" height={H - 36} rx="8" className="tiras-rolo" />

        {tiras.map(([e, s]) => (
          <g key={e} onClick={editable ? () => setSel(e) : undefined} className={e === sel ? "tira sel" : "tira"}>
            <path d={caminho(e, s)} className="tira-borda" />
            <path d={caminho(e, s)} className="tira-meio" />
          </g>
        ))}

        {nums(ENTRADA).map((n) => (
          <g key={n} onClick={() => clicarEntrada(n)} className={`cav${mapa[n] ? " cheia" : ""}${sel === n ? " sel" : ""}`}>
            <rect x="30" y={yIn(n) - 10} width={X_IN - 24} height="21" fill="transparent" />
            <text x="48" y={yIn(n) + 4}>{n}</text>
            <circle cx={X_IN - 9} cy={yIn(n)} r="6" />
          </g>
        ))}

        {nums(SAIDA).map((n) => (
          <g key={n} onClick={() => clicarSaida(n)} className={`cav${dono(n) ? " cheia" : ""}${sel && mapa[sel] === n ? " sel" : ""}`}>
            <rect x={X_OUT} y={yOut(n) - 6} width="66" height="12" fill="transparent" />
            <circle cx={X_OUT + 9} cy={yOut(n)} r="4.5" />
            <text x={X_OUT + 42} y={yOut(n) + 3.5}>{n}</text>
          </g>
        ))}
      </svg>
    </section>
  );
}
