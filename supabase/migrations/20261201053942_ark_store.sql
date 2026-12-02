create schema ark;
revoke all on schema ark from public;

create table ark.staff (
  id uuid primary key references auth.users(id),
  active boolean not null default true,
  owner boolean not null default false,
  permissions text[] not null default '{}'
);
create table ark.settings (
  id boolean primary key default true check (id),
  name text not null default 'ARK Store',
  whatsapp text not null default '',
  contact text not null default '',
  logo text not null default '',
  advertising_rate numeric(5,2) not null default 3 check (advertising_rate between 0 and 100),
  tax_rate numeric(5,2) not null default 5 check (tax_rate between 0 and 100)
);
insert into ark.settings default values;
create table ark.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0)
);
create table ark.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  category_id uuid references ark.categories(id),
  published boolean not null default false,
  active boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);
create table ark.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references ark.products(id),
  sku text not null unique check (sku = upper(trim(sku)) and sku <> ''),
  color text not null check (length(trim(color)) > 0),
  price numeric(14,2) not null check (price > 0),
  promotion numeric(14,2) check (promotion > 0 and promotion < price),
  minimum integer not null default 0 check (minimum >= 0),
  photos text[] not null default '{}',
  videos text[] not null default '{}',
  active boolean not null default true,
  unique (product_id, color)
);
create table ark.contacts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('customer','supplier')),
  name text not null check (length(trim(name)) > 0),
  phone text not null default '',
  address text not null default '',
  notes text not null default '',
  active boolean not null default true
);
create table ark.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true
);
insert into ark.expense_categories(name) values ('Gasto de envío'), ('Comisión de envío'), ('Comisión de tarjeta'), ('Publicidad');
create table ark.methods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true
);
insert into ark.methods(name) values ('Efectivo'), ('Transferencia'), ('Tarjeta contado'), ('Tarjeta cuotas'), ('Contra entrega'), ('Crédito directo');
create table ark.orders (
  id uuid primary key,
  number bigint generated always as identity unique,
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  address text not null,
  notes text not null,
  total numeric(14,2) not null default 0,
  status text not null default 'Pendiente' check (status in ('Pendiente','En revisión','Confirmado','En preparación','Enviado','Completado','Cancelado'))
);
create index orders_recent_phone on ark.orders ((regexp_replace(phone,'[^0-9]','','g')),created_at);
create table ark.order_items (
  order_id uuid not null references ark.orders(id),
  variant_id uuid not null references ark.variants(id),
  name text not null,
  quantity integer not null check (quantity > 0),
  price numeric(14,2) not null check (price > 0),
  primary key(order_id, variant_id)
);
create table ark.documents (
  id uuid primary key,
  number bigint generated always as identity unique,
  kind text not null check (kind in ('purchase','sale')),
  contact_id uuid references ark.contacts(id),
  order_id uuid unique references ark.orders(id),
  date date not null,
  created_at timestamptz not null default now(),
  actor uuid not null references ark.staff(id),
  total numeric(14,2) not null default 0 check (total >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  shipping numeric(14,2) not null default 0 check (shipping >= 0),
  terms text not null check (terms in ('cash','credit','cod')),
  due date,
  notes text not null default '',
  invoice text not null default '',
  tax_rate numeric(5,2) not null default 0,
  advertising_rate numeric(5,2) not null default 0,
  reversed_at timestamptz
);
create table ark.lots (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references ark.variants(id),
  purchase_id uuid references ark.documents(id),
  initial_quantity integer not null check (initial_quantity > 0),
  available integer not null check (available between 0 and initial_quantity),
  unit_cost numeric(16,4) not null check (unit_cost >= 0),
  created_at timestamptz not null default now()
);
create index lots_available_variant on ark.lots(variant_id) where available > 0;
create table ark.document_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references ark.documents(id),
  lot_id uuid not null references ark.lots(id),
  variant_id uuid not null references ark.variants(id),
  sku text not null,
  name text not null,
  quantity integer not null check (quantity > 0),
  unit_cost numeric(16,4) not null check (unit_cost >= 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  listed_price numeric(14,2) not null check (listed_price >= 0)
);
create index document_items_document on ark.document_items(document_id);
create table ark.payments (
  id uuid primary key,
  document_id uuid not null references ark.documents(id),
  method text not null,
  amount numeric(14,2) not null check (amount > 0),
  date date not null default ((now() at time zone 'America/Guatemala')::date),
  actor uuid not null references ark.staff(id),
  reversed_at timestamptz
);
create index payments_document on ark.payments(document_id);
create table ark.installments (
  document_id uuid not null references ark.documents(id),
  due date not null,
  amount numeric(14,2) not null check (amount > 0),
  primary key(document_id, due)
);
create table ark.expenses (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references ark.documents(id),
  category text not null,
  supplier_billed boolean not null default false,
  amount numeric(14,2) not null check (amount > 0),
  date date not null,
  notes text not null default '',
  actor uuid not null references ark.staff(id)
);
create table ark.movements (
  id bigint generated always as identity primary key,
  lot_id uuid not null references ark.lots(id),
  document_id uuid references ark.documents(id),
  delta integer not null check (delta <> 0),
  reason text not null,
  actor uuid not null references ark.staff(id),
  created_at timestamptz not null default now()
);
create table ark.audit (
  id bigint generated always as identity primary key,
  entity uuid not null,
  action text not null,
  notes text not null default '',
  actor uuid references ark.staff(id),
  created_at timestamptz not null default now()
);

do $$
declare item record;
begin
  for item in select tablename from pg_tables where schemaname = 'ark' loop
    execute format('alter table ark.%I enable row level security', item.tablename);
  end loop;
end
$$;

create function ark.allowed(permission text) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from ark.staff s where s.id = auth.uid() and s.active and
    (s.owner or permission = any(s.permissions)));
