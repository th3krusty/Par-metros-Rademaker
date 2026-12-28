import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { SECTIONS, MACHINES } from "../data/schema";
import { useProducts } from "../lib/products";
import { fetchAllMachineIcons } from "../lib/machineIcons";
import { fetchAllMachineFields } from "../lib/machineFields";
import { fetchSpecificFields, parseModo } from "../lib/specificFields";
import { CAMPO_TIRAS } from "../components/TirasEspalhador";
import MachineIcon from "../components/MachineIcon";

export default function LineOverview() {
  const { productKey } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [icons, setIcons] = useState({});
  const [specific, setSpecific] = useState(null); // Set de "machineId.fieldKey"
  const [allFields, setAllFields] = useState(null);
  const navigate = useNavigate();

  const modo = parseModo(searchParams);
  const onlySpecific = modo === "especificos";

  // A seção selecionada vive na URL (?linha=linha2), pra continuar a
  // mesma quando o operador volta da tela de parâmetros.
  const paramSection = searchParams.get("linha");
  const sectionId = SECTIONS.some((s) => s.id === paramSection) ? paramSection : SECTIONS[0].id;

  function handleSectionChange(newSectionId) {
    setSearchParams({ modo, linha: newSectionId }, { replace: true });
  }

  function handleModoChange(newModo) {
    setSearchParams({ modo: newModo, linha: sectionId }, { replace: true });
  }

  const { variants } = useProducts();
  const product = variants.find((p) => p.productKey === productKey);

  useEffect(() => {
    fetchAllMachineIcons().then(setIcons);
  }, []);

  // No modo "específicos", precisamos saber quais campos existem e quais
  // foram marcados pelo admin para este produto.
  useEffect(() => {
    if (!onlySpecific) return;
    let active = true;
    setSpecific(null);
    Promise.all([fetchSpecificFields(productKey), fetchAllMachineFields().catch(() => ({}))]).then(
      ([set, fields]) => {
        if (!active) return;
        setSpecific(set);
        setAllFields(fields);
      }
    );
    return () => {
      active = false;
    };
  }, [productKey, onlySpecific]);

  // Equipamentos que têm pelo menos um campo específico (e o campo ainda existe).
  const hasSpecific = (machine) =>
    (machine.id === CAMPO_TIRAS.machineId && !!specific?.has(CAMPO_TIRAS.id)) ||
    !!allFields?.[machine.id]?.some((f) => specific?.has(`${machine.id}.${f.key}`));

  const loadingSpecific = onlySpecific && (specific === null || allFields === null);
  const visibleSections = onlySpecific
    ? SECTIONS.filter((s) => (MACHINES[s.id] ?? []).some(hasSpecific))
    : SECTIONS;
  const noSpecificAtAll = onlySpecific && !loadingSpecific && visibleSections.length === 0;

  // Se a seção da URL não tem nada específico, cai na primeira que tem.
  const effectiveSectionId =
    onlySpecific && visibleSections.length && !visibleSections.some((s) => s.id === sectionId)
      ? visibleSections[0].id
      : sectionId;

  const allMachines = MACHINES[effectiveSectionId] ?? [];
  const machines = onlySpecific ? allMachines.filter(hasSpecific) : allMachines;

  return (
    <div className="overview-screen">
      <header className="overview-header">
        <button className="back-link" onClick={() => navigate(`/produto/${productKey}`)}>
          ← Voltar
        </button>
        <div className="overview-title-row">
          <h1 className="overview-title">{product?.label ?? productKey}</h1>
          <button className="print-button" onClick={() => navigate(`/produto/${productKey}/imprimir?modo=${modo}`)}>
            Imprimir parâmetros
          </button>
        </div>
        <div className="mode-toggle" role="tablist" aria-label="Quais parâmetros mostrar">
          <button
            role="tab"
            aria-selected={onlySpecific}
            className={`mode-toggle-option ${onlySpecific ? "active" : ""}`}
            onClick={() => handleModoChange("especificos")}
          >
            Específicos desse produto
          </button>
          <button
            role="tab"
            aria-selected={!onlySpecific}
            className={`mode-toggle-option ${!onlySpecific ? "active" : ""}`}
            onClick={() => handleModoChange("todos")}
          >
            Todos os parâmetros
          </button>
        </div>
      </header>

      {loadingSpecific && <p className="empty-state">Carregando…</p>}

      {noSpecificAtAll && (
        <div className="empty-state">
          <p>Nenhum parâmetro específico foi definido para este produto ainda.</p>
          <p>O administrador escolhe quais são na área de administração.</p>
          <button className="print-button" onClick={() => handleModoChange("todos")}>
            Ver todos os parâmetros
          </button>
        </div>
      )}

      {!loadingSpecific && !noSpecificAtAll && (
      <>
      <nav className="section-tabs">
        {visibleSections.map((s) => (
          <button
            key={s.id}
            className={`section-tab ${s.id === effectiveSectionId ? "active" : ""}`}
            onClick={() => handleSectionChange(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div className="line-diagram">
        {machines.map((machine, i) => (
          <div className="line-diagram-item" key={machine.id}>
            <button
              className="machine-node"
              onClick={() => navigate(`/produto/${productKey}/${effectiveSectionId}/${machine.id}?modo=${modo}`)}
              title={machine.label}
            >
              <MachineIcon imageSrc={icons[machine.id]} />
            </button>
            <span className="machine-node-label">{machine.label}</span>
            {i < machines.length - 1 && <div className="line-connector" />}
          </div>
        ))}
      </div>
      </>
      )}
    </div>
  );
}
