import { useEffect, useState } from "react";
import { api } from "../api.js";

const EMPTY = { sku: "", name: "", description: "", price: "", stock_quantity: "" };

export default function Products() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState(null);

  async function load() {
    try {
      setProducts(await api.listProducts());
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.createProduct({
        sku: form.sku.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        price: parseFloat(form.price),
        stock_quantity: parseInt(form.stock_quantity, 10),
      });
      setForm(EMPTY);
      setMsg({ type: "success", text: "Product created." });
      load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  async function remove(id) {
    setMsg(null);
    try {
      await api.deleteProduct(id);
      load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <section className="panel">
        <h2>Add product</h2>
        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
        <form className="grid" onSubmit={submit}>
          <label>SKU (unique)<input value={form.sku} onChange={set("sku")} required /></label>
          <label>Name<input value={form.name} onChange={set("name")} required /></label>
          <label>Description<input value={form.description} onChange={set("description")} /></label>
          <label>Price<input type="number" step="0.01" min="0" value={form.price} onChange={set("price")} required /></label>
          <label>Stock<input type="number" min="0" value={form.stock_quantity} onChange={set("stock_quantity")} required /></label>
          <button className="primary" type="submit">Add</button>
        </form>
      </section>

      <section className="panel">
        <h2>Products ({products.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>SKU</th><th>Name</th><th>Price</th><th>Stock</th><th></th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.sku}</td>
                  <td>{p.name}<div className="muted">{p.description}</div></td>
                  <td>₹{Number(p.price).toFixed(2)}</td>
                  <td>
                    <span className={`badge ${p.stock_quantity <= 5 ? "low" : "ok"}`}>
                      {p.stock_quantity}
                    </span>
                  </td>
                  <td><button className="link" onClick={() => remove(p.id)}>Delete</button></td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr><td colSpan="5" className="muted">No products yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
