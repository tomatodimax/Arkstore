import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { admin, displayDate, money, today } from './api';
import { useAccess } from './admin';
import { CreateButton, fields, lotLabel, options, ProductEditor, Result, uid, VariantEditor } from './management';
import { ActionForm, Badge, Check, Field, Heading, Modal, Notice, SearchBox, Select, Table, useLoad } from './ui';

const labels = {
  sale:{ plural:'Ventas', single:'Venta', path:'/admin/ventas', party:'Cliente', create:'Nueva venta' },
  purchase:{ plural:'Compras', single:'Compra', path:'/admin/compras', party:'Proveedor', create:'Nueva compra' },
};
const termsNames = { cash:'Contado', credit:'Crédito directo', cod:'Contra entrega' };

export function ContactEditor({ row = {}, kind, done }) {
  return <ActionForm submit={async (data) => {
    await admin(kind+'.save',{ ...fields(data),id:row.id,active:data.has('active') });
    done();
  }}>
    <Field label="Nombre" name="name" defaultValue={row.name} required />
    <Field label="Teléfono" name="phone" type="tel" defaultValue={row.phone} />
    <Field label="Dirección" name="address" defaultValue={row.address} />
    <Field label="Observaciones"><textarea name="notes" defaultValue={row.notes} /></Field>
    <Check name="active" defaultChecked={row.active ?? true}>Activo</Check>
  </ActionForm>;
}

export function Contacts({ kind }) {
  const can = useAccess();
  const customer = kind === 'customer';
  const permission = customer ? 'customers' : 'suppliers';
  const documentKind = customer ? 'sale' : 'purchase';
  const state = useLoad(() => admin(kind+'.list'),[kind]);
  const [query,setQuery] = useState('');
  const [edit,setEdit] = useState(null);
  const [detail,setDetail] = useState(null);
  return <><Heading title={customer ? 'Clientes' : 'Proveedores'} actions={can(permission+'.edit') &&
    <CreateButton onClick={() => setEdit({})}>{customer ? 'Nuevo cliente' : 'Nuevo proveedor'}</CreateButton>} />
    <section className="panel content">
      <SearchBox value={query} onChange={setQuery} placeholder="Buscar por nombre o teléfono…" />
      <Result state={state}>{(rows) => <Table rows={rows.filter((row) => [row.name,row.phone].join(' ').toLowerCase().includes(query.toLowerCase()))}
        columns={[
          ['Nombre',row => <button className="text-link" onClick={() => setDetail(row)}>{row.name}</button>],
          ['Teléfono',row => row.phone || '—'],['Saldo',row => money(row.balance)],['Estado',row => row.active ? 'Activo' : 'Inactivo'],
          ['Acciones',row => can(permission+'.edit') && <button className="text-link" onClick={() => setEdit(row)}>Editar</button>],
        ]} />}</Result>
    </section>
    {edit && <Modal title={customer ? 'Cliente' : 'Proveedor'} close={() => setEdit(null)}>
      <ContactEditor row={edit} kind={kind} done={() => { setEdit(null);state.refresh(); }} />
    </Modal>}
    {detail && <Modal title={detail.name} close={() => setDetail(null)} wide>
      <div className="content"><dl className="facts">
        <div><dt>Teléfono</dt><dd>{detail.phone || '—'}</dd></div><div><dt>Dirección</dt><dd>{detail.address || '—'}</dd></div>
        <div><dt>Saldo</dt><dd>{money(detail.balance)}</dd></div><div><dt>Observaciones</dt><dd>{detail.notes || '—'}</dd></div>
      </dl>{can((customer ? 'sales' : 'purchases')+'.view') && <ContactDocuments contact={detail.id} kind={documentKind} />}</div>
    </Modal>}
  </>;
}

