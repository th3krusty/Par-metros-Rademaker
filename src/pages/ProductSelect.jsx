import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useProducts } from "../lib/products";

export default function ProductSelect() {
  const [expandedId, setExpanded] = useState(null);
  const { products } = useProducts();
  const expanded = products.find((p) => p.id === expandedId);
  const navigate = useNavigate();

  function handleSelect(product) {
    if (product.variants) {
      setExpanded(product.id);
    } else {
      navigate(`/produto/${product.id}`);
    }
  }

  if (expanded) {
    return (
      <div className="select-screen select-screen--photo">
        <button className="back-link" onClick={() => setExpanded(null)}>
          ← Voltar
        </button>
        <h1 className="select-title">{expanded.label}</h1>
        <p className="select-subtitle">Escolha a variante</p>
        <div className="product-grid">
          {expanded.variants.map((v) => (
            <button
              key={v.id}
              className="product-button"
              onClick={() => navigate(`/produto/${v.id}`)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="select-screen select-screen--photo">
      <h1 className="select-title">Painel de Parâmetros RADEMAKER</h1>
      <p className="select-subtitle">Selecione o produto</p>
      <div className="product-grid">
        {products.map((p) => (
          <button key={p.id} className="product-button" onClick={() => handleSelect(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="creditos">
        <a href="/admin" className="creditos-link">
          Administrado por:
        </a>
        <p>Diego S. Batista</p>
      </div>
    </div>
  );
}
