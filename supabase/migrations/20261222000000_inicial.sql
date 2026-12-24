-- Usuarios del local. Un usuario nuevo queda INACTIVO hasta que alguien lo habilite.
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  activo boolean not null default false
);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  meta_id text not null unique,          -- id interno del producto en Meta
  retailer_id text not null,             -- "identificador de contenido" en Commerce Manager
  nombre text not null,
  descripcion text not null default '',
  precio numeric(14, 2) not null check (precio >= 0),
  categoria text not null default 'Otros',
  imagen_url text,
  disponible boolean not null default true,
  activo boolean not null default true,  -- false = ya no está en el catálogo de Meta
  fecha_carga timestamptz not null default now(),
  actualizado_at timestamptz not null default now(),
  sync_estado text not null default 'ok' check (sync_estado in ('ok', 'pendiente', 'error')),
  sync_error text,
  sync_handle text,
  campos_pendientes text[] not null default '{}'
);

create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id),
  producto_nombre text not null,
  precio_contado numeric(14, 2) not null,
  forma_pago text not null check (forma_pago in ('contado', 'go_cuotas')),
  cuotas int not null default 1,
  total numeric(14, 2) not null,
  cliente text not null check (length(trim(cliente)) > 0),
  vendedor_id uuid not null references public.perfiles (id),
  vendedor_nombre text not null,
  vendido_at timestamptz not null default now(),
  anulada_at timestamptz,
  anulada_por text,
  check ((forma_pago = 'contado' and cuotas = 1) or (forma_pago = 'go_cuotas' and cuotas in (2, 3, 4)))
);
create index on public.ventas (vendido_at desc);

create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil();

create function public.es_activo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo)
$$;

-- El vendedor, la hora y los importes los pone el servidor, no el celular.
create function public.registrar_venta(p_producto uuid, p_cliente text, p_forma_pago text, p_cuotas int)
returns public.ventas
language plpgsql security definer set search_path = '' as $$
declare
  v_perfil public.perfiles;
  v_prod public.productos;
  v_venta public.ventas;
begin
  select * into v_perfil from public.perfiles where id = auth.uid() and activo;
  if not found then raise exception 'Usuario no habilitado'; end if;
  select * into v_prod from public.productos where id = p_producto;
  if not found then raise exception 'El producto no existe'; end if;

  insert into public.ventas (producto_id, producto_nombre, precio_contado, forma_pago, cuotas, total,
                             cliente, vendedor_id, vendedor_nombre)
  values (v_prod.id, v_prod.nombre, v_prod.precio, p_forma_pago, p_cuotas,
          case when p_forma_pago = 'go_cuotas' then round(v_prod.precio * 1.30) else v_prod.precio end,
          trim(p_cliente), v_perfil.id, v_perfil.nombre)
  returning * into v_venta;
  return v_venta;
end $$;

-- Las ventas no se borran: se anulan y queda registrado quién lo hizo.
create function public.anular_venta(p_venta uuid) returns public.ventas
language plpgsql security definer set search_path = '' as $$
declare
  v_nombre text;
  v_venta public.ventas;
begin
  select nombre into v_nombre from public.perfiles where id = auth.uid() and activo;
  if not found then raise exception 'Usuario no habilitado'; end if;
  update public.ventas set anulada_at = now(), anulada_por = v_nombre
   where id = p_venta and anulada_at is null returning * into v_venta;
  if not found then raise exception 'La venta no existe o ya estaba anulada'; end if;
  return v_venta;
end $$;

-- Vuelca lo leído de Meta. No pisa ediciones sin confirmar ni hechas después de p_inicio.
create function public.aplicar_catalogo(p_items jsonb, p_ids text[], p_inicio timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.productos as p
    (meta_id, retailer_id, nombre, descripcion, precio, categoria, imagen_url, disponible)
  select i.meta_id, i.retailer_id, i.nombre, i.descripcion, i.precio, i.categoria, i.imagen_url, i.disponible
    from jsonb_to_recordset(p_items) as i(meta_id text, retailer_id text, nombre text, descripcion text,
         precio numeric, categoria text, imagen_url text, disponible boolean)
  on conflict (meta_id) do update set
    retailer_id = excluded.retailer_id, nombre = excluded.nombre, descripcion = excluded.descripcion,
    precio = excluded.precio, imagen_url = excluded.imagen_url, disponible = excluded.disponible, activo = true
  where p.sync_estado = 'ok' and p.actualizado_at < p_inicio;

  -- Una respuesta vacía casi seguro es un error: no ocultar todo el catálogo por eso.
  if cardinality(p_ids) > 0 then
    update public.productos set activo = false where activo and not (meta_id = any (p_ids));
  end if;
end $$;

alter table public.perfiles enable row level security;
alter table public.productos enable row level security;
alter table public.ventas enable row level security;
create policy leer on public.perfiles for select to authenticated using (id = (select auth.uid()));
create policy leer on public.productos for select to authenticated using ((select public.es_activo()));
create policy leer on public.ventas for select to authenticated using ((select public.es_activo()));

-- La app solo lee; toda escritura pasa por las funciones.
revoke all on public.perfiles, public.productos, public.ventas from anon, authenticated;
grant select on public.perfiles, public.productos, public.ventas to authenticated;
grant all on public.perfiles, public.productos, public.ventas to service_role;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.es_activo() to authenticated;
grant execute on function public.registrar_venta(uuid, text, text, int) to authenticated;
grant execute on function public.anular_venta(uuid) to authenticated;
grant execute on function public.aplicar_catalogo(jsonb, text[], timestamptz) to service_role;
