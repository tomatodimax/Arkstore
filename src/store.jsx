import React, { useEffect, useState } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { ArrowRight, Headphones, Laptop, MessageCircle, Package, ShoppingBag, Sparkles, X } from 'lucide-react';
import { invoke, money, safeMedia, supabase, whatsapp } from './api';
import { ActionForm, Badge, Brand, Busy, Empty, Field, Heading, Notice, SearchBox, Select, useLoad } from './ui';

const initial = { store: { name: 'ARK Store' }, products: [] };
const cartKey = 'ark-cart';

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(cartKey) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function ProductCard({ product }) {
  const variant = product.variants.find((item) => item.stock) ?? product.variants[0];
  const photo = safeMedia(variant.photos[0]);
  return <Link className="product-card panel" to={'/producto/' + product.id}>
    <div className="product-photo">{photo ? <img src={photo} alt={product.name} loading="lazy" /> : <Package size={42} strokeWidth={1.2} />}
      {variant.price < variant.regular_price && <Badge tone="blue">Oferta</Badge>}</div>
    <div className="product-caption"><span>{product.category || 'Electrónica'}</span><h3>{product.name}</h3>
      <div className="row between"><strong>{money(variant.price)}</strong>
        <span>{variant.stock > 0 ? 'Disponible' : 'Agotado'}</span></div></div>
  </Link>;
}

function ProductGrid({ products, empty }) {
  return products.length ? <div className="product-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    : <Empty>{empty}</Empty>;
}

function Home({ products }) {
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
  const featured = products.filter((product) => product.featured);
  const offers = products.filter((product) => product.variants.some((variant) => variant.price < variant.regular_price));
  return <>
    <section className="hero">
      <div><span className="hero-label"><Sparkles size={15} /> Electrónica</span>
        <h1>Tecnología para<br />tu día a día.</h1>
        <p>Encuentra tu próximo equipo, elige tu color y haz tu pedido por WhatsApp.</p>
        <Link className="button primary" to="/catalogo">Explorar catálogo <ArrowRight size={18} /></Link></div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-orbit" /><div className="device device-main"><Laptop /></div>
        <div className="device device-small"><Headphones /></div>
      </div>
    </section>
    {categories.length > 0 && <section><h2>Categorías</h2><div className="actions">
      {categories.map((category) => <Link key={category} className="button" to={'/catalogo?categoria=' + encodeURIComponent(category)}>{category}</Link>)}
    </div></section>}
    {featured.length > 0 && <section><h2>Destacados</h2><ProductGrid products={featured.slice(0, 4)} /></section>}
    {offers.length > 0 && <section><h2>Ofertas</h2><ProductGrid products={offers.slice(0, 4)} /></section>}
    <section><div className="row between"><h2>Recién llegados</h2><Link to="/catalogo" className="text-link">Ver catálogo <ArrowRight size={16} /></Link></div>
      <ProductGrid products={products.slice(0, 4)} empty="Los productos publicados aparecerán aquí." /></section>
  </>;
}

