import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProductSelect from "./pages/ProductSelect";
import ModeSelect from "./pages/ModeSelect";
import LineOverview from "./pages/LineOverview";
import MachineParams from "./pages/MachineParams";
import PrintParams from "./pages/PrintParams";
import AdminLogin from "./pages/AdminLogin";
import AdminPanel from "./pages/AdminPanel";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <div className="app-shell">
        <Routes>
          <Route path="/" element={<ProductSelect />} />
          <Route path="/produto/:productKey" element={<ModeSelect />} />
          <Route path="/produto/:productKey/linhas" element={<LineOverview />} />
          <Route path="/produto/:productKey/:sectionId/:machineId" element={<MachineParams />} />
          <Route path="/produto/:productKey/imprimir" element={<PrintParams />} />
          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/painel" element={<AdminPanel />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
