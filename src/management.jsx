import React, { useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { admin, displayDate, invoke, money, today, toList, upload } from './api';
import { permissions, useAccess } from './admin';
import { ActionForm, Badge, Busy, Check, Field, Heading, Modal, Notice, SearchBox, Select, Table, useLoad } from './ui';

export const options = (rows, label = (row) => row.name) => rows.map((row) => ({ value:row.id, label:label(row) }));
export const fields = (form) => Object.fromEntries(form);
export const uid = () => crypto.randomUUID();

export function Result({ state, children }) {
  return state.loading ? <Busy /> : state.error ? <Notice error>{state.error}</Notice> : children(state.data);
}

export function CreateButton({ children, onClick }) {
  return <button className="button primary" onClick={onClick}><Plus size={18} />{children}</button>;
}

export function UploadField({ label, name, value = [], video = false }) {
  const [links,setLinks] = useState(value.join('\n'));
  const [status,setStatus] = useState({});
  return <div>
    <Field label={label}><textarea name={name} value={links} onChange={(event) => setLinks(event.target.value)}
      placeholder="Una URL por línea" rows={2} /></Field>
    <label className="upload"><Upload size={16} />{status.loading ? 'Subiendo…' : 'Subir archivos'}
      <input type="file" multiple accept={video ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/avif'}
        disabled={status.loading} onChange={async (event) => {
          const files = [...event.target.files];
          event.target.value = '';
          setStatus({ loading:true });
          try {
            for (const file of files) {
              const link = await upload(file);
              setLinks((previous) => [...toList(previous),link].join('\n'));
            }
            setStatus({});
          } catch (error) { setStatus({ error:error.message }); }
        }} /></label>
    <Notice error>{status.error}</Notice>
  </div>;
}

export function ProductEditor({ row = {}, categories, done }) {
  return <ActionForm submit={async (data) => {
    await admin('product.save', { ...fields(data), id:row.id, category_id:data.get('category_id') || null,
      active:data.has('active'),published:data.has('published'),featured:data.has('featured') });
    done();
  }}>
    <Field label="Nombre" name="name" defaultValue={row.name} required />
    <Field label="Descripción"><textarea name="description" defaultValue={row.description} /></Field>
    <Select label="Categoría" name="category_id" options={options(categories)} blank="Sin categoría" defaultValue={row.category_id || ''} />
    <div className="actions"><Check name="active" defaultChecked={row.active ?? true}>Activo</Check>
      <Check name="published" defaultChecked={row.published}>Publicado en tienda</Check>
      <Check name="featured" defaultChecked={row.featured}>Destacado</Check></div>
  </ActionForm>;
}

export function VariantEditor({ row = {}, products, done }) {
  return <ActionForm submit={async (data) => {
    await admin('variant.save',{ ...fields(data), id:row.id, promotion:data.get('promotion') || null,
      active:data.has('active'), photos:toList(data.get('photos')),videos:toList(data.get('videos')) });
    done();
  }}>
    <Select label="Producto" name="product_id" options={options(products)} blank="Selecciona el producto"
      defaultValue={row.product_id || ''} required disabled={Boolean(row.id)} />
    {row.id && <input type="hidden" name="product_id" value={row.product_id} />}
    <div className="form-grid"><Field label="SKU" name="sku" defaultValue={row.sku} required />
      <Field label="Color" name="color" defaultValue={row.color} required />
      <Field label="Precio (Q)" name="price" type="number" min=".01" step=".01" defaultValue={row.price} required />
      <Field label="Precio de oferta (Q)" name="promotion" type="number" min=".01" step=".01" defaultValue={row.promotion} />
      <Field label="Existencias mínimas" name="minimum" type="number" min="0" defaultValue={row.minimum ?? 0} required /></div>
    <UploadField label="Fotos del color" name="photos" value={row.photos} />
    <UploadField label="Videos del color" name="videos" value={row.videos} video />
    <Check name="active" defaultChecked={row.active ?? true}>Variante activa</Check>
  </ActionForm>;
}

export function lotLabel(lot, variant) {
  return [variant?.sku, displayDate(lot.created_at), lot.id.slice(0,8), lot.available + ' uds.',
    lot.unit_cost === undefined ? null : money(lot.unit_cost)].filter(Boolean).join(' · ');
}

export function Inventory() {
  const can = useAccess();
  const state = useLoad(() => admin('inventory'));
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('Todas');
  const [modal,setModal] = useState(null);
  const [notice,setNotice] = useState('');
  const close = () => setModal(null);
  const done = () => { close();state.refresh();setNotice('Inventario actualizado.'); };
  return <>
    <Heading title="Inventario" subtitle="Productos, variantes de color y entradas de existencias." actions={<>
      {can('inventory.adjust') && <button className="button" onClick={() => setModal({ type:'Ajustar existencias' })}>Ajustar existencias</button>}
      {can('inventory.edit') && <CreateButton onClick={() => setModal({ type:'Producto' })}>Nuevo producto</CreateButton>}
    </>} /><Notice>{notice}</Notice>
    <Result state={state}>{({ products, categories, variants, lots, movements }) => {
      const rows = variants.map((variant) => ({ ...variant, product:products.find((product) => product.id === variant.product_id) }))
        .filter((row) => [row.product.name,row.sku,row.color].join(' ').toLowerCase().includes(query.trim().toLowerCase())
          && (filter === 'Todas' || filter === 'Agotadas' && row.stock === 0 || filter === 'Stock bajo' && row.stock <= row.minimum));
      const history = modal?.type === 'Historial de variante' && lots.filter((lot) => lot.variant_id === modal.row.id);
      return <>
        <section className="panel content"><div className="row between wrap"><h2>Variantes</h2>
          {can('inventory.edit') && <button className="button" onClick={() => setModal({ type:'Variante' })}><Plus size={17} /> Agregar color</button>}</div>
          <div className="row wrap"><SearchBox value={query} onChange={setQuery} placeholder="Buscar por SKU, nombre o color…" />
            <Select label="Existencias" options={['Todas','Agotadas','Stock bajo']} value={filter} onChange={(event) => setFilter(event.target.value)} /></div>
          <Table rows={rows} columns={[
            ['SKU',row => row.sku],['Producto',row => row.product.name],['Color',row => row.color],
            ['Precio',row => money(row.promotion || row.price)],['Unidades',row => <Badge tone={row.stock <= row.minimum ? 'amber' : 'green'}>{row.stock}</Badge>],
            ['Tienda',row => row.product.published && row.product.active && row.active ? 'Publicado' : 'Oculto'],
            ['Acciones',row => <div className="actions"><button className="text-link" onClick={() => setModal({ type:'Historial de variante',row })}>Historial</button>
              {can('inventory.edit') && <button className="text-link" onClick={() => setModal({ type:'Variante',row })}>Editar</button>}</div>],
          ]} /></section>
        <section className="panel content"><h2>Productos</h2><Table rows={products} columns={[
          ['Nombre',row => row.name],['Categoría',row => categories.find((category) => category.id === row.category_id)?.name || '—'],
          ['Estado',row => row.active ? 'Activo' : 'Inactivo'],
          ['Acciones',row => can('inventory.edit') && <div className="actions">
            <button className="text-link" onClick={() => setModal({ type:'Producto',row })}>Editar</button>
            <button className="text-link" onClick={() => setModal({ type:'Variante',row:{ product_id:row.id } })}>Agregar color</button></div>],
        ]} /></section>
        {modal && <Modal title={modal.type} close={close} wide>
          {modal.type === 'Producto' && <ProductEditor row={modal.row} categories={categories} done={done} />}
          {modal.type === 'Variante' && <VariantEditor row={modal.row} products={products} done={done} />}
          {modal.type === 'Ajustar existencias' && <StockAdjustment lots={lots} variants={variants} done={done} />}
          {history && <div className="content">
            <h3>Entradas de {modal.row.sku}</h3>
            <Table rows={history} columns={[
              ['Lote',row => row.id.slice(0,8)],['Fecha',row => displayDate(row.created_at)],
              ['Inicial',row => row.initial_quantity],['Disponible',row => row.available],
              ...(can('inventory.cost') ? [['Costo unitario',row => money(row.unit_cost)]] : []),
            ]} />
            <h3>Movimientos</h3><Table rows={movements.filter((movement) => history.some((lot) => lot.id === movement.lot_id))}
              columns={[[ 'Fecha',row => displayDate(row.created_at) ],['Motivo',row => row.reason],['Unidades',row => row.delta]]} />
          </div>}
        </Modal>}
      </>;
    }}</Result>
  </>;
}

function StockAdjustment({ lots, variants, done }) {
  const [existing,setExisting] = useState(false);
  return <ActionForm submit={async (data) => {
    await admin('stock.adjust',{ ...fields(data), id:data.get('lot') || null });
    done();
  }}>
    <Check checked={existing} onChange={(event) => setExisting(event.target.checked)}>Ajustar un lote existente</Check>
    {existing ? <Select label="Lote" name="lot" options={options(lots,(lot) => lotLabel(lot,variants.find((item) => item.id === lot.variant_id)))}
      blank="Selecciona un lote" required /> : <>
      <Select label="Variante" name="variant_id" options={options(variants,(row) => row.sku + ' · ' + row.color)} blank="Selecciona una variante" required />
      <Field label="Costo unitario (Q)" type="number" name="unit_cost" min="0" step=".0001" required /></>}
    <Field label={existing ? 'Unidades a sumar o restar' : 'Cantidad de entrada'} type="number" name="quantity" min={existing ? undefined : 1} required />
    <Field label="Motivo" name="reason" minLength={3} required />
  </ActionForm>;
}

function LookupEditor({ row = {}, submit, hasActive = true }) {
  return <ActionForm submit={async (data) => submit({ ...fields(data), id:row.id, active:data.has('active') })}>
    <Field label="Nombre" name="name" defaultValue={row.name} required />
    {hasActive && <Check name="active" defaultChecked={row.active ?? true}>Activo</Check>}
  </ActionForm>;
}

export function SettingsPage() {
  const can = useAccess();
  const state = useLoad(() => admin('settings'));
  const [lookup,setLookup] = useState(null);
  const [notice,setNotice] = useState('');
  const changed = () => { state.refresh();setLookup(null);setNotice('Configuración guardada.'); };
  return <><Heading title="Configuración" subtitle="Datos comerciales, categorías y métodos de pago." /><Notice>{notice}</Notice>
    <Result state={state}>{(data) => <>
      <section className="panel content"><h2>Tienda</h2>{can('settings.edit') ? <ActionForm submit={async (values) => {
        const input = fields(values);
        if (input.logoFile.size) input.logo = await upload(input.logoFile);
        delete input.logoFile;
        await admin('settings.save',input);changed();
      }}>
        <div className="form-grid">
          <Field label="Nombre comercial" name="name" defaultValue={data.name} required />
          <Field label="WhatsApp" name="whatsapp" type="tel" defaultValue={data.whatsapp} pattern="[+]?[0-9]{8,15}" />
          <Field label="Contacto y redes sociales" name="contact" defaultValue={data.contact} />
          <Field label="URL del logotipo" name="logo" type="url" defaultValue={data.logo} />
          <Field label="Archivo de logotipo" name="logoFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif" />
          <Field label="Presupuesto de publicidad (%)" name="advertising_rate" type="number" min="0" max="100" step=".01" defaultValue={data.advertising_rate} required />
          <Field label="Estimación de Pequeño Contribuyente (%)" name="tax_rate" type="number" min="0" max="100" step=".01" defaultValue={data.tax_rate} required />
          <Field label="Moneda" value="GTQ" readOnly /></div>
      </ActionForm> : <p>{data.name} · {data.whatsapp || 'WhatsApp pendiente'} · GTQ</p>}</section>
      <div className="admin-grid">{[['categories','Categorías de producto'],['methods','Métodos de liquidación']].map(([table,title]) =>
        <section className="panel content" key={table}><div className="row between"><h2>{title}</h2>
          {can('settings.edit') && <CreateButton onClick={() => setLookup({ table })}>Agregar</CreateButton>}</div>
          <Table rows={data[table]} columns={[[ 'Nombre',row => row.name ],
            ...(table === 'methods' ? [['Estado',row => row.active ? 'Activo' : 'Inactivo']] : []),
            ['Acciones',row => can('settings.edit') && <button className="text-link" onClick={() => setLookup({ table,row })}>Editar</button>]]} /></section>)}</div>
      {lookup && <Modal title={lookup.table === 'categories' ? 'Categoría de producto' : 'Método de pago'} close={() => setLookup(null)}>
        <LookupEditor row={lookup.row} hasActive={lookup.table === 'methods'} submit={async (value) => {
          await admin('lookup.save',{ ...value,table:lookup.table });changed();
        }} /></Modal>}
    </>}</Result>
  </>;
}

export function Expenses() {
  const can = useAccess();
  const state = useLoad(() => admin('expenses'));
  const [modal,setModal] = useState(null);
  const [notice,setNotice] = useState('');
  const [id,setId] = useState(uid);
  const changed = () => { state.refresh();setModal(null);setNotice('Gastos actualizados.'); };
  return <><Heading title="Gastos" subtitle="Consulta los gastos reales por concepto." actions={can('expenses.edit') &&
    <CreateButton onClick={() => { setId(uid());setModal({ type:'Registrar gasto' }); }}>Registrar gasto</CreateButton>} /><Notice>{notice}</Notice>
    <Result state={state}>{({ entries,categories }) => <>
      <section className="panel content"><h2>Gastos registrados</h2><Table rows={entries} columns={[
        ['Fecha',row => displayDate(row.date)],['Concepto',row => row.category],['Monto',row => money(row.amount)],
        ['Origen',row => row.document_id ? 'Operación' : 'Gasto directo'],['Observaciones',row => row.notes || '—'],
      ]} /></section>
      <section className="panel content"><div className="row between"><h2>Conceptos</h2>
        {can('expenses.edit') && <CreateButton onClick={() => setModal({ type:'Concepto' })}>Agregar concepto</CreateButton>}</div>
        <Table rows={categories} columns={[
          ['Nombre',row => row.name],['Estado',row => row.active ? 'Activo' : 'Inactivo'],
          ['Acción',row => can('expenses.edit') && <button className="text-link" onClick={() => setModal({ type:'Concepto',row })}>Editar</button>],
        ]} /></section>
      {modal && <Modal title={modal.type} close={() => setModal(null)}>{modal.type === 'Concepto' ?
        <LookupEditor row={modal.row} submit={async (value) => { await admin('expense.category', value);changed(); }} /> :
        <ActionForm submit={async (data) => { await admin('expense.add',{ ...fields(data),id });changed(); }}>
          <Select label="Concepto" name="category" options={categories.filter((row) => row.active).map((row) => row.name)} required />
          <Field label="Fecha" name="date" type="date" defaultValue={today()} required />
          <Field label="Monto (Q)" name="amount" type="number" step=".01" min=".01" required />
          <Field label="Observaciones"><textarea name="notes" /></Field>
        </ActionForm>}</Modal>}
    </>}</Result>
  </>;
}

export function Warranties() {
  const can = useAccess();
  const state = useLoad(() => admin('warranties'));
  const [id,setId] = useState(null);
  const [returned,setReturned] = useState(false);
  return <><Heading title="Garantías" subtitle="Registra reemplazos vinculados a la venta original." actions={can('warranties.edit') &&
    <CreateButton onClick={() => { setReturned(false);setId(uid()); }}>Nuevo reemplazo</CreateButton>} />
    <Result state={state}>{({ entries,sales,lots,variants }) => <>
      <section className="panel content"><Table rows={entries} columns={[[ 'Fecha',row => displayDate(row.created_at) ],
        ['Venta',row => '#' + row.sale],['Reemplazo',row => row.sku + ' × ' + row.quantity],['Motivo',row => row.notes],
        ['Artículo original',row => row.returned ? row.returned_condition : 'Sin recepción'],
      ]} /></section>
      {id && <Modal title="Nuevo reemplazo" close={() => setId(null)}>
        <ActionForm label="Registrar salida" submit={async (data) => {
          await admin('warranty.add',{ ...fields(data),id,returned });setId(null);state.refresh();
        }}>
          <Select label="Venta original" name="sale_id" options={options(sales,(row) => '#' + row.number)} blank="Selecciona la venta" required />
          <Select label="Lote del producto de reemplazo" name="replacement_lot" options={options(lots,(lot) => lotLabel(lot,variants.find((row) => row.id === lot.variant_id)))} blank="Selecciona el lote" required />
          <Field label="Cantidad" name="quantity" type="number" min="1" defaultValue="1" required />
          <Field label="Motivo"><textarea name="notes" required minLength={3} /></Field>
          <Check checked={returned} onChange={(event) => setReturned(event.target.checked)}>Se recibió el artículo original</Check>
          {returned && <Field label="Condición y destino" name="returned_condition" required />}
        </ActionForm>
      </Modal>}
    </>}</Result>
  </>;
}

export function Staff() {
  const state = useLoad(() => admin('staff'));
  const [modal,setModal] = useState(null);
  const [notice,setNotice] = useState('');
  const done = (text) => { setNotice(text);setModal(null);state.refresh(); };
  return <><Heading title="Usuarios" subtitle="Crea cuentas y asigna accesos por vista y acción." actions={
    <CreateButton onClick={() => setModal({ create:true })}>Crear usuario</CreateButton>} /><Notice>{notice}</Notice>
    <Result state={state}>{(rows) => <section className="panel content"><Table rows={rows} columns={[
      ['Correo',row => row.email],['Estado',row => <Badge tone={row.active ? 'green' : ''}>{row.active ? 'Activo' : 'Inactivo'}</Badge>],
      ['Accesos',row => row.owner ? 'Propietario' : row.permissions.length],
      ['Acciones',row => !row.owner && <button className="text-link" onClick={() => setModal(row)}>Editar permisos</button>],
    ]} /></section>}</Result>
    {modal && <Modal title={modal.create ? 'Crear usuario' : 'Permisos de ' + modal.email} close={() => setModal(null)} wide>
      {modal.create ? <ActionForm label="Crear cuenta" submit={async (data) => {
        await invoke('invite-staff',fields(data));done('Cuenta creada. Asigna sus permisos desde la lista.');
      }}><Field label="Correo" name="email" type="email" required />
        <Field label="Contraseña inicial" name="password" type="password" minLength={12} maxLength={72} autoComplete="new-password" required />
      </ActionForm> : <ActionForm submit={async (data) => {
        await admin('staff.update',{ id:modal.id,active:data.has('active'),permissions:data.getAll('permission') });done('Permisos guardados.');
      }}>
        <Check name="active" defaultChecked={modal.active}>Cuenta activa</Check>
        <div className="form-grid">{permissions.map(([code,label]) => <Check key={code} name="permission" value={code}
          defaultChecked={modal.permissions.includes(code)}>{label}</Check>)}</div>
      </ActionForm>}
    </Modal>}
  </>;
}