$$;

create function ark.stock(variant uuid) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(available), 0)::integer from ark.lots where variant_id = variant;
$$;

create function ark.catalog() returns setof jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description,
    'category', c.name, 'featured', p.featured, 'created_at', p.created_at,
    'variants', jsonb_agg(jsonb_build_object('id', v.id, 'color', v.color, 'photos', v.photos,
      'videos', v.videos, 'price', coalesce(v.promotion,v.price), 'regular_price',v.price,
      'stock', ark.stock(v.id)) order by v.color))
  from ark.products p join ark.variants v on v.product_id = p.id
  left join ark.categories c on c.id = p.category_id
  where p.active and p.published and v.active
  group by p.id, c.name order by p.created_at desc;
$$;

create function public.ark_storefront() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('store', (select jsonb_build_object('name',name,
    'whatsapp',whatsapp,'contact',contact,'logo',logo) from ark.settings),
    'products', coalesce((select jsonb_agg(value) from ark.catalog() value), '[]'::jsonb));
$$;

create function public.ark_place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := (payload->>'id')::uuid;
  line jsonb;
  item record;
  units integer;
  amount numeric(14,2) := 0;
  phone_digits text := regexp_replace(coalesce(payload->>'phone',''),'[^0-9]','','g');
  result jsonb;
begin
  if length(trim(coalesce(payload->>'name',''))) not between 2 and 100
    or length(phone_digits) not between 8 and 15
    or coalesce(payload->>'phone','') !~ '^[0-9+ ()-]{8,25}$'
    or length(coalesce(payload->>'address','')) > 300
    or length(coalesce(payload->>'notes','')) > 500
    or coalesce(jsonb_array_length(payload->'items'),0) not between 1 and 30 then
    raise exception 'Revisa los datos y productos del pedido.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
  if exists(select 1 from ark.orders where id=target and phone<>payload->>'phone') then
    raise exception 'El identificador ya está asociado a otro pedido.';
  end if;
  if not exists(select 1 from ark.orders where id = target) then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(phone_digits,1));
    if (select count(*) from ark.orders where regexp_replace(phone,'[^0-9]','','g')=phone_digits
      and created_at>now()-interval '15 minutes') >= 5 then
      raise exception 'Se registraron varias solicitudes. Intenta de nuevo en unos minutos.';
    end if;
    insert into ark.orders(id,name,phone,address,notes) values(target, trim(payload->>'name'),
      payload->>'phone',coalesce(payload->>'address',''),coalesce(payload->>'notes',''));
    for line in select value from jsonb_array_elements(payload->'items') loop
      units := (line->>'quantity')::integer;
      select v.id, p.name || ' · ' || v.color as name, coalesce(v.promotion,v.price) as price,
        ark.stock(v.id) as stock into item
      from ark.variants v join ark.products p on p.id = v.product_id
      where v.id = (line->>'variant_id')::uuid and v.active and p.active and p.published;
      if not found or units is null or units not between 1 and least(item.stock,99) then
        raise exception 'Cambió la disponibilidad. Actualiza el carrito.';
      end if;
      if item.price is distinct from (line->>'price')::numeric then
        raise exception 'Cambió el precio. Actualiza el carrito y revisa el total.';
      end if;
      insert into ark.order_items values(target,item.id,item.name,units,item.price);
      amount := amount + units * item.price;
    end loop;
    update ark.orders set total = amount where id = target;
    insert into ark.audit(entity,action) values(target,'Pedido recibido');
  end if;
  select jsonb_build_object('number',o.number,'name',o.name,'total',o.total,
    'items',(select jsonb_agg(to_jsonb(i) - 'order_id' - 'variant_id') from ark.order_items i where i.order_id=o.id))
    into result from ark.orders o where o.id=target;
  return result;
end;
$$;
revoke execute on function public.ark_place_order(jsonb) from public, anon, authenticated;
grant execute on function public.ark_place_order(jsonb) to service_role;
revoke execute on function public.ark_storefront() from public;
grant execute on function public.ark_storefront() to anon, authenticated;

create function ark.balance(target uuid) returns numeric
language sql stable set search_path = '' as $$
  select d.total - coalesce((select sum(p.amount) from ark.payments p
    where p.document_id=d.id and p.reversed_at is null),0)
  from ark.documents d where d.id=target and d.reversed_at is null;
