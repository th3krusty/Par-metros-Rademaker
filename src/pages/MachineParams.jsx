import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MACHINES } from "../data/schema";
import { useProducts } from "../lib/products";
import { fetchParameters } from "../lib/parameters";
import { fetchMachineFields } from "../lib/machineFields";
import { fetchSpecificFields, parseModo } from "../lib/specificFields";
import ParamField from "../components/ParamField";
import FacaRotativa, { FACA_ID, temCamposDoDesenho } from "../components/FacaRotativa";
import TirasEspalhador, { CAMPO_TIRAS } from "../components/TirasEspalhador";

export default function MachineParams() {
  const { productKey, sectionId, machineId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modo = parseModo(searchParams);
  const onlySpecific = modo === "especificos";
  const [specific, setSpecific] = useState(null);
  const [values, setValues] = useState({});
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);

  const { variants } = useProducts();
  const product = variants.find((p) => p.productKey === productKey);
  const machine = (MACHINES[sectionId] ?? []).find((m) => m.id === machineId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchParameters(productKey),
      fetchMachineFields(machineId),
      onlySpecific ? fetchSpecificFields(productKey) : Promise.resolve(null),
    ]).then(([v, f, spec]) => {
      if (active) {
        setValues(v);
        setFields(f);
        setSpecific(spec);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [productKey, machineId, onlySpecific]);

  // No modo específicos, só os campos marcados pelo admin para este produto.
  const visibleFields = onlySpecific
    ? fields.filter((f) => specific?.has(`${machineId}.${f.key}`))
    : fields;

  // no modo específicos, as tiras só aparecem se o admin marcou
  const showTiras = machineId === CAMPO_TIRAS.machineId && (!onlySpecific || !!specific?.has(CAMPO_TIRAS.id));

  if (!machine) {
    return <p className="empty-state">Máquina não encontrada.</p>;
  }

  return (
    <div className="machine-screen">
      <button className="back-link" onClick={() => navigate(`/produto/${productKey}/linhas?modo=${modo}&linha=${sectionId}`)}>
        ← Voltar ao diagrama
      </button>

      <h1 className="machine-title">{machine.label}</h1>
      <p className="machine-subtitle">
        {product?.label} · {sectionId === "linha1" ? "Linha 1" : sectionId === "linha2" ? "Linha 2" : "Linha 3"}
        {" · "}
        {onlySpecific ? "Parâmetros específicos" : "Todos os parâmetros"}
      </p>

      {machine.description && <p className="machine-description">{machine.description}</p>}
      {machine.manualRef && <p className="machine-manual-ref">{machine.manualRef}</p>}

      {showTiras && !loading && <TirasEspalhador productKey={productKey} />}

      {!loading && machineId === FACA_ID && temCamposDoDesenho(visibleFields) && <FacaRotativa values={values} />}

      {loading ? (
        <p className="empty-state">Carregando parâmetros…</p>
      ) : showTiras && visibleFields.length === 0 ? null : fields.length === 0 ? (
        <p className="empty-state">
          Nenhum campo cadastrado ainda para essa máquina. Adicione pela área de administrador.
        </p>
      ) : visibleFields.length === 0 ? (
        <p className="empty-state">
          Nenhum parâmetro específico definido para este produto nessa máquina.
        </p>
      ) : (
        <div className="param-grid">
          {visibleFields.map((field) => (
            <ParamField key={field.key} field={field} value={values[`${machine.id}.${field.key}`]} />
          ))}
        </div>
      )}
    </div>
  );
}
