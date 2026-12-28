import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SECTIONS, MACHINES } from "../data/schema";
import { fetchParameters, saveParameter } from "../lib/parameters";
import { fetchMachineFields } from "../lib/machineFields";
import { fetchMachineIcon } from "../lib/machineIcons";
import { fetchSpecificFields, setFieldSpecific, setMachineFieldsSpecific } from "../lib/specificFields";
import { isAdminLoggedIn, logoutAdmin } from "../lib/auth";
import EditableParamField from "../components/EditableParamField";
import FieldManager from "../components/FieldManager";
import IconUploader from "../components/IconUploader";
import CopyParameters from "../components/CopyParameters";
import CopySpecific from "../components/CopySpecific";
import TirasEspalhador, { CAMPO_TIRAS } from "../components/TirasEspalhador";
import FacaRotativa, { FACA_ID, temCamposDoDesenho } from "../components/FacaRotativa";
import Especificacoes from "../components/Especificacoes";
import NovoProduto from "../components/NovoProduto";
import GerenciarProdutos from "../components/GerenciarProdutos";
import { useProducts, BASE_PADRAO } from "../lib/products";

export default function AdminPanel() {
  const navigate = useNavigate();
  const { products, variants: PRODUCT_VARIANTS, rows: productRows, reload: reloadProducts } = useProducts();
  const [productKey, setProductKey] = useState(BASE_PADRAO);
  const [sectionId, setSectionId] = useState(SECTIONS[0].id);
  const [machineId, setMachineId] = useState(MACHINES[SECTIONS[0].id][0].id);
  const [values, setValues] = useState({});
  const [fields, setFields] = useState([]);
  const [icon, setIcon] = useState(null);
  const [savingKey, setSavingKey] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [specific, setSpecific] = useState(new Set());
  const [specificError, setSpecificError] = useState("");

  useEffect(() => {
    if (!isAdminLoggedIn()) {
      navigate("/admin");
    }
  }, [navigate]);

  function handleSectionChange(newSectionId) {
    setSectionId(newSectionId);
    setMachineId(MACHINES[newSectionId][0].id);
  }

  useEffect(() => {
    fetchParameters(productKey).then(setValues);
    fetchSpecificFields(productKey).then(setSpecific);
  }, [productKey, reloadTick]);

  useEffect(() => {
    fetchMachineFields(machineId).then(setFields);
    fetchMachineIcon(machineId).then(setIcon);
  }, [machineId, reloadTick]);

  // se o produto selecionado foi excluído, volta para o base
  useEffect(() => {
    if (!PRODUCT_VARIANTS.some((p) => p.productKey === productKey)) {
      setProductKey(BASE_PADRAO);
    }
  }, [PRODUCT_VARIANTS, productKey]);

  function refresh() {
    setReloadTick((t) => t + 1);
  }

  function handleFieldChange(field, newValue) {
    const key = `${machine.id}.${field.key}`;
    setValues((v) => ({ ...v, [key]: newValue }));
  }

  async function persistField(field, valueToSave) {
    const key = `${machine.id}.${field.key}`;
    setSavingKey(key);
    try {
      await saveParameter(productKey, machine.id, field.key, valueToSave);
    } finally {
      setSavingKey(null);
    }
  }

  // `explicitValue` é usado por selects (toggle/radio), que já sabem o
  // valor novo no momento da troca — evita depender do timing do setState.
  function handleFieldBlur(field, explicitValue) {
    const key = `${machine.id}.${field.key}`;
    persistField(field, explicitValue !== undefined ? explicitValue : values[key]);
  }

  // Marca/desmarca um campo como específico do produto selecionado.
  // Atualiza a tela na hora e desfaz se o banco recusar.
  async function handleToggleSpecific(field, checked) {
    const key = `${machine.id}.${field.key}`;
    setSpecificError("");
    setSpecific((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
    try {
      await setFieldSpecific(productKey, machine.id, field.key, checked);
    } catch {
      setSpecificError(
        "Não foi possível salvar. Confira se a migração supabase-migracao-especificos.sql já foi rodada no Supabase."
      );
      refresh();
    }
  }

  async function handleBulkSpecific(checked) {
    setSpecificError("");
    const keys = [...specificKeys];
    setSpecific((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (checked) next.add(`${machine.id}.${k}`);
        else next.delete(`${machine.id}.${k}`);
      }
      return next;
    });
    try {
      await setMachineFieldsSpecific(productKey, machine.id, keys, checked);
    } catch {
      setSpecificError(
        "Não foi possível salvar. Confira se a migração supabase-migracao-especificos.sql já foi rodada no Supabase."
      );
      refresh();
    }
  }

  // parâmetros desta máquina que podem ser específicos (as tiras contam como um)
  const specificKeys = fields.map((f) => f.key);
  if (machineId === CAMPO_TIRAS.machineId) specificKeys.push(CAMPO_TIRAS.key);

  function handleLogout() {
    logoutAdmin();
    navigate("/");
  }

  const machine = MACHINES[sectionId].find((m) => m.id === machineId);

  if (!machine) {
    // Estado transitório (trocando de seção) — evita quebrar a tela.
    return null;
  }

  const specificCountHere = specificKeys.filter((k) => specific.has(`${machine.id}.${k}`)).length;
  const productLabel = PRODUCT_VARIANTS.find((p) => p.productKey === productKey)?.label;

  return (
    <div className="admin-screen">
      <header className="admin-header">
        <h1 className="admin-title">Administração de parâmetros</h1>
        <button className="logout-button" onClick={handleLogout}>
          Sair
        </button>
      </header>

      <div className="admin-selectors">
        <label className="admin-selector">
          Produto
          <select value={productKey} onChange={(e) => setProductKey(e.target.value)}>
            {PRODUCT_VARIANTS.map((p) => (
              <option key={p.productKey} value={p.productKey}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="admin-selector">
          Seção
          <select value={sectionId} onChange={(e) => handleSectionChange(e.target.value)}>
            {SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="admin-selector">
          Máquina
          <select value={machineId} onChange={(e) => setMachineId(e.target.value)}>
            {MACHINES[sectionId].map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Especificacoes key={`espec-${productKey}`} productKey={productKey} editable />

      <NovoProduto
        products={products}
        variants={PRODUCT_VARIANTS}
        onCreated={async (key) => {
          await reloadProducts();
          setProductKey(key);
          refresh();
        }}
      />

      <GerenciarProdutos
        products={products}
        rows={productRows}
        onChanged={async () => {
          await reloadProducts();
          refresh();
        }}
      />

      <button className="print-button" onClick={() => navigate(`/produto/${productKey}/imprimir`)}>
        Imprimir parâmetros deste produto
      </button>

      {machine.description && <p className="machine-description">{machine.description}</p>}

      <IconUploader machineId={machine.id} currentIcon={icon} onChanged={refresh} />

      {specificKeys.length > 0 && (
        <div className="specific-bar">
          <p className="specific-bar-text">
            <strong>{specificCountHere}</strong> de {specificKeys.length} parâmetro(s) desta máquina são específicos de{" "}
            <strong>{productLabel}</strong>. Marque “Específico deste produto” nos campos que o operador precisa
            ajustar na troca; os demais ficam só no modo “Todos os parâmetros”.
          </p>
          <div className="specific-bar-actions">
            <button type="button" onClick={() => handleBulkSpecific(true)}>
              Marcar todos
            </button>
            <button type="button" onClick={() => handleBulkSpecific(false)}>
              Desmarcar todos
            </button>
          </div>
          {specificError && <p className="field-manager-error">{specificError}</p>}
        </div>
      )}

      {fields.length === 0 ? (
        <p className="empty-state">Nenhum campo ainda nessa máquina. Adicione um abaixo.</p>
      ) : (
        <div className="param-grid">
          {fields.map((field) => (
            <EditableParamField
              key={field.key}
              field={field}
              value={values[`${machine.id}.${field.key}`]}
              saving={savingKey === `${machine.id}.${field.key}`}
              isSpecific={specific.has(`${machine.id}.${field.key}`)}
              onToggleSpecific={(checked) => handleToggleSpecific(field, checked)}
              onChange={(v) => handleFieldChange(field, v)}
              onBlur={(explicitValue) => handleFieldBlur(field, explicitValue)}
            />
          ))}
        </div>
      )}

      {machine.id === FACA_ID && temCamposDoDesenho(fields) && <FacaRotativa values={values} />}

      {machine.id === "espalhar_conveyor1" && (
        <TirasEspalhador key={`${productKey}-${reloadTick}`} productKey={productKey}
          editable
          isSpecific={specific.has(CAMPO_TIRAS.id)}
          onToggleSpecific={(checked) => handleToggleSpecific(CAMPO_TIRAS, checked)}
        />
      )}

      <FieldManager machineId={machine.id} fields={fields} onChanged={refresh} />

      <CopySpecific products={PRODUCT_VARIANTS} currentProductKey={productKey} onCopied={refresh} />

      <CopyParameters
        products={PRODUCT_VARIANTS}
        currentProductKey={productKey}
        onCopied={refresh}
      />

      <p className="admin-save-note">
        Os campos de valor são salvos automaticamente ao sair de cada campo. Adicionar/excluir campos e
        trocar a foto tem efeito imediato.
      </p>
    </div>
  );
}
