import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Banknote, Boxes, ChartNoAxesCombined, CircleDollarSign, ClipboardList, LayoutDashboard, LogOut, Menu, PackageCheck, Plus, Receipt, Settings, Shield, Store as StoreIcon, Truck, UserRound, Users, X } from 'lucide-react';
import { admin, money, supabase } from './api';
import { ActionForm, Brand, Busy, Empty, Field, Heading, Notice, Table, useLoad } from './ui';
import { Accounts, Contacts, Documents, DocumentCreate, Orders } from './operations';
import { Expenses, Inventory, SettingsPage, Staff, Warranties } from './management';

export const Access = createContext(() => false);
export const useAccess = () => useContext(Access);

const groups = [
  ['General', [['','Dashboard','dashboard.view',LayoutDashboard],['pedidos','Pedidos','orders.view',ClipboardList],['inventario','Inventario','inventory.view',Boxes]]],
  ['Operaciones', [['ventas','Ventas','sales.view',ArrowUpRight],['compras','Compras','purchases.view',ArrowDownLeft],
    ['clientes','Clientes','customers.view',UserRound],['proveedores','Proveedores','suppliers.view',Truck],
    ['garantias','Garantías','warranties.view',PackageCheck]]],
  ['Finanzas', [['cobrar','Por cobrar','receivables.view',Banknote],['pagar','Por pagar','payables.view',CircleDollarSign],
    ['gastos','Gastos','expenses.view',Receipt]]],
  ['Administración', [['configuracion','Configuración','settings.view',Settings],['usuarios','Usuarios','staff.manage',Users]]],
];
export const permissions = [
  ...groups.flatMap(([, items]) => items.map(([,label,code]) => [code,'Ver ' + label.toLowerCase()])),
  ['dashboard.financial','Ver costos y resultados del dashboard'],['inventory.edit','Editar productos y variantes'],['inventory.adjust','Ajustar existencias'],['inventory.cost','Ver costos de lotes'],
  ['sales.create','Confirmar ventas'],['purchases.create','Confirmar compras'],['orders.edit','Atender y convertir pedidos'],
  ['customers.edit','Editar clientes'],['suppliers.edit','Editar proveedores'],['receivables.pay','Registrar cobros'],
  ['payables.pay','Registrar pagos'],['expenses.edit','Registrar y configurar gastos'],['warranties.edit','Registrar garantías'],
  ['settings.edit','Editar configuración'],['documents.reverse','Anular documentos'],
];

function Login() {
  return <main className="login-page"><div className="login-panel panel">
    <Brand /><div className="login-icon"><Shield size={26} /></div>
    <h1>Acceso al panel</h1><p>Ingresa con la cuenta que te asignó el administrador.</p>
    {!supabase ? <Notice>Configura la URL y la clave pública de Supabase para iniciar sesión.</Notice> :
      <ActionForm label="Iniciar sesión" submit={async (data) => {
        const { error } = await supabase.auth.signInWithPassword({ email:data.get('email'),password:data.get('password') });
        if (error) throw new Error('Revisa el correo y la contraseña de tu cuenta.');
      }}>
        <Field label="Correo electrónico" name="email" type="email" autoComplete="username" required />
        <Field label="Contraseña" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>}
    <Link className="text-link" to="/">Volver a la tienda <ArrowRight size={16} /></Link>
  </div></main>;
}

export default function Admin() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    const { data } = supabase.auth.onAuthStateChange((_event,value) => setSession(value));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <Busy />;
  if (!session) return <Login />;
  return <Workspace key={session.user.id} session={session} />;
}

