import { useState } from "react";
import Products from "./pages/Products.jsx";
import Customers from "./pages/Customers.jsx";
import Orders from "./pages/Orders.jsx";

const TABS = [
  { key: "products", label: "Products", Component: Products },
  { key: "customers", label: "Customers", Component: Customers },
  { key: "orders", label: "Orders", Component: Orders },
];

export default function App() {
  const [tab, setTab] = useState("products");
  const Active = TABS.find((t) => t.key === tab).Component;

  return (
    <div className="app">
      <header>
        <h1>Inventory &amp; Order Management</h1>
        <p>Manage products, customers, and orders. Stock is reduced automatically on each order.</p>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={t.key === tab ? "active" : ""}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <Active />
    </div>
  );
}