function ContactDocuments({ contact, kind }) {
  const state = useLoad(() => admin(kind+'.list'),[kind]);
  const [active,setActive] = useState(null);
  return <Result state={state}>{(rows) => <>
    <h3>{labels[kind].plural}</h3>
    <Table rows={rows.filter((row) => row.contact_id === contact)} columns={[
      ['Número',row => <button className="text-link" onClick={() => setActive(row)}>#{row.number}</button>],
      ['Fecha',row => displayDate(row.date)],['Total',row => money(row.total)],['Saldo',row => row.reversed_at ? 'Anulada' : money(row.balance)],
    ]} />{active && <DocumentDetail row={active} />}
  </>}</Result>;
}

export function Documents({ kind }) {
  const can = useAccess();
  const config = labels[kind];
  const state = useLoad(() => admin(kind+'.list'),[kind]);
  const [query,setQuery] = useState('');
  const [detail,setDetail] = useState(null);
  const [reverse,setReverse] = useState(false);
  const [notice,setNotice] = useState('');
  const location = useLocation();
  return <><Heading title={config.plural} actions={can((kind === 'sale' ? 'sales' : 'purchases')+'.create') &&
    <Link to={config.path+'/nueva'} className="button primary"><Plus size={18} />{config.create}</Link>} />
    <Notice>{notice || location.state?.notice}</Notice>
    <section className="panel content"><SearchBox value={query} onChange={setQuery} placeholder="Buscar número o contacto…" />
      <Result state={state}>{(rows) => <Table rows={rows.filter((row) => [row.number,row.contact,row.invoice].join(' ').toLowerCase().includes(query.toLowerCase()))}
        columns={[
          ['Número',row => <button className="text-link" onClick={() => {setDetail(row);setReverse(false);}}>#{row.number}</button>],
          ['Fecha',row => displayDate(row.date)],[config.party,row => row.contact || 'Cliente genérico'],
          ['Tipo',row => termsNames[row.terms]],['Total',row => money(row.total)],['Saldo',row => money(row.balance ?? 0)],
          ['Estado',row => <Badge tone={row.reversed_at ? '' : 'green'}>{row.reversed_at ? 'Anulada' : 'Confirmada'}</Badge>],
        ]} />}</Result>
    </section>
    {detail && <Modal title={config.single+' #'+detail.number} close={() => setDetail(null)} wide>
      <DocumentDetail row={detail} />
      {can('documents.reverse') && !detail.reversed_at &&
        (reverse ? <ActionForm label="Confirmar anulación" submit={async (data) => {
          await admin('document.reverse',{ id:detail.id,reason:data.get('reason') });
          setDetail(null);state.refresh();setNotice('Operación anulada. Se conservaron el documento y su historial.');
        }}>
          <Notice>Esta acción revierte el inventario y los pagos registrados en el sistema.</Notice>
          <Field label="Motivo de anulación" name="reason" minLength={3} required />
        </ActionForm> : <button className="button danger" onClick={() => setReverse(true)}>Anular operación</button>)}
    </Modal>}
  </>;
}

function DocumentDetail({ row }) {
  const costs = row.items.every((item) => item.unit_cost !== undefined);
  const cost = row.items.reduce((sum,item) => sum + (item.unit_cost || 0)*item.quantity,0);
  const expenses = row.expenses.reduce((sum,expense) => sum + expense.amount,0);
  const tax = row.total*row.tax_rate/100;
  return <div className="content">
    <dl className="facts"><div><dt>Total</dt><dd>{money(row.total)}</dd></div><div><dt>Saldo</dt><dd>{money(row.balance ?? 0)}</dd></div>
      <div><dt>Fecha</dt><dd>{displayDate(row.date)}</dd></div><div><dt>Vencimiento</dt><dd>{displayDate(row.due) || '—'}</dd></div>
      {row.invoice && <div><dt>Factura</dt><dd>{row.invoice}</dd></div>}
      {row.kind === 'sale' && costs && <div><dt>Ganancia estimada</dt><dd>{money(row.total-cost-expenses-tax)}</dd></div>}
    </dl>
    {row.notes && <p>{row.notes}</p>}
    <h3>Productos</h3><Table rows={row.items} columns={[
      ['Producto',item => item.name],['Lote',item => item.lot_id.slice(0,8)],['Unidades',item => item.quantity],
      ...(costs ? [['Costo unitario',item => money(item.unit_cost)]] : []),
      ...(row.kind === 'sale' ? [['Precio listado',item => money(item.listed_price)],['Precio cobrado',item => money(item.unit_price)]] : []),
    ]} />
    <h3>Pagos y abonos</h3><Table rows={row.payments} columns={[
      ['Fecha',item => displayDate(item.date)],['Método',item => item.method],['Monto',item => money(item.amount)],
      ['Estado',item => item.reversed_at ? 'Revertido' : 'Aplicado'],
    ]} />
    {row.installments.length > 0 && <><h3>Cuotas acordadas</h3><Table rows={row.installments} columns={[
      ['Vencimiento',item => displayDate(item.due)],['Monto',item => money(item.amount)],
    ]} /></>}
    {row.expenses.length > 0 && <><h3>Gastos</h3><Table rows={row.expenses} columns={[
      ['Concepto',item => item.category],['Monto',item => money(item.amount)],
    ]} /></>}
  </div>;
}

const emptyLine = () => ({ key:uid(), variant_id:'', lot_id:'', quantity:1, unit_cost:'', unit_price:'' });

export function DocumentCreate({ kind }) {
  const config = labels[kind];
  const location = useLocation();
  const order = kind === 'sale' ? location.state?.order : null;
  const state = useLoad(() => admin(kind+'.options'),[kind]);
  return <>
    <Heading title={order ? 'Confirmar pedido #' + order.number : config.create} back={order ? '/admin/pedidos' : config.path} />
    <Result state={state.data ? { ...state, loading:false } : state}>{(data) => <DocumentForm key={kind+':'+(order?.id || '')} kind={kind} order={order} data={data} refresh={state.refresh} />}</Result>
  </>;
}

function useRows(initial) {
  const [rows,setRows] = useState(initial);
  return [rows, (key,change) => setRows((previous) => previous.map((row) => row.key === key ? { ...row,...change } : row)),
    (row) => setRows((previous) => [...previous,row]), (key) => setRows((previous) => previous.filter((row) => row.key !== key))];
}

function DocumentForm({ kind, order, data, refresh }) {
  const can = useAccess();
  const navigate = useNavigate();
  const sale = kind === 'sale';
  const config = labels[kind];
  const [id] = useState(uid);
  const [lines,changeLine,addLine,removeLine] = useRows(() => order ?
    order.items.map((item) => ({ ...emptyLine(), variant_id:item.variant_id, quantity:item.quantity, unit_price:item.price })) : [emptyLine()]);
  const [expenses,changeExpense,addExpense,removeExpense] = useRows([]);
  const [payments,changePayment,addPayment,removePayment] = useRows([]);
  const [installments,changeInstallment,addInstallment,removeInstallment] = useRows([]);
  const [terms,setTerms] = useState('cash');
  const [shipping,setShipping] = useState(0);
  const [discount,setDiscount] = useState(0);
  const [modal,setModal] = useState('');
  const inventoryState = useLoad(() => !sale && can('inventory.view') && can('inventory.edit') ? admin('inventory') : Promise.resolve(null),[kind]);
  const subtotal = lines.reduce((sum,row) => sum + Math.round(Number(row[sale ? 'unit_price' : 'unit_cost'])*row.quantity*100)/100,0);
  const supplierExpenses = expenses.filter((row) => row.supplier_billed).reduce((sum,row) => sum + Number(row.amount),0);
  const total = Math.round((subtotal + Number(shipping) - Number(discount) + (sale ? 0 : supplierExpenses))*100)/100;
  const paid = payments.reduce((sum,row) => sum + Number(row.amount),0);
  const balance = Math.round((total-paid)*100)/100;
  const close = () => setModal('');
  const updated = () => { close();refresh();inventoryState.refresh(); };
  function confirm(input) {
    const record = { ...fields(input), id, terms, order_id:order?.id ?? null, discount,shipping,
      contact_id:input.get('contact_id') || null,due:input.get('due') || null,
      items:lines.map(({ key, ...row }) => row),expenses,payments:payments.map((row) => ({ ...row,id:row.key })),
      installments:terms === 'credit' && sale ? installments : [] };
    return admin(kind+'.confirm',record).then(() => {
      navigate(order ? '/admin/pedidos' : config.path,{ state:{ notice:config.single + ' confirmada.' } });
    });
  }
  return <>
    {order && <Notice>{order.name} · {order.phone}{order.address ? ' · '+order.address : ''}{order.notes ? ' · '+order.notes : ''}</Notice>}
    <div className="panel content">
      <ActionForm label={sale ? 'Confirmar venta' : 'Confirmar compra'} submit={confirm}>
        <div className="form-grid">
          <Select label={config.party} name="contact_id" options={options(data.contacts,(row) => row.name + (row.phone ? ' · '+row.phone : ''))}
            blank={!sale || terms === 'credit' || order ? 'Selecciona un contacto' : 'Cliente genérico'} required={!sale || terms === 'credit' || Boolean(order)} />
          <Field label="Fecha" type="date" name="date" defaultValue={today()} required />
          <Select label="Condición" options={Object.entries(termsNames).filter(([value]) => sale || value !== 'cod').map(([value,label]) => ({ value,label }))}
            value={terms} onChange={(event) => setTerms(event.target.value)} />
          {terms !== 'cash' && <Field label="Vencimiento general" type="date" name="due" />}
          <Field name="invoice" label="Referencia de factura" />
        </div>
        {can(sale ? 'customers.edit' : 'suppliers.edit') && <button type="button" className="text-link" onClick={() => setModal('Contacto')}><Plus size={16} /> Nuevo {config.party.toLowerCase()}</button>}
        <fieldset><legend>Productos</legend>
          {lines.map((row) => <div className="entry-row" key={row.key}>
            <Select label="Variante" options={options(data.variants,(variant) => variant.name + ' · '+variant.color+' · '+variant.sku)}
              blank="Selecciona variante" value={row.variant_id} disabled={Boolean(order)} required onChange={(event) => {
                const variant = data.variants.find((item) => item.id === event.target.value);
                changeLine(row.key,{ variant_id:event.target.value,lot_id:'',unit_price:variant?.promotion ?? variant?.price ?? '' });
              }} />
            {sale && <Select label="Entrada exacta" options={options(data.lots.filter((lot) => lot.variant_id === row.variant_id),
              (lot) => lotLabel(lot,data.variants.find((variant) => lot.variant_id === variant.id)))}
              blank="Selecciona lote" value={row.lot_id} required onChange={(event) => changeLine(row.key,{lot_id:event.target.value})} />}
            <Field label="Cantidad" type="number" min="1" value={row.quantity} required
              onChange={(event) => changeLine(row.key,{quantity:event.target.value})} />
            <Field label={sale ? 'Precio unitario (Q)' : 'Costo unitario (Q)'} type="number" step={sale ? '.01' : '.0001'} min={sale ? '.01' : '0'} required
              value={row[sale ? 'unit_price' : 'unit_cost']} onChange={(event) => changeLine(row.key,{[sale ? 'unit_price' : 'unit_cost']:event.target.value})} />
            <button type="button" className="icon-button" aria-label="Quitar renglón" disabled={lines.length < 2} onClick={() => removeLine(row.key)}><Trash2 size={17} /></button>
          </div>)}
          <div className="actions">
            {!order && <button type="button" className="button" onClick={() => addLine(emptyLine())}><Plus size={16} /> Renglón</button>}
            {order && order.items.map((item) => <button type="button" key={item.variant_id} className="button"
              onClick={() => addLine({ ...emptyLine(), variant_id:item.variant_id,unit_price:item.price })}><Plus size={16} /> Otra entrada de {item.name}</button>)}
            {inventoryState.data && <><button type="button" className="button" onClick={() => setModal('Producto')}>Nuevo producto</button>
              <button type="button" className="button" onClick={() => setModal('Variante')}>Nueva variante</button></>}
          </div>
        </fieldset>
        <div className="form-grid">
          <Field label="Descuento (Q)" type="number" min="0" step=".01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
          {sale && <Field label="Envío cobrado al cliente (Q)" type="number" min="0" step=".01" value={shipping} onChange={(event) => setShipping(event.target.value)} />}
        </div>
        <fieldset><legend>Gastos de la operación</legend>
          {expenses.map((row) => <div className="entry-row" key={row.key}>
            <Select label="Concepto" options={data.expenses} blank="Selecciona" value={row.category} required
              onChange={(event) => changeExpense(row.key,{category:event.target.value})} />
            <Field label="Monto (Q)" type="number" min=".01" step=".01" value={row.amount} required
              onChange={(event) => changeExpense(row.key,{amount:event.target.value})} />
            {!sale && <Check checked={Boolean(row.supplier_billed)}
              onChange={(event) => changeExpense(row.key,{supplier_billed:event.target.checked})}>Facturado por el proveedor</Check>}
            <button type="button" className="icon-button" aria-label="Quitar gasto" onClick={() => removeExpense(row.key)}><Trash2 size={17} /></button>
          </div>)}
          <button type="button" className="button" onClick={() => addExpense({key:uid(),category:'',amount:''})}><Plus size={16} /> Agregar gasto</button>
        </fieldset>
        <fieldset><legend>Pagos iniciales</legend>
          {payments.map((row) => <div className="entry-row" key={row.key}>
            <Select label="Método" options={data.methods} blank="Selecciona" value={row.method} required
              onChange={(event) => changePayment(row.key,{method:event.target.value})} />
            <Field label="Monto (Q)" type="number" min=".01" step=".01" value={row.amount} required
              onChange={(event) => changePayment(row.key,{amount:event.target.value})} />
            <button type="button" className="icon-button" aria-label="Quitar pago" onClick={() => removePayment(row.key)}><Trash2 size={17} /></button>
          </div>)}
          <button type="button" className="button" onClick={() => addPayment({key:uid(),method:'',amount:balance > 0 ? balance : ''})}><Plus size={16} /> Agregar pago</button>
        </fieldset>
        {sale && terms === 'credit' && <fieldset><legend>Cuotas del crédito directo</legend>
          {installments.map((row) => <div className="entry-row" key={row.key}>
            <Field label="Vencimiento" type="date" value={row.due} required onChange={(event) => changeInstallment(row.key,{due:event.target.value})} />
            <Field label="Monto (Q)" type="number" min=".01" step=".01" value={row.amount} required
              onChange={(event) => changeInstallment(row.key,{amount:event.target.value})} />
            <button type="button" className="icon-button" aria-label="Quitar cuota" onClick={() => removeInstallment(row.key)}><Trash2 size={17} /></button>
          </div>)}
          <button type="button" className="button" onClick={() => addInstallment({key:uid(),due:'',amount:''})}><Plus size={16} /> Agregar cuota</button>
        </fieldset>}
        <Field label="Observaciones"><textarea name="notes" defaultValue={order?.notes} /></Field>
        <dl className="facts"><div><dt>Total</dt><dd>{money(total)}</dd></div><div><dt>Pagado</dt><dd>{money(paid)}</dd></div>
          <div><dt>Saldo</dt><dd>{money(balance)}</dd></div></dl>
      </ActionForm>
    </div>
    {modal && <Modal title={'Nuevo: '+modal.toLowerCase()} close={close} wide>
      {modal === 'Contacto' && <ContactEditor kind={sale ? 'customer' : 'supplier'} done={updated} />}
      {modal === 'Producto' && <ProductEditor categories={inventoryState.data.categories} done={updated} />}
      {modal === 'Variante' && <VariantEditor products={inventoryState.data.products} done={updated} />}
    </Modal>}
  </>;
}

export function Accounts({ kind }) {
  const can = useAccess();
  const sale = kind === 'sale';
  const action = sale ? 'receivables' : 'payables';
  const state = useLoad(() => admin(action),[kind]);
  const [filter,setFilter] = useState('Todas');
  const [query,setQuery] = useState('');
  const [detail,setDetail] = useState(null);
  const [payment,setPayment] = useState(null);
  const methods = useLoad(() => can(action+'.pay') ? admin('payment.methods') : [],[kind]);
  const label = (row) => row.balance === 0 ? 'Liquidada' : row.balance < row.total ? 'Parcial' : 'Pendiente';
  const overdue = (row) => row.balance > 0 && ((row.due && row.due < today()) ||
    row.installments.filter((entry) => entry.due < today()).reduce((sum,entry) => sum + entry.amount,0) >
    row.payments.filter((entry) => !entry.reversed_at).reduce((sum,entry) => sum + entry.amount,0) -
    (row.total - row.installments.reduce((sum,entry) => sum+entry.amount,0)));
  return <><Heading title={sale ? 'Cuentas por cobrar' : 'Cuentas por pagar'} />
    <Result state={state}>{(rows) => <>
      <div className="panel content"><div className="row between wrap"><h2>Saldo pendiente</h2>
        <strong className="price">{money(rows.reduce((sum,row) => sum+row.balance,0))}</strong></div></div>
      <section className="panel content"><div className="row wrap">
        <SearchBox value={query} onChange={setQuery} placeholder="Buscar contacto o número…" />
        <Select label="Estado" options={['Todas','Pendiente','Parcial','Liquidada','Vencida']} value={filter} onChange={(event) => setFilter(event.target.value)} />
      </div>
        <Table rows={rows.filter((row) => [row.number,row.contact].join(' ').toLowerCase().includes(query.toLowerCase())
          && (filter === 'Todas' || filter === label(row) || filter === 'Vencida' && overdue(row)))}
          columns={[
            ['Documento',row => <button className="text-link" onClick={() => setDetail(row)}>#{row.number}</button>],
            [labels[kind].party,row => row.contact || (row.terms === 'cod' ? 'Contra entrega' : '—')],
            ['Saldo',row => money(row.balance)],['Vencimiento',row => displayDate(row.due) || '—'],
            ['Estado',row => <div className="actions"><Badge tone={row.balance === 0 ? 'green' : 'amber'}>{label(row)}</Badge>
              {overdue(row) && <Badge tone="red">Vencida</Badge>}</div>],
            ['Acción',row => row.balance > 0 && can(action+'.pay') &&
              <button className="text-link" onClick={() => setPayment({ row,id:uid() })}>Registrar abono</button>],
          ]} />
      </section></>}</Result>
    {detail && <Modal title={labels[kind].single+' #'+detail.number} wide close={() => setDetail(null)}><DocumentDetail row={detail} /></Modal>}
    {payment && <Modal title={'Abono a #'+payment.row.number} close={() => setPayment(null)}>
      <Result state={methods}>{(values) => <ActionForm label="Registrar abono" submit={async (data) => {
        await admin('payment.add',{ id:payment.row.id,payment:{ ...fields(data),id:payment.id } });
        setPayment(null);state.refresh();
      }}>
        <Notice>Saldo pendiente {money(payment.row.balance)}</Notice>
        <Select label="Método" name="method" options={values} required />
        <Field label="Monto (Q)" name="amount" type="number" min=".01" max={payment.row.balance} step=".01" required />
      </ActionForm>}</Result>
    </Modal>}
  </>;
}

const transitions = {
  Pendiente:['En revisión','Cancelado'],'En revisión':['Cancelado'],Confirmado:['En preparación'],'En preparación':['Enviado'],Enviado:['Completado'],
};

export function Orders() {
  const can = useAccess();
  const location = useLocation();
  const state = useLoad(() => admin('orders'));
  const [filter,setFilter] = useState('Todos');
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState(null);
  return <><Heading title="Pedidos" subtitle="Solicitudes web y seguimiento de entregas." /><Notice>{location.state?.notice}</Notice>
    <Result state={state}>{(rows) => {
      const row = rows.find((item) => item.id === selected);
      return <>
        <section className="panel content"><div className="row wrap">
          <SearchBox value={query} onChange={setQuery} placeholder="Buscar número, nombre o teléfono…" />
          <Select label="Estado" options={['Todos','Pendiente','En revisión','Confirmado','En preparación','Enviado','Completado','Cancelado']}
            value={filter} onChange={(event) => setFilter(event.target.value)} /></div>
          <Table rows={rows.filter((item) => (filter === 'Todos' || item.status === filter) &&
            [item.number,item.name,item.phone].join(' ').toLowerCase().includes(query.toLowerCase()))} columns={[
            ['Número',item => <button className="text-link" onClick={() => setSelected(item.id)}>#{item.number}</button>],
            ['Cliente',item => item.name],['Fecha',item => displayDate(item.created_at)],['Total',item => money(item.total)],
            ['Estado',item => <Badge tone={item.status === 'Pendiente' ? 'amber' : 'blue'}>{item.status}</Badge>],
          ]} />
        </section>
        {row && <Modal title={'Pedido #'+row.number} close={() => setSelected(null)} wide>
          <div className="content"><dl className="facts">
            <div><dt>Cliente</dt><dd>{row.name}</dd></div><div><dt>Teléfono</dt><dd>{row.phone}</dd></div>
            <div><dt>Dirección</dt><dd>{row.address || '—'}</dd></div><div><dt>Total estimado</dt><dd>{money(row.total)}</dd></div>
          </dl>{row.notes && <p>{row.notes}</p>}
            <Table rows={row.items} columns={[[ 'Producto',item => item.name ],['Cantidad',item => item.quantity],['Precio',item => money(item.price)]]} />
            <h3>Historial</h3>
            <Table rows={row.history || []} columns={[[ 'Fecha',item => displayDate(item.created_at) ],['Movimiento',item => item.action]]} />
            {can('orders.edit') && can('sales.create') && ['Pendiente','En revisión'].includes(row.status) &&
              <Link className="button primary" to="/admin/ventas/nueva" state={{ order:row }}>Preparar venta <ArrowRight size={16} /></Link>}
            {can('orders.edit') && transitions[row.status] && <ActionForm label="Actualizar estado" submit={async (data) => {
              await admin('order.status',{ id:row.id,status:data.get('status') });state.refresh();
            }}>
              <Select label="Siguiente estado" name="status" options={transitions[row.status]} required />
            </ActionForm>}
          </div>
        </Modal>}
      </>;
    }}</Result>
  </>;
}
