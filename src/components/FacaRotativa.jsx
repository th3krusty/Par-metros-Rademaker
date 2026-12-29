export const FACA_ID = "faca_rotativa";
const CAMPOS = ["qtd_discos", "distancia_discos"];
const MAX_DISCOS = 60; // limite só do desenho

const W = 1200;
const H = 320;
const EIXO_Y = 190;
const RAIO = 100;

// só mostra o desenho se os campos dos discos estiverem visíveis na tela
export const temCamposDoDesenho = (fields = []) => fields.some((f) => CAMPOS.includes(f.key));

const ler = (values, key) => {
  const v = values[`${FACA_ID}.${key}`];
  return Array.isArray(v) ? v[0] : v;
};

// Faca rotativa vista de frente (paisagem), com a quantidade de discos
// e a distância cadastradas para o produto.
export default function FacaRotativa({ values }) {
  const qtd = Math.max(0, Math.min(MAX_DISCOS, Math.floor(Number(ler(values, "qtd_discos")) || 0)));
  // as tiras saem entre um disco e outro; as pontas são retalho
  const tiras = Math.max(0, qtd - 1);
  const textoTiras = `${tiras} ${tiras === 1 ? "tira" : "tiras"}`;
  const distancia = ler(values, "distancia_discos");
  const mm = distancia === undefined || distancia === null || distancia === "" ? null : `${distancia} mm`;

  const passo = qtd > 1 ? Math.min(180, 860 / (qtd - 1)) : 0;
  const inicio = W / 2 - (passo * (qtd - 1)) / 2;
  const xs = Array.from({ length: qtd }, (_, i) => inicio + i * passo);
  const rx = qtd > 1 ? Math.min(24, passo * 0.28) : 24;
  // com os discos juntos, a medida vai em duas linhas (número e "mm")
  const duasLinhas = qtd > 1 && passo < 80;
  const fonte = duasLinhas ? Math.min(24, (passo * 0.9) / Math.max(1.75, 0.62 * String(distancia).length)) : 24;
  const cotaY = EIXO_Y - RAIO - 18;

  const cota = (x1, x2, linhas, key, tamanho = 24) => (
    <g key={key} className="faca-cota">
      <path d={`M${x1} ${cotaY - 7}v14M${x2} ${cotaY - 7}v14M${x1} ${cotaY}H${x2}`} />
      {linhas.map((texto, i) => (
        <text
          key={i}
          x={(x1 + x2) / 2}
          y={cotaY - 12 - (linhas.length - 1 - i) * tamanho}
          style={{ fontSize: tamanho }}
        >
          {texto}
        </text>
      ))}
    </g>
  );

  return (
    <figure className="faca">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Faca rotativa com ${qtd} discos e ${textoTiras}`}>
        <rect x="30" y={EIXO_Y - 15} width={W - 60} height="30" rx="4" className="faca-eixo" />
        <rect x="14" y={EIXO_Y - 21} width="24" height="42" rx="5" className="faca-eixo" />
        <rect x={W - 38} y={EIXO_Y - 21} width="24" height="42" rx="5" className="faca-eixo" />

        {xs.map((x) => (
          <g key={x}>
            <ellipse cx={x + Math.min(6, rx / 2)} cy={EIXO_Y} rx={rx} ry={RAIO} className="faca-borda" />
            <ellipse cx={x} cy={EIXO_Y} rx={rx} ry={RAIO} className="faca-disco" />
            {/* cubo do disco e o eixo saindo dele */}
            <ellipse cx={x} cy={EIXO_Y} rx={rx * 0.45} ry="23" className="faca-borda" />
            <path
              d={`M${x + rx + 8} ${EIXO_Y - 15}H${x}A${rx * 0.3} 15 0 0 0 ${x} ${EIXO_Y + 15}H${x + rx + 8}`}
              className="faca-eixo"
            />
          </g>
        ))}

        {qtd > 0 && cota(30, xs[0], ["retalho"], "retalho-esq")}
        {qtd > 0 && cota(xs[qtd - 1], W - 30, ["retalho"], "retalho-dir")}
        {mm &&
          xs.slice(1).map((x, i) =>
            cota(xs[i], x, duasLinhas ? [distancia, "mm"] : [mm], i, fonte)
          )}
      </svg>
      <figcaption>
        {qtd ? `${qtd} ${qtd === 1 ? "disco" : "discos"}` : "Quantidade de discos não cadastrada"}
        {tiras > 0 && ` · ${textoTiras}`}
        {" · "}
        {mm ? `${mm} entre os discos` : "distância não cadastrada"}
      </figcaption>
    </figure>
  );
}
