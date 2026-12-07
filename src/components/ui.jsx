// Componentes base de formulário e layout, compartilhados pelo app e pelo módulo Organizador.
import React, { useEffect } from "react";
import { X, Info, BarChart3 } from "lucide-react";
import { BRL } from "../lib/format";

export const Fld = ({ label, hint, err, full, children }) => (
  <div className={`fld ${full ? "full" : ""}`}>
    <label><span className="lb">{label}</span>{children}</label>
    {err ? <div className="err">{err}</div> : hint ? <div className="hint">{hint}</div> : null}
  </div>
);
export const Inp = ({ value, onChange, type = "text", ...p }) => <input className="inp" type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...p} />;
export const Sel = ({ value, onChange, opts, ...p }) => (
  <select className="sel" value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...p}>
    {opts.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
  </select>
);
export const Ta = ({ value, onChange, ...p }) => <textarea className="ta" value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...p} />;
export const Money = React.forwardRef(function Money({ value, onChange, placeholder = "R$ 0,00", className = "inp", ...p }, ref) {
  const display = value === "" || value == null ? "" : BRL.format(Number(value));
  return <input ref={ref} className={className} inputMode="numeric" value={display} placeholder={placeholder} {...p}
    onChange={(e) => { const d = e.target.value.replace(/\D/g, ""); onChange(d ? Number(d) / 100 : ""); }} />;
});
export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => { const h = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h"><h2 className="serif">{title}</h2><button className="ib" onClick={onClose} aria-label="Fechar"><X size={18} /></button></div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}
export const Prog = ({ value, color = "var(--ocean)" }) => <div className="prog"><div style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} /></div>;
export const Empty = ({ icon: I = Info, title, text, children }) => (
  <div className="empty"><div className="ic"><I size={26} /></div><h3 className="serif">{title}</h3><p className="muted" style={{ margin: "0 0 18px" }}>{text}</p><div className="row" style={{ justifyContent: "center" }}>{children}</div></div>
);
export const ChartEmpty = ({ text }) => <div style={{ height: 220, display: "grid", placeItems: "center", textAlign: "center" }} className="muted"><div><BarChart3 size={22} style={{ opacity: 0.5 }} /><div style={{ fontSize: 13, marginTop: 6, maxWidth: 260 }}>{text}</div></div></div>;
export const tipStyle = { borderRadius: 10, border: "1px solid #E3EBEE", fontSize: 12.5, fontFamily: "Figtree, sans-serif" };
export const Toggle = ({ checked, onChange, label }) => <label className="pill-tog"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
