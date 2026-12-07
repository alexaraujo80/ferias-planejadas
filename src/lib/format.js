// Utilitários de formatação e datas, compartilhados pelo app e pelo módulo Organizador.
export const pad = (n) => String(n).padStart(2, "0");
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100; // arredondamento explícito: 2 casas, meio para cima
export const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
export const sum = (arr, f) => r2(arr.reduce((a, x) => a + (num(f(x)) || 0), 0));
export const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (n) => BRL.format(r2(n));
export const brlPlain = (n) => r2(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fpct = (n) => `${(Math.round((n || 0) * 10) / 10).toLocaleString("pt-BR")}%`;
export const pct = (a, b) => (b ? (a / b) * 100 : 0);
export const fdate = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const dayNum = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
export const fromDayNum = (n) => { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (iso, n) => fromDayNum(dayNum(iso) + n);
export const diffDays = (a, b) => dayNum(b) - dayNum(a);
