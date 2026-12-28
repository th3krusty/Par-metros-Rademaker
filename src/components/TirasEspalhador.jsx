import { useEffect, useRef, useState } from "react";
import { fetchParameters, saveParameter } from "../lib/parameters";

const ENTRADA = 54;
const SAIDA = 100;
const MACHINE = "espalhar_conveyor1";
const CAMPO = "tiras_mapa"; // salvo na tabela `parametros`: { entrada: saida }

const W = 1200;
const H = 430;
const Y_IN = 70;
const Y_OUT = 360;
const nums = (n) => Array.from({ length: n }, (_, i) => i + 1);
// cavidade 1 à direita, contando para a esquerda
const xIn = (n) => W - 24 - ((n - 1) * (W - 48)) / (ENTRADA - 1);
const xOut = (n) => W - 24 - ((n - 1) * (W - 48)) / (SAIDA - 1);
const caminho = (e, s) =>
  `M${xIn(e)},${Y_IN} C${xIn(e)},${H / 2} ${xOut(s)},${H / 2} ${xOut(s)},${Y_OUT}`;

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
          : "Todas as tiras estão listadas abaixo do desenho (entrada → saída)."}
      </p>

      {editable && <div className="tiras-bar">
        <span>
          {sel && mapa[sel]
            ? `Entrada ${sel} → Saída ${mapa[sel]}`
            : "Nenhuma tira selecionada"}
        </span>
        {sel && mapa[sel] && (
          <>
            <button type="button" onClick={() => mover(1)}>◀ Esquerda</button>
            <button type="button" onClick={() => mover(-1)}>Direita ▶</button>
            <button type="button" onClick={remover}>Remover tira</button>
          </>
        )}
        <small>{aviso}</small>
      </div>}

      <svg className="tiras-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Posição das tiras">
        <text x={W - 8} y="18" className="tiras-label">ENTRADA</text>
        <text x={W - 8} y={H - 6} className="tiras-label">SAÍDA</text>
        <rect x="8" y={Y_IN - 14} width={W - 16} height="20" rx="8" className="tiras-rolo" />
        <rect x="8" y={Y_OUT - 6} width={W - 16} height="20" rx="8" className="tiras-rolo" />

        {tiras.map(([e, s]) => (
          <g key={e} onClick={editable ? () => setSel(e) : undefined} className={e === sel ? "tira sel" : "tira"}>
            <path d={caminho(e, s)} />
          </g>
        ))}

        {nums(ENTRADA).map((n) => (
          <g key={n} onClick={() => clicarEntrada(n)} className={`cav${mapa[n] ? " cheia" : ""}${sel === n ? " sel" : ""}`}>
            <rect x={xIn(n) - 10} y="24" width="21" height={Y_IN - 16} fill="transparent" />
            <text x={xIn(n)} y={n % 2 ? 50 : 36}>{n}</text>
            <circle cx={xIn(n)} cy={Y_IN - 4} r="7" />
          </g>
        ))}

        {nums(SAIDA).map((n) => (
          <g key={n} onClick={() => clicarSaida(n)} className={`cav${dono(n) ? " cheia" : ""}${sel && mapa[sel] === n ? " sel" : ""}`}>
            <rect x={xOut(n) - 5.7} y={Y_OUT - 8} width="11.4" height="52" fill="transparent" />
            <circle cx={xOut(n)} cy={Y_OUT + 4} r="4.8" />
            <text x={xOut(n)} y={n % 2 ? Y_OUT + 28 : Y_OUT + 42}>{n}</text>
          </g>
        ))}
      </svg>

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
    </section>
  );
}
