import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { SECTIONS, MACHINES, FIELD_TYPES } from "../data/schema";
import { useProducts } from "../lib/products";
import { fetchParameters } from "../lib/parameters";
import FacaRotativa, { FACA_ID, temCamposDoDesenho } from "../components/FacaRotativa";
import { EspecificacoesQuadro } from "../components/Especificacoes";
import { TirasImpressao, CAMPO_TIRAS } from "../components/TirasEspalhador";
import { fetchAllMachineFields } from "../lib/machineFields";
import { fetchSpecificFields, parseModo } from "../lib/specificFields";

// Altura útil para uma folha A4, com folga para as margens do navegador.
const MAX_SHEET_HEIGHT = (265 * 96) / 25.4; // 265 mm em px

const isEmpty = (v) => v === "" || v === undefined || v === null;

// Mesma regra de exibição da tela do operador (ParamField), em texto.
function formatValue(field, value) {
  if (field.type === FIELD_TYPES.LEVER_GROUP || (field.type === FIELD_TYPES.MANIPULO && field.count > 1)) {
    return Array.from({ length: field.count ?? 1 }, (_, i) => {
      const v = value?.[i];
      return `${i + 1}:\u00a0${isEmpty(v) ? "—" : v}`;
    }).join("   ");
  }
  if (field.type === FIELD_TYPES.TOGGLE) return value || field.options?.[0] || "—";

  const single = Array.isArray(value) ? value[0] : value;
  if (isEmpty(single)) return "—";
  return field.unit ? `${single} ${field.unit}` : String(single);
}

export default function PrintParams() {
  const { productKey } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const onlySpecific = parseModo(searchParams) === "especificos";
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const sheetRef = useRef(null);

  const { variants } = useProducts();
  const product = variants.find((p) => p.productKey === productKey);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(false);
    Promise.all([
      fetchParameters(productKey, { throwOnError: true }),
      fetchAllMachineFields(),
      onlySpecific ? fetchSpecificFields(productKey) : Promise.resolve(null),
    ])
      .then(([values, allFields, specific]) => {
        if (!active) return;
        let fields = allFields;
        if (specific) {
          fields = {};
          for (const [machineId, list] of Object.entries(allFields)) {
            fields[machineId] = list.filter((f) => specific.has(`${machineId}.${f.key}`));
          }
        }
        const showTiras = !specific || specific.has(CAMPO_TIRAS.id);
        setData({ values, fields, showTiras, date: new Date() });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [productKey, onlySpecific]);

  // Se o conteúdo passar de uma folha, reduz a escala até caber.
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const fit = () => {
      sheet.style.zoom = 1;
      sheet.style.zoom = Math.min(1, MAX_SHEET_HEIGHT / sheet.offsetHeight);
    };
    fit();
    document.fonts?.ready.then(fit);
  }, [data]);

  // O navegador usa o título da página como nome sugerido do PDF.
  useEffect(() => {
    const previous = document.title;
    document.title = `Parâmetros${onlySpecific ? " específicos" : ""} - ${product?.label ?? productKey}`;
    return () => {
      document.title = previous;
    };
  }, [product, productKey, onlySpecific]);

  return (
    <div className="print-screen">
      <div className="print-toolbar">
        <button className="back-link" onClick={() => navigate(-1)}>
          ← Voltar
        </button>
        <button className="print-button" onClick={() => window.print()} disabled={!data}>
          Imprimir / Salvar PDF
        </button>
      </div>

      {error ? (
        <p className="empty-state">Não foi possível carregar os parâmetros. Verifique a conexão e recarregue.</p>
      ) : !data ? (
        <p className="empty-state">Carregando parâmetros…</p>
      ) : (
        <div className="print-sheet" ref={sheetRef}>
          <header className="print-header">
            <div>
              <p className="print-kicker">Parâmetros RADEMAKER</p>
              <h1>{product?.label ?? productKey}{onlySpecific ? " — específicos" : ""}</h1>
            </div>
            <p className="print-date">
              Emitido em {data.date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
            </p>
          </header>

          {SECTIONS.map((section) => {
            const machines = MACHINES[section.id].filter((m) => data.fields[m.id]?.length);
            if (!machines.length) return null;
            return (
              <section key={section.id} className="print-section">
                <h2>{section.label}</h2>
                <div className="print-machines">
                  {machines.map((machine) => (
                    <table key={machine.id} className="print-table">
                      <thead>
                        <tr>
                          <th colSpan={2}>{machine.label}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.fields[machine.id].map((field) => (
                          <tr key={field.key}>
                            <td>{field.label}</td>
                            <td className="print-value">
                              {formatValue(field, data.values[`${machine.id}.${field.key}`])}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ))}
                </div>
                {machines.some((m) => m.id === FACA_ID) && temCamposDoDesenho(data.fields[FACA_ID]) && (
                  <FacaRotativa values={data.values} />
                )}
              </section>
            );
          })}

          {data.showTiras && <TirasImpressao values={data.values} />}

          <EspecificacoesQuadro dados={data.values["especificacoes.dados"]} />
        </div>
      )}
    </div>
  );
}
