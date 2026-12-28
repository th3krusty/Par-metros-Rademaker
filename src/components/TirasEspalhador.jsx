import { useEffect, useRef, useState } from "react";
import { fetchParameters, saveParameter } from "../lib/parameters";

const ENTRADA = 54;
const SAIDA = 100;
const MACHINE = "espalhar_conveyor1";
const CAMPO = "tiras_mapa"; // salvo na tabela `parametros`: { entrada: saida }
// chave usada para marcar as tiras como parâmetro específico do produto
export const CAMPO_TIRAS = { machineId: MACHINE, key: CAMPO, id: `${MACHINE}.${CAMPO}` };

const W = 1200;
const H = 430;
const Y_OUT = 70; // saída em cima
const Y_IN = 360; // entrada embaixo
// o rolo da entrada é mais curto que o da saída, como na máquina
const LARG_IN = (W - 48) * 0.8;
const BORDA_IN = (W - LARG_IN) / 2; // centralizado
const nums = (n) => Array.from({ length: n }, (_, i) => i + 1);
// cavidade 1 à direita, contando para a esquerda
const xIn = (n) => W - BORDA_IN - ((n - 1) * LARG_IN) / (ENTRADA - 1);
const xOut = (n) => W - 24 - ((n - 1) * (W - 48)) / (SAIDA - 1);
// as tiras não se cruzam: a ordem na entrada é a mesma ordem na saída
const cruza = (mapa, e, s) =>
  Object.entries(mapa).some(([o, t]) => Number(o) !== e && Number(o) < e !== t < s);

// Desenho usado na tela e na impressão. Sem os "on...", é somente leitura.
export function DesenhoTiras({ mapa, sel = null, onTira, onEntrada, onSaida }) {
  const usadas = new Set(Object.values(mapa));
  const tiras = Object.entries(mapa)
    .map(([e, s]) => [Number(e), s])
    .sort((a, b) => (a[0] === sel) - (b[0] === sel)); // selecionada por cima

  return (
    <svg className="tiras-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Posição das tiras">
      <text x={W - 8} y="14" className="tiras-label">SAÍDA</text>
      <text x={W - 8} y={H - 6} className="tiras-label">ENTRADA</text>
      <rect x="8" y={Y_OUT - 10} width={W - 16} height="20" rx="8" className="tiras-rolo" />
      <rect x={BORDA_IN - 16} y={Y_IN - 10} width={LARG_IN + 32} height="20" rx="8" className="tiras-rolo" />

      {tiras.map(([e, s]) => (
        <g key={e} onClick={onTira && (() => onTira(e))} className={e === sel ? "tira sel" : "tira"}>
          <line x1={xIn(e)} y1={Y_IN} x2={xOut(s)} y2={Y_OUT} />
        </g>
      ))}

      {nums(SAIDA).map((n) => (
        <g key={n} onClick={onSaida && (() => onSaida(n))} className={`cav${usadas.has(n) ? " cheia" : ""}${sel && mapa[sel] === n ? " sel" : ""}`}>
          <rect x={xOut(n) - 5.7} y={Y_OUT - 46} width="11.4" height="56" fill="transparent" />
          <text x={xOut(n)} y={n % 2 ? Y_OUT - 16 : Y_OUT - 32}>{n}</text>
          <circle cx={xOut(n)} cy={Y_OUT} r="4.8" />
        </g>
      ))}

      {nums(ENTRADA).map((n) => (
        <g key={n} onClick={onEntrada && (() => onEntrada(n))} className={`cav${mapa[n] ? " cheia" : ""}${sel === n ? " sel" : ""}`}>
          <rect x={xIn(n) - 8.6} y={Y_IN - 10} width="17.2" height="52" fill="transparent" />
          <circle cx={xIn(n)} cy={Y_IN} r="5" />
          <text x={xIn(n)} y={n % 2 ? Y_IN + 24 : Y_IN + 38}>{n}</text>
        </g>
      ))}
    </svg>
  );
}

// Bloco da folha de impressão: desenho e lista entrada → saída.
export function TirasImpressao({ values }) {
  const mapa = values[`${MACHINE}.${CAMPO}`] || {};
  const pares = Object.entries(mapa).sort((a, b) => a[0] - b[0]);
  if (!pares.length) return null;
  return (
    <section className="print-section print-tiras">
      <h2>Posição das tiras</h2>
      <DesenhoTiras mapa={mapa} />
      <p>
        <span>Entrada → Saída:</span>
        {pares.map(([e, s]) => (
          <b key={e}>{e} → {s}</b>
        ))}
      </p>
    </section>
  );
}

export default function TirasEspalhador({ productKey, editable = false, isSpecific = false, onToggleSpecific }) {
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
        .filter((n) => livre(n) && !cruza(mapa, e, n))
        .sort((a, b) => Math.abs(a - alvo) - Math.abs(b - alvo))[0];
      if (!s) return setAviso("Sem cavidade de saída livre que não cruze outra tira.");
      salvar({ ...mapa, [e]: s });
    }
    setSel(e);
  }

  function clicarSaida(s) {
    const ocupada = dono(s);
    if (!editable) return;
    if (ocupada) return setSel(Number(ocupada));
    if (!sel || !mapa[sel]) return;
    if (cruza(mapa, sel, s)) return setAviso("Essa posição cruzaria outra tira.");
    salvar({ ...mapa, [sel]: s });
  }

  function mover(passo) {
    let s = mapa[sel] + passo;
    while (s >= 1 && s <= SAIDA && !livre(s)) s += passo;
    if (s < 1 || s > SAIDA || cruza(mapa, sel, s))
      return setAviso("Não dá para mover sem cruzar outra tira ou sair do rolo.");
    salvar({ ...mapa, [sel]: s });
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

  const tiras = Object.entries(mapa);
  const cruzadas = tiras.filter(([e, s]) => cruza(mapa, Number(e), s)).map(([e]) => e);

  return (
    <section className={`tiras${isSpecific && onToggleSpecific ? " param-field--specific" : ""}`}>
      <h2 className="tiras-title">Posição das tiras</h2>
      {onToggleSpecific && (
        <label className="specific-check" title="Aparece para o operador no modo “Parâmetros específicos”">
          <input type="checkbox" checked={isSpecific} onChange={(e) => onToggleSpecific(e.target.checked)} />
          Específico deste produto
        </label>
      )}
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

      {editable && cruzadas.length > 0 && (
        <p className="tiras-help" role="alert">
          Há tiras cruzadas (entradas {cruzadas.join(", ")}). Remova e crie de novo.
        </p>
      )}

      <DesenhoTiras
        mapa={mapa}
        sel={sel}
        onTira={editable ? setSel : undefined}
        onEntrada={clicarEntrada}
        onSaida={clicarSaida}
      />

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
