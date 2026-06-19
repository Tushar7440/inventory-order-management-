import { useEffect, useState } from "react";
import { api } from "../api.js";

const EMPTY = { name: "", email: "" };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState(null);

  async function load() {
    try {
      setCustomers(await api.listCustomers());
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
      await api.createCustomer({ name: form.name.trim(), email: form.email.trim() });
      setForm(EMPTY);
      setMsg({ type: "success", text: "Customer created." });
      load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  async function remove(id) {
    setMsg(null);
    try {
      await api.deleteCustomer(id);
      load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <section className="panel">
        <h2>Add customer</h2>
        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
        <form className="grid" onSubmit={submit}>
          <label>Name<input value={form.name} onChange={set("name")} required /></label>
          <label>Email (unique)<input type="email" value={form.email} onChange={set("email")} required /></label>
          <button className="primary" type="submit">Add</button>
        </form>
      </section>

      <section className="panel">
        <h2>Customers ({customers.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Name</th><th>Email</th><th></th></tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>{c.id}</td>
                  <td>{c.name}</td>
                  <td>{c.email}</td>
                  <td><button className="link" onClick={() => remove(c.id)}>Delete</button></td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr><td colSpan="4" className="muted">No customers yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
