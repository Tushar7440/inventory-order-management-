import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState([{ product_id: "", quantity: 1 }]);
  const [msg, setMsg] = useState(null);

  async function load() {
    try {
      const [o, p, c] = await Promise.all([
        api.listOrders(),
        api.listProducts(),
        api.listCustomers(),
      ]);
      setOrders(o);
      setProducts(p);
      setCustomers(c);
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  useEffect(() => {
    load();
  }, []);

  const productName = (id) => {
    const p = products.find((x) => x.id === id);
    return p ? `${p.name} (${p.sku})` : `#${id}`;
  };

  function updateLine(i, key, value) {
    const next = lines.slice();
    next[i] = { ...next[i], [key]: value };
    setLines(next);
  }

  const addLine = () => setLines([...lines, { product_id: "", quantity: 1 }]);
  const removeLine = (i) => setLines(lines.filter((_, idx) => idx !== i));

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    const items = lines
      .filter((l) => l.product_id)
      .map((l) => ({ product_id: parseInt(l.product_id, 10), quantity: parseInt(l.quantity, 10) }));
    if (!customerId || items.length === 0) {
      setMsg({ type: "error", text: "Pick a customer and at least one product." });
      return;
    }
    try {
      await api.createOrder({ customer_id: parseInt(customerId, 10), items });
      setCustomerId("");
      setLines([{ product_id: "", quantity: 1 }]);
      setMsg({ type: "success", text: "Order placed. Stock updated." });
      load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  return (
    <>
      <section className="panel">
        <h2>Place order</h2>
        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
        <form onSubmit={submit}>
          <label style={{ maxWidth: 320, marginBottom: 16 }}>
            Customer
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} — {c.email}</option>
              ))}
            </select>
          </label>

          {lines.map((line, i) => (
            <div className="line-item" key={i}>
              <select
                value={line.product_id}
                onChange={(e) => updateLine(i, "product_id", e.target.value)}
              >
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.stock_quantity === 0}>
                    {p.name} ({p.sku}) — stock {p.stock_quantity}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={line.quantity}
                onChange={(e) => updateLine(i, "quantity", e.target.value)}
              />
              <button type="button" className="link" onClick={() => removeLine(i)} disabled={lines.length === 1}>
                Remove
              </button>
            </div>
          ))}

          <div className="row-actions" style={{ marginTop: 12 }}>
            <button type="button" onClick={addLine} className="link" style={{ color: "var(--accent)" }}>
              + Add line
            </button>
            <button className="primary" type="submit">Place order</button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Orders ({orders.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const c = customers.find((x) => x.id === o.customer_id);
                return (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{c ? c.name : `Customer ${o.customer_id}`}</td>
                    <td>
                      <ul className="order-items">
                        {o.items.map((it) => (
                          <li key={it.id}>
                            {productName(it.product_id)} × {it.quantity} = ₹{Number(it.line_total).toFixed(2)}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>₹{Number(o.total_amount).toFixed(2)}</td>
                    <td><span className="badge ok">{o.status}</span></td>
                  </tr>
                );
              })}
              {orders.length === 0 && (
                <tr><td colSpan="5" className="muted">No orders yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