$$;

create function ark.pay(target uuid, payment jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  amount numeric(14,2) := (payment->>'amount')::numeric;
  method_name text := payment->>'method';
  payment_id uuid := (payment->>'id')::uuid;
begin
  perform 1 from ark.documents where id=target and reversed_at is null for update;
  if not found then raise exception 'Documento no disponible.'; end if;
  if exists(select 1 from ark.payments where id=payment_id and document_id=target) then return; end if;
  if amount is null or amount <= 0 or amount > ark.balance(target) then
    raise exception 'El pago debe ser mayor que cero y no superar el saldo.';
  end if;
  if not exists(select 1 from ark.methods where name=method_name and active)
    or method_name in ('Crédito directo','Contra entrega') then
    raise exception 'Selecciona un método de liquidación activo.';
  end if;
  insert into ark.payments(id,document_id,method,amount,actor) values(payment_id,target,method_name,amount,auth.uid());
end;
$$;

create function ark.confirm(kind_input text, payload jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (payload->>'id')::uuid;
  party uuid := (payload->>'contact_id')::uuid;
  order_target uuid := (payload->>'order_id')::uuid;
  doc_date date := coalesce((payload->>'date')::date,(now() at time zone 'America/Guatemala')::date);
  terms_input text := coalesce(payload->>'terms','cash');
  discount_input numeric(14,2) := coalesce((payload->>'discount')::numeric,0);
  shipping_input numeric(14,2) := coalesce((payload->>'shipping')::numeric,0);
  line jsonb;
  selected record;
  units integer;
  cost numeric(16,4);
  price numeric(14,2);
  lot uuid;
  variant uuid;
  subtotal numeric := 0;
  document_total numeric(14,2);
  configured ark.settings;
begin
  if coalesce(jsonb_array_length(payload->'items'),0) not between 1 and 100 then
    raise exception 'Agrega los productos de la operación.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
  if exists(select 1 from ark.documents where id=target and kind=kind_input and actor=auth.uid()) then return target; end if;
  if (kind_input='purchase' or terms_input='credit' or order_target is not null) and party is null then
    raise exception 'Selecciona el proveedor o cliente.';
  end if;
  if party is not null and not exists(select 1 from ark.contacts where id=party and active
    and kind=case when kind_input='sale' then 'customer' else 'supplier' end) then
    raise exception 'El contacto está inactivo o no corresponde a la operación.';
  end if;
  if order_target is not null then
    perform 1 from ark.orders where id=order_target and status in ('Pendiente','En revisión') for update;
    if not found or kind_input <> 'sale' then raise exception 'El pedido ya fue atendido o cancelado.'; end if;
    if exists (
      (select variant_id, quantity::bigint from ark.order_items where order_id=order_target
       except select (x->>'variant_id')::uuid,sum((x->>'quantity')::integer)
       from jsonb_array_elements(payload->'items') x group by 1)
      union all
      (select (x->>'variant_id')::uuid,sum((x->>'quantity')::integer)
       from jsonb_array_elements(payload->'items') x group by 1
       except select variant_id,quantity::bigint from ark.order_items where order_id=order_target)
    ) then raise exception 'Las cantidades deben coincidir con el pedido.'; end if;
  end if;
  select * into configured from ark.settings;
  insert into ark.documents(id,kind,contact_id,order_id,date,actor,discount,shipping,terms,due,notes,invoice,tax_rate,advertising_rate)
  values(target,kind_input,party,order_target,doc_date,auth.uid(),discount_input,shipping_input,
    terms_input,(payload->>'due')::date,coalesce(payload->>'notes',''),coalesce(payload->>'invoice',''),
    case when kind_input='sale' then configured.tax_rate else 0 end,
    case when kind_input='sale' then configured.advertising_rate else 0 end);
  for line in select value from jsonb_array_elements(payload->'items') order by value->>'lot_id',value->>'variant_id' loop
    units := (line->>'quantity')::integer;
    variant := (line->>'variant_id')::uuid;
    select v.id,v.sku,v.price,v.promotion,p.name || ' · ' || v.color as name into selected
      from ark.variants v join ark.products p on p.id=v.product_id where v.id=variant and v.active and p.active;
    if not found or units is null or units not between 1 and 100000 then
      raise exception 'Variante o cantidad no válida.';
    end if;
    if kind_input='purchase' then
      cost := (line->>'unit_cost')::numeric;
      price := 0;
      insert into ark.lots(variant_id,purchase_id,initial_quantity,available,unit_cost)
        values(variant,target,units,units,cost) returning id into lot;
      subtotal := subtotal + round(cost*units,2);
    else
      lot := (line->>'lot_id')::uuid;
      price := (line->>'unit_price')::numeric;
      update ark.lots set available=available-units where id=lot and variant_id=variant and available>=units
        returning unit_cost into cost;
      if not found then raise exception 'Stock insuficiente en el lote seleccionado.'; end if;
      if price is null or price <= 0 then raise exception 'El precio debe ser mayor que cero.'; end if;
      subtotal := subtotal + price*units;
    end if;
    insert into ark.document_items(document_id,lot_id,variant_id,sku,name,quantity,unit_cost,unit_price,listed_price)
      values(target,lot,variant,selected.sku,selected.name,units,cost,price,coalesce(selected.promotion,selected.price));
    insert into ark.movements(lot_id,document_id,delta,reason,actor)
      values(lot,target,case when kind_input='sale' then -units else units end,
        case when kind_input='sale' then 'Venta' else 'Compra' end,auth.uid());
  end loop;
  if discount_input > subtotal then raise exception 'El descuento supera el subtotal.'; end if;
  document_total := subtotal-discount_input+shipping_input;
  for line in select value from jsonb_array_elements(coalesce(payload->'expenses','[]')) loop
    if not exists(select 1 from ark.expense_categories where active and name=line->>'category') then
      raise exception 'Categoría de gasto no disponible.';
    end if;
    insert into ark.expenses(document_id,category,amount,date,actor,supplier_billed)
      values(target,line->>'category',(line->>'amount')::numeric,doc_date,auth.uid(),
        kind_input='purchase' and coalesce((line->>'supplier_billed')::boolean,false));
    if kind_input='purchase' and coalesce((line->>'supplier_billed')::boolean,false) then
      document_total := document_total + round((line->>'amount')::numeric,2);
    end if;
  end loop;
  update ark.documents set total=document_total where id=target;
  for line in select value from jsonb_array_elements(coalesce(payload->'payments','[]')) loop
    perform ark.pay(target,line);
  end loop;
  if terms_input='cash' and ark.balance(target)<>0 then raise exception 'El contado requiere pago completo.'; end if;
  for line in select value from jsonb_array_elements(coalesce(payload->'installments','[]')) loop
    if terms_input <> 'credit' or (line->>'due')::date < doc_date then raise exception 'Revisa las cuotas.'; end if;
    insert into ark.installments values(target,(line->>'due')::date,(line->>'amount')::numeric);
  end loop;
  if kind_input='sale' and terms_input='credit' and ark.balance(target) is distinct from
    (select coalesce(sum(amount),0) from ark.installments where document_id=target)
  then raise exception 'Las cuotas deben sumar el saldo de la venta.'; end if;
  if order_target is not null then
    update ark.orders set status='Confirmado' where id=order_target;
    insert into ark.audit(entity,action,actor) values(order_target,'Venta confirmada',auth.uid());
  end if;
  insert into ark.audit(entity,action,actor) values(target,'Operación confirmada',auth.uid());
  return target;
end;
$$;

create function ark.reverse(target uuid, reason text) returns void
language plpgsql set search_path = '' as $$
declare
  doc ark.documents;
  item record;
begin
  if length(trim(coalesce(reason,''))) < 3 then raise exception 'Indica el motivo de anulación.'; end if;
  select * into doc from ark.documents where id=target for update;
  if not found or doc.reversed_at is not null then raise exception 'Operación no disponible.'; end if;
  if exists(select 1 from ark.warranties where sale_id=target) then
    raise exception 'La venta tiene un reemplazo por garantía registrado.';
  end if;
  for item in select lot_id,sum(quantity)::integer as units from ark.document_items
    where document_id=target group by lot_id order by lot_id loop
    if doc.kind='purchase' then
      update ark.lots set available=0 where id=item.lot_id and available=initial_quantity;
    else
      update ark.lots set available=available+item.units where id=item.lot_id
        and available+item.units<=initial_quantity;
    end if;
    if not found then raise exception 'El inventario del lote impide anular la operación.'; end if;
    insert into ark.movements(lot_id,document_id,delta,reason,actor)
      values(item.lot_id,target,case when doc.kind='sale' then item.units else -item.units end,reason,auth.uid());
  end loop;
  update ark.payments set reversed_at=now() where document_id=target and reversed_at is null;
  update ark.documents set reversed_at=now() where id=target;
  if doc.order_id is not null then
    update ark.orders set status='Cancelado' where id=doc.order_id;
    insert into ark.audit(entity,action,notes,actor) values(doc.order_id,'Pedido cancelado por anulación',reason,auth.uid());
  end if;
  insert into ark.audit(entity,action,notes,actor) values(target,'Operación anulada',reason,auth.uid());
end;
$$;

create table ark.warranties (
  id uuid primary key,
  sale_id uuid not null references ark.documents(id),
  replacement_lot uuid not null references ark.lots(id),
  quantity integer not null check (quantity > 0),
  notes text not null,
  returned boolean not null default false,
  returned_condition text,
  created_at timestamptz not null default now(),
  actor uuid not null references ark.staff(id)
);
alter table ark.warranties enable row level security;

create function ark.list_documents(document_kind text, include_cost boolean) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(
    to_jsonb(d) || jsonb_build_object('contact',c.name,'balance',ark.balance(d.id),
      'items',coalesce((select jsonb_agg(case when include_cost then to_jsonb(i) else to_jsonb(i)-'unit_cost' end)
        from ark.document_items i where i.document_id=d.id),'[]'),
      'payments',coalesce((select jsonb_agg(to_jsonb(p) order by p.date) from ark.payments p where p.document_id=d.id),'[]'),
      'expenses',coalesce((select jsonb_agg(to_jsonb(e)) from ark.expenses e where e.document_id=d.id),'[]'),
      'installments',coalesce((select jsonb_agg(to_jsonb(q) order by q.due) from ark.installments q where q.document_id=d.id),'[]'))
    order by d.date desc,d.number desc),'[]')
  from ark.documents d left join ark.contacts c on c.id=d.contact_id where d.kind=document_kind;
$$;

create function ark.operations_options(document_kind text, include_cost boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'contacts',coalesce((select jsonb_agg(to_jsonb(c)) from ark.contacts c where active
      and kind=case when document_kind='sale' then 'customer' else 'supplier' end),'[]'),
    'variants',coalesce((select jsonb_agg(to_jsonb(v) || jsonb_build_object('name',p.name,'stock',ark.stock(v.id)))
      from ark.variants v join ark.products p on p.id=v.product_id where v.active and p.active),'[]'),
    'lots',coalesce((select jsonb_agg(case when include_cost then to_jsonb(l) else to_jsonb(l)-'unit_cost' end order by created_at)
      from ark.lots l where available>0),'[]'),
    'methods',coalesce((select jsonb_agg(name order by name) from ark.methods where active
      and name not in ('Crédito directo','Contra entrega')),'[]'),
    'expenses',coalesce((select jsonb_agg(name order by name) from ark.expense_categories where active),'[]'));
$$;

create function ark.dashboard() returns jsonb
language sql stable set search_path = '' as $$
  with local as (select (now() at time zone 'America/Guatemala')::date today),
  sales as (select * from ark.documents where kind='sale' and reversed_at is null),
  period as (select * from sales,local where date between date_trunc('month',today)::date and today),
  expenses as (select e.category,sum(e.amount) amount from ark.expenses e
    left join ark.documents d on d.id=e.document_id cross join local
    where e.date between date_trunc('month',today)::date and today
    and d.reversed_at is null group by e.category),
  metrics as (select
    (select coalesce(sum(total),0) from sales,local where date=today) sales_day,
    (select coalesce(sum(total),0) from sales,local where date between date_trunc('week',today)::date and today) sales_week,
    (select coalesce(sum(total),0) from period) sales_month,
    (select coalesce(sum(total),0) from ark.documents,local where kind='purchase' and reversed_at is null
       and date between date_trunc('month',today)::date and today) purchases,
    (select coalesce(sum(p.amount),0) from ark.payments p join ark.documents d on d.id=p.document_id cross join local
       where d.kind='sale' and p.reversed_at is null and d.reversed_at is null and p.date between date_trunc('month',today)::date and today) collected,
    (select coalesce(sum(total*tax_rate/100),0) from period) tax,
    (select coalesce(sum((total-shipping)*advertising_rate/100),0) from period) ad_budget,
    (select coalesce(sum(i.quantity*i.unit_cost),0) from ark.document_items i join period p on p.id=i.document_id) cost,
    (select coalesce(sum(amount),0) from expenses) expenses_total,
    (select coalesce(sum(available*unit_cost),0) from ark.lots) inventory_cost,
    (select coalesce(sum(ark.stock(id)*coalesce(promotion,price)),0) from ark.variants where active) inventory_retail,
    (select coalesce(sum(ark.balance(id)),0) from sales) receivable,
    (select coalesce(sum(ark.balance(id)),0) from ark.documents where kind='purchase' and reversed_at is null) payable,
    (select count(*) from ark.orders where status in ('Pendiente','En revisión')) orders)
  select to_jsonb(m) || jsonb_build_object('profit',sales_month-cost-expenses_total-tax,
    'expenses',coalesce((select jsonb_agg(to_jsonb(e)) from expenses e),'[]'),
    'low',coalesce((select jsonb_agg(to_jsonb(low)) from (
      select p.name,v.sku,v.color,ark.stock(v.id) stock from ark.variants v join ark.products p on p.id=v.product_id
      where v.active and p.active and ark.stock(v.id)<=v.minimum order by stock limit 8) low),'[]'),
    'top',coalesce((select jsonb_agg(to_jsonb(top)) from (
      select i.name,sum(i.quantity) units from ark.document_items i join period p on p.id=i.document_id
      group by i.name order by units desc limit 8) top),'[]'),
    'recent',coalesce((select jsonb_agg(to_jsonb(recent)) from (
      select m.reason,m.delta,m.created_at,v.sku from ark.movements m join ark.lots l on l.id=m.lot_id
      join ark.variants v on v.id=l.variant_id order by m.id desc limit 8) recent),'[]'))
  from metrics m;
$$;

create function public.ark_admin(action text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  permission text;
  target uuid := (payload->>'id')::uuid;
  variant uuid;
  lot uuid;
  units integer;
  current_quantity integer;
  resulting_quantity integer;
  replacement_cost numeric(16,4);
  document_kind text;
  record_table text;
  result jsonb;
begin
  if not exists(select 1 from ark.staff where id=auth.uid() and active) then
    raise exception 'Tu cuenta no está habilitada para el panel.' using errcode='42501';
  end if;
  if action='session' then
    return (select jsonb_build_object('owner',owner,'permissions',permissions) from ark.staff where id=auth.uid());
  end if;
  permission := case action
    when 'dashboard' then 'dashboard.view'
    when 'inventory' then 'inventory.view'
    when 'product.save' then 'inventory.edit'
    when 'variant.save' then 'inventory.edit'
    when 'stock.adjust' then 'inventory.adjust'
    when 'customer.list' then 'customers.view'
    when 'customer.save' then 'customers.edit'
    when 'supplier.list' then 'suppliers.view'
    when 'supplier.save' then 'suppliers.edit'
    when 'purchase.list' then 'purchases.view'
    when 'purchase.options' then 'purchases.create'
    when 'purchase.confirm' then 'purchases.create'
    when 'sale.list' then 'sales.view'
    when 'sale.options' then 'sales.create'
    when 'sale.confirm' then 'sales.create'
    when 'receivables' then 'receivables.view'
    when 'payables' then 'payables.view'
    when 'payment.methods' then case when ark.allowed('receivables.pay') or ark.allowed('payables.pay') then '' end
    when 'payment.add' then 'payment'
    when 'document.reverse' then 'documents.reverse'
    when 'orders' then 'orders.view'
    when 'order.status' then 'orders.edit'
    when 'settings' then 'settings.view'
    when 'settings.save' then 'settings.edit'
    when 'lookup.save' then 'settings.edit'
    when 'expenses' then 'expenses.view'
    when 'expense.add' then 'expenses.edit'
    when 'expense.category' then 'expenses.edit'
    when 'warranties' then 'warranties.view'
    when 'warranty.add' then 'warranties.edit'
    when 'staff' then 'staff.manage'
    when 'staff.update' then 'staff.manage'
  end;
  if permission is null or (permission not in ('payment','') and not ark.allowed(permission)) then
    raise exception 'No tienes permiso para esta acción.' using errcode='42501';
  end if;
  case action
    when 'dashboard' then
      result := ark.dashboard();
      if not ark.allowed('dashboard.financial') then
        result := result - array['profit','cost','inventory_cost','tax','expenses','expenses_total','ad_budget'];
      end if;
    when 'inventory' then
      result := jsonb_build_object(
        'products',coalesce((select jsonb_agg(to_jsonb(p) order by name) from ark.products p),'[]'),
        'categories',coalesce((select jsonb_agg(to_jsonb(c) order by name) from ark.categories c),'[]'),
        'variants',coalesce((select jsonb_agg(to_jsonb(v) || jsonb_build_object('stock',ark.stock(v.id))) from ark.variants v),'[]'),
        'lots',coalesce((select jsonb_agg(case when ark.allowed('inventory.cost') then to_jsonb(l) else to_jsonb(l)-'unit_cost' end)
          from ark.lots l),'[]'),
        'movements',coalesce((select jsonb_agg(to_jsonb(m) order by id desc) from ark.movements m),'[]'));
    when 'product.save' then
      insert into ark.products(id,name,description,category_id,published,active,featured)
      values(coalesce(target,gen_random_uuid()),trim(payload->>'name'),coalesce(payload->>'description',''),
        (payload->>'category_id')::uuid,coalesce((payload->>'published')::boolean,false),
        coalesce((payload->>'active')::boolean,true),coalesce((payload->>'featured')::boolean,false))
      on conflict(id) do update set name=excluded.name,description=excluded.description,category_id=excluded.category_id,
        published=excluded.published,active=excluded.active,featured=excluded.featured returning id into target;
    when 'variant.save' then
      insert into ark.variants(id,product_id,sku,color,price,promotion,minimum,photos,videos,active)
      values(coalesce(target,gen_random_uuid()),(payload->>'product_id')::uuid,upper(trim(payload->>'sku')),
        trim(payload->>'color'),(payload->>'price')::numeric,(payload->>'promotion')::numeric,
        coalesce((payload->>'minimum')::integer,0),
        array(select jsonb_array_elements_text(coalesce(payload->'photos','[]'))),
        array(select jsonb_array_elements_text(coalesce(payload->'videos','[]'))),
        coalesce((payload->>'active')::boolean,true))
      on conflict(id) do update set sku=excluded.sku,color=excluded.color,price=excluded.price,
        promotion=excluded.promotion,minimum=excluded.minimum,photos=excluded.photos,videos=excluded.videos,active=excluded.active
      returning id into target;
    when 'stock.adjust' then
      units := (payload->>'quantity')::integer;
      if length(trim(coalesce(payload->>'reason','')))<3 or units is null or units=0 then
        raise exception 'Indica un ajuste y su motivo.';
      end if;
      if target is null then
        insert into ark.lots(variant_id,initial_quantity,available,unit_cost)
          values((payload->>'variant_id')::uuid,units,units,(payload->>'unit_cost')::numeric) returning id into target;
      else
        select available into current_quantity from ark.lots where id=target for update;
        resulting_quantity := current_quantity+units;
        update ark.lots set available=resulting_quantity where id=target and resulting_quantity between 0 and initial_quantity;
        if not found then raise exception 'Ajuste fuera de la cantidad del lote. Para nuevas unidades crea una entrada.'; end if;
      end if;
      insert into ark.movements(lot_id,delta,reason,actor) values(target,units,payload->>'reason',auth.uid());
    when 'customer.list','supplier.list' then
      result := (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('balance',
        (select coalesce(sum(ark.balance(d.id)),0) from ark.documents d where d.contact_id=c.id)) order by c.name),'[]')
        from ark.contacts c where kind=split_part(action,'.',1));
    when 'customer.save','supplier.save' then
      insert into ark.contacts(id,kind,name,phone,address,notes,active)
      values(coalesce(target,gen_random_uuid()),split_part(action,'.',1),trim(payload->>'name'),
        coalesce(payload->>'phone',''),coalesce(payload->>'address',''),coalesce(payload->>'notes',''),
        coalesce((payload->>'active')::boolean,true))
      on conflict(id) do update set name=excluded.name,phone=excluded.phone,address=excluded.address,
        notes=excluded.notes,active=excluded.active where ark.contacts.kind=excluded.kind returning id into target;
    when 'purchase.list','sale.list' then
      result := ark.list_documents(split_part(action,'.',1),action='purchase.list' or ark.allowed('inventory.cost'));
    when 'purchase.options','sale.options' then
      result := ark.operations_options(split_part(action,'.',1),action='purchase.options' or ark.allowed('inventory.cost'));
    when 'purchase.confirm','sale.confirm' then
      if payload->>'order_id' is not null and not ark.allowed('orders.edit') then
        raise exception 'Se requiere permiso para confirmar pedidos.';
      end if;
      target := ark.confirm(split_part(action,'.',1),payload);
    when 'receivables','payables' then
      result := (select coalesce(jsonb_agg(d),'[]') from jsonb_array_elements(
        ark.list_documents(case when action='receivables' then 'sale' else 'purchase' end,false)) d
        where d->>'terms'<>'cash' and d->>'reversed_at' is null);
    when 'payment.methods' then
      result := (select coalesce(jsonb_agg(name order by name),'[]') from ark.methods
        where active and name not in ('Crédito directo','Contra entrega'));
    when 'payment.add' then
      select kind into document_kind from ark.documents where id=target;
      if document_kind is null or not ark.allowed(case when document_kind='sale' then 'receivables.pay' else 'payables.pay' end)
      then raise exception 'No tienes permiso para aplicar este pago.'; end if;
      perform ark.pay(target,payload->'payment');
    when 'document.reverse' then perform ark.reverse(target,payload->>'reason');
    when 'orders' then
      result := (select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object(
        'items',(select jsonb_agg(to_jsonb(i)) from ark.order_items i where i.order_id=o.id),
        'history',(select jsonb_agg(to_jsonb(a) order by a.id) from ark.audit a where a.entity=o.id))
        order by o.number desc),'[]') from ark.orders o);
    when 'order.status' then
      update ark.orders set status=payload->>'status' where id=target and
        (status='Pendiente' and payload->>'status' in ('En revisión','Cancelado')
        or status='En revisión' and payload->>'status'='Cancelado'
        or status='Confirmado' and payload->>'status'='En preparación'
        or status='En preparación' and payload->>'status'='Enviado'
        or status='Enviado' and payload->>'status'='Completado');
      if not found then raise exception 'Cambio de estado no disponible.'; end if;
      insert into ark.audit(entity,action,actor) values(target,payload->>'status',auth.uid());
    when 'settings' then
      result := (select to_jsonb(s) || jsonb_build_object(
        'categories',(select coalesce(jsonb_agg(to_jsonb(c) order by name),'[]') from ark.categories c),
        'methods',(select coalesce(jsonb_agg(to_jsonb(m) order by name),'[]') from ark.methods m)) from ark.settings s);
    when 'settings.save' then
      update ark.settings set name=trim(payload->>'name'),whatsapp=coalesce(payload->>'whatsapp',''),
        contact=coalesce(payload->>'contact',''),logo=coalesce(payload->>'logo',''),
        advertising_rate=(payload->>'advertising_rate')::numeric,tax_rate=(payload->>'tax_rate')::numeric;
    when 'lookup.save' then
      record_table := payload->>'table';
      if record_table='categories' then
        insert into ark.categories(id,name) values(coalesce(target,gen_random_uuid()),trim(payload->>'name'))
          on conflict(id) do update set name=excluded.name returning id into target;
      elsif record_table='methods' then
        insert into ark.methods(id,name,active) values(coalesce(target,gen_random_uuid()),trim(payload->>'name'),
          coalesce((payload->>'active')::boolean,true))
          on conflict(id) do update set name=excluded.name,active=excluded.active returning id into target;
      else raise exception 'Lista no disponible.';
      end if;
    when 'expenses' then
      result := jsonb_build_object('categories',(select coalesce(jsonb_agg(to_jsonb(c) order by name),'[]') from ark.expense_categories c),
        'entries',(select coalesce(jsonb_agg(to_jsonb(e) order by e.date desc),'[]') from ark.expenses e
          left join ark.documents d on d.id=e.document_id where d.reversed_at is null));
    when 'expense.add' then
      if not exists(select 1 from ark.expense_categories where active and name=payload->>'category') then
        raise exception 'Categoría de gasto no disponible.';
      end if;
      insert into ark.expenses(id,category,amount,date,notes,actor)
        values(target,payload->>'category',(payload->>'amount')::numeric,(payload->>'date')::date,
          coalesce(payload->>'notes',''),auth.uid()) on conflict(id) do nothing;
    when 'expense.category' then
      insert into ark.expense_categories(id,name,active) values(coalesce(target,gen_random_uuid()),trim(payload->>'name'),
        coalesce((payload->>'active')::boolean,true)) on conflict(id) do update set name=excluded.name,active=excluded.active
        returning id into target;
    when 'warranties' then
      result := jsonb_build_object(
        'entries',(select coalesce(jsonb_agg(to_jsonb(w) || jsonb_build_object('sale',d.number,'sku',v.sku)
          order by w.created_at desc),'[]') from ark.warranties w join ark.documents d on d.id=w.sale_id
          join ark.lots l on l.id=w.replacement_lot join ark.variants v on v.id=l.variant_id),
        'sales',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'number',number) order by number desc),'[]')
          from ark.documents where kind='sale' and reversed_at is null),
        'lots',ark.operations_options('sale',false)->'lots',
        'variants',ark.operations_options('sale',false)->'variants');
    when 'warranty.add' then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,0));
      if exists(select 1 from ark.warranties where id=target) then return jsonb_build_object('id',target); end if;
      perform 1 from ark.documents where id=(payload->>'sale_id')::uuid and kind='sale' and reversed_at is null for update;
      if not found then raise exception 'Venta no disponible.'; end if;
      if length(trim(coalesce(payload->>'notes','')))<3 then raise exception 'Describe el caso de garantía.'; end if;
      units := (payload->>'quantity')::integer;
      lot := (payload->>'replacement_lot')::uuid;
      update ark.lots set available=available-units where id=lot and units>0 and available>=units returning unit_cost into replacement_cost;
      if not found then raise exception 'Stock insuficiente en el lote de reemplazo.'; end if;
      insert into ark.warranties values(target,(payload->>'sale_id')::uuid,lot,units,payload->>'notes',
        coalesce((payload->>'returned')::boolean,false),payload->>'returned_condition',now(),auth.uid());
      insert into ark.movements(lot_id,delta,reason,actor) values(lot,-units,'Reemplazo por garantía',auth.uid());
      if round(replacement_cost*units,2)>0 then
        insert into ark.expenses(category,amount,date,notes,actor) values('Garantías',round(replacement_cost*units,2),
          (now() at time zone 'America/Guatemala')::date,'Reemplazo asociado a garantía ' || target,auth.uid());
      end if;
    when 'staff' then
      result := (select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'email',u.email,'active',s.active,
        'owner',s.owner,'permissions',s.permissions) order by u.email),'[]') from ark.staff s join auth.users u on u.id=s.id);
    when 'staff.update' then
      if (select owner from ark.staff where id=target) or target=auth.uid() then
        raise exception 'El propietario y tu propia cuenta requieren administración separada.';
      end if;
      if 'staff.manage'=any(array(select jsonb_array_elements_text(payload->'permissions')))
        and not exists(select 1 from ark.staff where id=auth.uid() and owner) then
        raise exception 'Solo el propietario puede delegar la gestión de usuarios.';
      end if;
      if not exists(select 1 from ark.staff where id=auth.uid() and owner) and exists(
        select 1 from ark.staff where id=target and 'staff.manage'=any(permissions)) then
        raise exception 'Solo el propietario puede modificar otro gestor de usuarios.';
      end if;
      update ark.staff set active=(payload->>'active')::boolean,
        permissions=array(select jsonb_array_elements_text(payload->'permissions')) where id=target;
  end case;
  return coalesce(result,jsonb_build_object('id',target));
end;
$$;
revoke execute on function public.ark_admin(text,jsonb) from public, anon;
grant execute on function public.ark_admin(text,jsonb) to authenticated;

create function public.ark_enroll_staff(user_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into ark.staff(id) values(user_id) on conflict(id) do nothing;
$$;
revoke execute on function public.ark_enroll_staff(uuid) from public, anon, authenticated;
grant execute on function public.ark_enroll_staff(uuid) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ark-media','ark-media',true,52428800,array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']);

create function public.ark_can_upload() returns boolean
language sql stable security definer set search_path = '' as $$
  select ark.allowed('inventory.edit') or ark.allowed('settings.edit');
$$;
revoke execute on function public.ark_can_upload() from public, anon;
grant execute on function public.ark_can_upload() to authenticated;
create policy ark_upload on storage.objects for insert to authenticated
  with check (bucket_id='ark-media' and (select public.ark_can_upload()));
