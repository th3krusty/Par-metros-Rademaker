import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Especificacoes from "../components/Especificacoes";
import { useProducts } from "../lib/products";
import { fetchSpecificFields } from "../lib/specificFields";

// Tela que aparece depois de escolher o produto/variante: o operador decide
// se quer ver só os parâmetros que mudam nesse produto ou todos.
export default function ModeSelect() {
  const { productKey } = useParams();
  const navigate = useNavigate();
  const [specificCount, setSpecificCount] = useState(null);

  const { variants } = useProducts();
  const product = variants.find((p) => p.productKey === productKey);

  useEffect(() => {
    let active = true;
    fetchSpecificFields(productKey).then((set) => {
      if (active) setSpecificCount(set.size);
    });
    return () => {
      active = false;
    };
  }, [productKey]);

  const base = `/produto/${productKey}/linhas`;

  return (
    <div className="select-screen select-screen--photo">
      <button className="back-link" onClick={() => navigate("/")}>
        ← Trocar produto
      </button>
      <h1 className="select-title">{product?.label ?? productKey}</h1>
      <Especificacoes key={productKey} productKey={productKey} />

      <p className="select-subtitle">O que você quer ver?</p>

      <div className="product-grid mode-grid">
        <button className="product-button mode-button" onClick={() => navigate(`${base}?modo=especificos`)}>
          Parâmetros específicos desse produto
          <span className="mode-button-hint">
            Só o que precisa ser ajustado nesta troca
            {specificCount !== null && specificCount > 0 ? ` · ${specificCount} parâmetro(s)` : ""}
            {specificCount === 0 ? " · nenhum definido ainda" : ""}
          </span>
        </button>
        <button className="product-button mode-button" onClick={() => navigate(`${base}?modo=todos`)}>
          Todos os parâmetros
          <span className="mode-button-hint">Visão completa de todos os equipamentos</span>
        </button>
      </div>
    </div>
  );
}