function Catalog({ products }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(() => new URLSearchParams(location.search).get('categoria') || '');
  const [sort, setSort] = useState('Recientes');
  const [max, setMax] = useState('');
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
  const price = (product) => Math.min(...product.variants.map((variant) => variant.price));
  const filtered = products.filter((product) =>
    [product.name, product.category, product.description, ...product.variants.map((variant) => variant.color)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
    (!category || product.category === category) && (!max || price(product) <= Number(max)));
  if (sort !== 'Recientes') filtered.sort((a, b) => (price(a) - price(b)) * (sort === 'Menor precio' ? 1 : -1));
  return <>
    <Heading title="Catálogo" subtitle="Explora productos y elige tu color." />
    <div className="panel filters">
      <SearchBox value={query} onChange={setQuery} placeholder="Buscar productos…" />
      <Select label="Categoría" options={categories} blank="Todas" value={category} onChange={(event) => setCategory(event.target.value)} />
      <Field label="Precio máximo (Q)" type="number" min="0" value={max} onChange={(event) => setMax(event.target.value)} />
      <Select label="Ordenar por" options={['Recientes','Menor precio','Mayor precio']} value={sort} onChange={(event) => setSort(event.target.value)} />
    </div>
    <ProductGrid products={filtered} empty="No encontramos productos para estos filtros." />
  </>;
}

function Product({ products, add, phone }) {
  const { id } = useParams();
  const product = products.find((item) => item.id === id);
  return product ? <ProductDetail key={id} product={product} products={products} add={add} phone={phone} />
    : <Empty>Producto no disponible.</Empty>;
}

function ProductDetail({ product, products, add, phone }) {
  const [index, setIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [notice, setNotice] = useState('');
  const variant = product.variants[index];
  const media = variant.photos.map(safeMedia).filter(Boolean);
  return <>
    <Heading title={product.name} back="/catalogo" />
    <div className="product-detail">
      <div className="panel gallery"><div className="gallery-main">{media[photo] ? <img src={media[photo]} alt={product.name + ' ' + variant.color} /> : <Package size={80} strokeWidth={1} />}</div>
        <div className="actions">{media.map((url, i) => <button type="button" className="thumb" key={url + i} onClick={() => setPhoto(i)}
          aria-label={'Ver foto ' + (i + 1)}><img src={url} alt="" /></button>)}</div>
        {variant.videos.map(safeMedia).filter(Boolean).map((url) => <video key={url} controls preload="none" src={url} />)}
      </div>
      <div className="panel content">
        <Badge tone={variant.stock ? 'green' : ''}>{variant.stock ? 'Disponible' : 'Agotado'}</Badge>
        <p>{product.description}</p><p className="price">{money(variant.price)} {variant.price < variant.regular_price && <del>{money(variant.regular_price)}</del>}</p>
        <Select label="Color" options={product.variants.map((item, i) => ({ value:i, label:item.color }))}
          value={index} onChange={(event) => { setIndex(Number(event.target.value)); setQuantity(1); setPhoto(0); setNotice(''); }} />
        <Field label="Cantidad" type="number" min="1" max={Math.min(99, variant.stock)} disabled={!variant.stock}
          value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        <div className="actions">
          <button className="button primary" disabled={!variant.stock || !Number.isInteger(Number(quantity)) || quantity < 1 || quantity > Math.min(99, variant.stock)}
            onClick={() => { add(variant, Number(quantity)); setNotice('Producto agregado al carrito.'); }}><ShoppingBag size={18} /> Agregar al carrito</button>
          {phone && <a className="button" href={whatsapp(phone, 'Hola, me interesa ' + product.name + ' en color ' + variant.color)}><MessageCircle size={18} /> Consultar</a>}
        </div>
        <Notice>{notice}</Notice>
      </div>
    </div>
    <section><h2>Productos relacionados</h2>
      <ProductGrid products={products.filter((item) => item.id !== product.id && item.category === product.category).slice(0,4)} empty="Aún no hay productos relacionados." /></section>
  </>;
}

function Cart({ cart, setCart, products, store, refresh }) {
  const [order, setOrder] = useState(null);
  const [form, setForm] = useState(false);
  const [id, setId] = useState(() => crypto.randomUUID());
  const variants = products.flatMap((product) => product.variants.map((variant) => ({ ...variant, name: product.name })));
  const entries = Object.entries(cart).map(([key, quantity]) => ({ key, quantity, item:variants.find((variant) => variant.id === key) }));
  const total = entries.reduce((sum, { quantity, item }) => sum + (item?.price ?? 0) * quantity, 0);
  const invalid = entries.some(({ item, quantity }) => !item || quantity < 1 || quantity > Math.min(99,item.stock));
  function change(key, quantity) {
    setId(crypto.randomUUID());
    setCart((previous) => {
      const next = { ...previous };
      if (quantity === 0) delete next[key];
      else next[key] = quantity;
      return next;
    });
  }
  const message = order && [
    'Pedido #' + order.number, 'Cliente: ' + order.name,
    ...order.items.map((line) => line.quantity + ' × ' + line.name + ' · ' + money(line.price)),
    'Total estimado: ' + money(order.total),
  ].join('\n');
  if (order) return <><Heading title={'Pedido #' + order.number + ' registrado'} back="/catalogo" />
    <div className="panel content"><p>Envía el mensaje por WhatsApp para continuar con tu solicitud.</p>
      <a className="button primary" href={whatsapp(store.whatsapp,message)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Abrir WhatsApp</a></div></>;
  return <>
    <Heading title="Tu carrito" back="/catalogo" />
    {!entries.length ? <Empty>Tu carrito está vacío.</Empty> : <div className="cart-layout">
      <div className="panel content">{entries.map(({ key, quantity, item }) => <div className="cart-line" key={key}>
        <div><strong>{item ? item.name + ' · ' + item.color : 'Producto no disponible'}</strong>
          <div className="muted">{item ? money(item.price) + ' por unidad' : 'Retira este producto para continuar.'}</div></div>
        {item && <Field aria-label="Cantidad" type="number" min="1" max={Math.min(99,item.stock)} value={quantity}
          onChange={(event) => { if (event.target.value) change(key, Number(event.target.value)); }} />}
        <strong>{item && money(item.price*quantity)}</strong>
        <button className="icon-button" aria-label="Quitar producto" onClick={() => change(key,0)}><X size={18} /></button>
      </div>)}</div>
      <div className="panel content">
        <h2>Total estimado</h2><p className="price">{money(total)}</p>
        {invalid && <Notice error>Revisa las cantidades disponibles antes de continuar.</Notice>}
        {!store.whatsapp && <Notice>La tienda todavía no ha configurado su WhatsApp.</Notice>}
        {!form ? <button className="button primary" disabled={invalid || !store.whatsapp} onClick={() => setForm(true)}>Continuar con el pedido</button>
          : <ActionForm label="Registrar y abrir WhatsApp" submit={async (fields) => {
            const popup = window.open('about:blank', '_blank');
            if (popup) popup.opener = null;
            let result;
            try {
              result = await invoke('place-order', { id, ...Object.fromEntries(fields),
                items: entries.map(({ key, quantity, item }) => ({ variant_id:key, quantity, price:item.price })) });
            } catch (error) {
              popup?.close();
              if (/Cambió/.test(error.message)) refresh();
              throw error;
            }
            setOrder(result);
            setCart({});
            const text = ['Pedido #' + result.number, 'Cliente: ' + result.name,
              ...result.items.map((line) => line.quantity + ' × ' + line.name + ' · ' + money(line.price)),
              'Total estimado: ' + money(result.total)].join('\n');
            popup?.location.replace(whatsapp(store.whatsapp,text));
          }}>
            <Field name="name" label="Nombre" autoComplete="name" minLength={2} maxLength={100} required />
            <Field name="phone" label="Teléfono" type="tel" autoComplete="tel" minLength={8} maxLength={25} required />
            <Field name="address" label="Dirección de entrega (opcional)" autoComplete="street-address" maxLength={300} />
            <Field label="Observaciones"><textarea name="notes" maxLength={500} /></Field>
          </ActionForm>}
      </div>
    </div>}
  </>;
}

export default function Store() {
  const [cart,setCart] = useState(readCart);
  useEffect(() => { localStorage.setItem(cartKey,JSON.stringify(cart)); }, [cart]);
  const state = useLoad(async () => {
    if (!supabase) return initial;
    const { data, error } = await supabase.rpc('ark_storefront');
    if (error) throw error;
    return data;
  });
  const { store, products } = state.data || initial;
  const count = Object.values(cart).reduce((sum,quantity) => sum + quantity,0);
  function add(variant, quantity) {
    setCart((previous) => ({ ...previous, [variant.id]:Math.min(variant.stock,99,(previous[variant.id] || 0)+quantity) }));
  }
  return <div className="store-shell">
    <header className="store-header"><div className="store-nav">
      <Brand name={store.name} logo={safeMedia(store.logo)} />
      <nav aria-label="Tienda"><Link to="/catalogo">Catálogo</Link>{store.whatsapp && <a href={whatsapp(store.whatsapp)}>Contacto</a>}</nav>
      <Link to="/carrito" className="button" aria-label={'Carrito, ' + count + ' productos'}><ShoppingBag size={18} /> <span>Carrito</span> <Badge>{count}</Badge></Link>
    </div></header>
    <main className="store-main">
      {!supabase && <Notice>La conexión con Supabase está pendiente. El catálogo estará disponible al configurarla.</Notice>}
      {state.error ? <Notice error>{state.error}</Notice> : state.loading && !state.data ? <Busy /> : <Routes>
        <Route index element={<Home products={products} />} />
        <Route path="catalogo" element={<Catalog products={products} />} />
        <Route path="producto/:id" element={<Product products={products} add={add} phone={store.whatsapp} />} />
        <Route path="carrito" element={<Cart cart={cart} setCart={setCart} products={products} store={store} refresh={state.refresh} />} />
        <Route path="*" element={<Empty>Página no disponible.</Empty>} />
      </Routes>}
    </main>
    <footer className="store-footer"><Brand name={store.name} /><span>{store.contact}</span><Link to="/admin">Panel administrativo</Link></footer>
  </div>;
}