function Workspace({ session }) {
  const access = useLoad(() => admin('session'), [session.access_token]);
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  useEffect(() => setMenu(false), [location.pathname]);
  if (access.loading) return <Busy />;
  if (access.error) return <main className="login-page"><div className="login-panel panel">
    <Brand /><Notice error>{access.error}</Notice><button className="button" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
  </div></main>;
  const can = (code) => access.data.owner || access.data.permissions.includes(code);
  const first = groups.flatMap(([,items]) => items).find((item) => can(item[2]));
  const guard = (code, view) => can(code) ? view : <Empty>Esta sección requiere permiso.</Empty>;
  return <Access.Provider value={can}>
    <div className="admin-shell">
      <aside className={'sidebar ' + (menu ? 'sidebar-open' : '')}>
        <div className="sidebar-top"><Brand to="/admin" /><button className="icon-button mobile" onClick={() => setMenu(false)} aria-label="Cerrar menú"><X size={20} /></button></div>
        <nav aria-label="Panel administrativo">{groups.map(([label,items]) => {
          const visible = items.filter((item) => can(item[2]));
          return visible.length > 0 && <div className="nav-group" key={label}><div>{label}</div>
            {visible.map(([path,title,,Icon]) => <NavLink key={path} end={!path} to={'/admin' + (path ? '/' + path : '')}><Icon size={18} />{title}</NavLink>)}
          </div>;
        })}</nav>
        <Link className="sidebar-store" to="/"><StoreIcon size={18} /> Ver tienda <ArrowRight size={15} /></Link>
      </aside>
      <div className="admin-body">
        <header className="admin-header">
          <button className="icon-button mobile" onClick={() => setMenu(!menu)} aria-label="Abrir menú"><Menu size={22} /></button>
          <span className="admin-title">Panel de administración</span>
          <div className="row"><span className="account">{session.user.email}</span>
            <button className="icon-button" aria-label="Cerrar sesión" onClick={() => supabase.auth.signOut()}><LogOut size={18} /></button></div>
        </header>
        <main className="admin-main"><Routes>
          <Route index element={can('dashboard.view') ? <Dashboard /> : <><Heading title="Panel de administración" />
            {first ? <Link className="button primary" to={'/admin/' + first[0]}>{first[1]} <ArrowRight size={18} /></Link> : <Empty>No tienes módulos asignados.</Empty>}</>} />
          <Route path="inventario" element={guard('inventory.view',<Inventory />)} />
          <Route path="pedidos" element={guard('orders.view',<Orders />)} />
          <Route path="ventas" element={guard('sales.view',<Documents kind="sale" />)} />
          <Route path="ventas/nueva" element={guard('sales.create',<DocumentCreate kind="sale" />)} />
          <Route path="compras" element={guard('purchases.view',<Documents kind="purchase" />)} />
          <Route path="compras/nueva" element={guard('purchases.create',<DocumentCreate kind="purchase" />)} />
          <Route path="clientes" element={guard('customers.view',<Contacts kind="customer" />)} />
          <Route path="proveedores" element={guard('suppliers.view',<Contacts kind="supplier" />)} />
          <Route path="cobrar" element={guard('receivables.view',<Accounts kind="sale" />)} />
          <Route path="pagar" element={guard('payables.view',<Accounts kind="purchase" />)} />
          <Route path="gastos" element={guard('expenses.view',<Expenses />)} />
          <Route path="garantias" element={guard('warranties.view',<Warranties />)} />
          <Route path="configuracion" element={guard('settings.view',<SettingsPage />)} />
          <Route path="usuarios" element={guard('staff.manage',<Staff />)} />
          <Route path="*" element={<Empty>Página no disponible.</Empty>} />
        </Routes></main>
      </div>
    </div>
  </Access.Provider>;
}

function Dashboard() {
  const can = useAccess();
  const state = useLoad(() => admin('dashboard'));
  const data = state.data;
  return <>
    <Heading title="Dashboard" subtitle="Resumen operativo de ARK Store." actions={<>
      {can('purchases.create') && <Link className="button" to="/admin/compras/nueva"><Plus size={18} /> Nueva compra</Link>}
      {can('sales.create') && <Link className="button primary" to="/admin/ventas/nueva"><Plus size={18} /> Nueva venta</Link>}
    </>} />
    {state.loading ? <Busy /> : state.error ? <Notice error>{state.error}</Notice> : <>
      <div className="metric-grid">
        {[
          ['Ventas de hoy',data.sales_day,ChartNoAxesCombined],['Ventas de la semana',data.sales_week,ChartNoAxesCombined],
          ['Ventas del mes',data.sales_month,ChartNoAxesCombined],['Ganancia estimada del mes',data.profit,CircleDollarSign],
          ['Compras del mes',data.purchases,Truck],['Cobros del mes',data.collected,Banknote],
          ['Por cobrar',data.receivable,ArrowDownLeft],['Por pagar',data.payable,ArrowUpRight],
          ['Inventario al costo',data.inventory_cost,Boxes],['Inventario a precio de venta',data.inventory_retail,Boxes],
          ['Pedidos por atender',data.orders,ClipboardList,false],
        ].filter(([,value]) => value !== undefined).map(([label,value,Icon,currency]) => <div className="panel metric" key={label}>
          <span><Icon size={18} /></span><p>{label}</p><strong>{currency === false ? value : money(value)}</strong></div>)}
      </div>
      <div className="admin-grid">
        {can('dashboard.financial') && <section className="panel content"><h2>Estado de resultados · mes actual</h2>
          <Table rows={[
            ['Ventas',data.sales_month],['Costo de unidades vendidas',data.cost],['Impuesto estimado',data.tax],
            ...data.expenses.map(({category,amount}) => [category,amount]),
            ['Ganancia estimada',data.profit],['Presupuesto de publicidad',data.ad_budget],
          ]} columns={[[ 'Concepto',row => row[0] ],[ 'Importe',row => money(row[1]) ]]} /></section>}
        <section className="panel content"><h2>Existencias bajas</h2><Table rows={data.low} columns={[
          ['SKU',row => row.sku],['Producto',row => row.name + ' · ' + row.color],['Unidades',row => row.stock],
        ]} empty="No hay variantes por debajo del mínimo." /></section>
        <section className="panel content"><h2>Más vendidos este mes</h2><Table rows={data.top} columns={[
          ['Producto',row => row.name],['Unidades',row => row.units],
        ]} empty="Todavía no hay ventas este mes." /></section>
        <section className="panel content"><h2>Movimientos recientes</h2><Table rows={data.recent} columns={[
          ['SKU',row => row.sku],['Movimiento',row => row.reason],['Unidades',row => row.delta],
        ]} /></section>
      </div>
    </>}
  </>;
}
