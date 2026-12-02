import React, { useEffect, useState } from 'react';
import { ArrowLeft, Box, CircleAlert, LoaderCircle, PackageOpen, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export function useLoad(load, deps = []) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    setState((previous) => ({ ...previous, loading: true, error: undefined }));
    Promise.resolve().then(load).then(
      (data) => active && setState({ data }),
      (error) => active && setState({ error: error.message }),
    );
    return () => { active = false; };
  }, [...deps, revision]);
  return { ...state, refresh: () => setRevision((value) => value + 1) };
}

export function Notice({ children, error = false }) {
  if (!children) return null;
  return <div className={'notice ' + (error ? 'notice-error' : '')} role={error ? 'alert' : 'status'}>
    <CircleAlert size={17} />{children}
  </div>;
}

export function Busy() {
  return <div className="empty"><LoaderCircle className="animate-spin" size={24} /> Cargando…</div>;
}

export function Empty({ children = 'Todavía no hay registros.' }) {
  return <div className="empty"><PackageOpen size={30} strokeWidth={1.5} />{children}</div>;
}

export function Brand({ name = 'ARK Store', logo, to = '/' }) {
  return <Link className="brand" to={to}>
    <span className="brand-icon">{logo ? <img src={logo} alt="" /> : <Box size={22} />}</span>
    <span>{name}</span>
  </Link>;
}

export function Heading({ title, subtitle, actions, back }) {
  return <div className="page-heading">
    <div>{back && <Link to={back} className="back"><ArrowLeft size={16} /> Volver</Link>}
      <h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="actions">{actions}</div>}
  </div>;
}

export function SearchBox({ value, onChange, placeholder = 'Buscar…' }) {
  return <label className="searchbox"><Search size={18} /><input type="search" aria-label={placeholder}
    value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>;
}

export function Field({ label, children, ...props }) {
  return <label className="field"><span>{label}</span>{children ?? <input {...props} />}</label>;
}

export function Select({ label, options = [], blank, ...props }) {
  return <Field label={label}><select {...props}>{blank && <option value="">{blank}</option>}
    {options.map((item) => typeof item === 'string' ? <option key={item}>{item}</option>
      : <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field>;
}

export function Check({ children, ...props }) {
  return <label className="check"><input type="checkbox" {...props} />{children}</label>;
}

export function Modal({ title, close, children, wide }) {
  const dialog = React.useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return <dialog ref={dialog} className={wide ? 'wide' : ''} onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="modal-heading"><h2>{title}</h2>
      <button type="button" className="icon-button" aria-label="Cerrar" onClick={close}><X size={20} /></button></div>
    {children}
  </dialog>;
}

export function ActionForm({ submit, children, label = 'Guardar', className = '' }) {
  const [status, setStatus] = useState({});
  async function run(event) {
    event.preventDefault();
    if (status.pending) return;
    const form = event.currentTarget;
    setStatus({ pending: true });
    try {
      await submit(new FormData(form), form);
      setStatus({});
    } catch (error) {
      setStatus({ error: error.message });
    }
  }
  return <form onSubmit={run} className={'form ' + className}>
    {children}<Notice error>{status.error}</Notice>
    <div className="form-actions"><button className="button primary" disabled={status.pending}>
      {status.pending ? 'Guardando…' : label}</button></div>
  </form>;
}

export function Table({ columns, rows, empty }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return <div className="table-wrap"><table><thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row.id ?? index}>{columns.map(([label, render]) =>
      <td key={label}>{render(row)}</td>)}</tr>)}</tbody></table></div>;
}

export function Badge({ children, tone = '' }) {
  return <span className={'badge ' + tone}>{children}</span>;
}
