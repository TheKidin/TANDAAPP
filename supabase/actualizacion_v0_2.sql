-- Ejecuta este script una sola vez en el SQL Editor de tu proyecto en Supabase.
-- Es seguro correrlo de nuevo (usa IF NOT EXISTS / CREATE OR REPLACE) y no borra datos existentes.

-- 1. Nuevos campos en "tandas": datos bancarios del organizador y código de invitación.
alter table public.tandas
  add column if not exists codigo text default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  add column if not exists organizador_nombre text,
  add column if not exists banco text,
  add column if not exists clabe text,
  add column if not exists titular text;

update public.tandas
set codigo = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
where codigo is null or trim(codigo) = '';

create unique index if not exists idx_tandas_codigo_unico
  on public.tandas (upper(codigo))
  where codigo is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tandas_clabe_18_digitos'
  ) then
    alter table public.tandas
      add constraint tandas_clabe_18_digitos
      check (clabe is null or clabe ~ '^\d{18}$');
  end if;
end $$;

-- 2. Vincular un participante de "personas" con una cuenta real de usuario.
alter table public.personas
  add column if not exists usuario_id uuid references auth.users(id) on delete set null;

create unique index if not exists idx_personas_tanda_usuario
  on public.personas (tanda_id, usuario_id)
  where usuario_id is not null;

-- 3. Estado y referencia opcional en "pagos" ('reportado' por participante, 'confirmado' por organizador).
alter table public.pagos
  add column if not exists estado text not null default 'confirmado',
  add column if not exists referencia text,
  add column if not exists reportado_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'pagos_estado_valido'
  ) then
    alter table public.pagos
      add constraint pagos_estado_valido
      check (estado in ('reportado', 'confirmado'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'pagos_referencia_largo'
  ) then
    alter table public.pagos
      add constraint pagos_referencia_largo
      check (referencia is null or char_length(referencia) <= 60);
  end if;
end $$;

-- 4. Funciones RPC seguras para el apartado "Participo".

create or replace function public.buscar_tanda_por_codigo(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tanda record;
  v_ya uuid;
  v_lugares jsonb;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select id, nombre, organizador_nombre, cuota, frecuencia, inicio
    into v_tanda
  from public.tandas
  where upper(codigo) = upper(trim(coalesce(p_codigo, '')))
  limit 1;

  if not found then
    return null;
  end if;

  select id into v_ya
  from public.personas
  where tanda_id = v_tanda.id and usuario_id = v_uid
  limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'nombre', p.nombre,
    'orden', p.orden
  ) order by p.orden), '[]'::jsonb)
    into v_lugares
  from public.personas p
  where p.tanda_id = v_tanda.id and p.usuario_id is null;

  return jsonb_build_object(
    'id', v_tanda.id,
    'nombre', v_tanda.nombre,
    'organizador_nombre', v_tanda.organizador_nombre,
    'cuota', v_tanda.cuota,
    'frecuencia', v_tanda.frecuencia,
    'inicio', v_tanda.inicio,
    'ya_unido', v_ya is not null,
    'lugares', v_lugares
  );
end;
$$;

create or replace function public.unirse_a_tanda(p_codigo text, p_persona_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tanda_id uuid;
  v_existente uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select id into v_tanda_id
  from public.tandas
  where upper(codigo) = upper(trim(coalesce(p_codigo, '')))
  limit 1;

  if v_tanda_id is null then
    raise exception 'No encontramos ninguna tanda con ese código.';
  end if;

  select id into v_existente
  from public.personas
  where tanda_id = v_tanda_id and usuario_id = v_uid
  limit 1;

  if v_existente is not null then
    return jsonb_build_object('ok', true, 'tanda_id', v_tanda_id, 'persona_id', v_existente);
  end if;

  update public.personas
  set usuario_id = v_uid
  where id = p_persona_id
    and tanda_id = v_tanda_id
    and usuario_id is null;

  if not found then
    raise exception 'Ese lugar ya fue tomado o no existe.';
  end if;

  return jsonb_build_object('ok', true, 'tanda_id', v_tanda_id, 'persona_id', p_persona_id);
end;
$$;

create or replace function public.salirse_de_tanda(p_tanda_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  update public.personas
  set usuario_id = null
  where tanda_id = p_tanda_id and usuario_id = v_uid;
end;
$$;

create or replace function public.mis_participaciones()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select coalesce(jsonb_agg(item order by item->'tanda'->>'created_at'), '[]'::jsonb)
    into v_res
  from (
    select jsonb_build_object(
      'tanda', jsonb_build_object(
        'id', t.id,
        'created_at', t.created_at,
        'nombre', t.nombre,
        'cuota', t.cuota,
        'inicio', t.inicio,
        'frecuencia', t.frecuencia,
        'tope', t.tope,
        'dias_envio', t.dias_envio,
        'organizador_nombre', t.organizador_nombre,
        'banco', t.banco,
        'clabe', t.clabe,
        'titular', t.titular
      ),
      'persona', jsonb_build_object(
        'id', p.id,
        'nombre', p.nombre,
        'orden', p.orden
      ),
      'turno', (
        select count(*)::int
        from public.personas p2
        where p2.tanda_id = t.id
          and (p2.orden < p.orden or (p2.orden = p.orden and p2.id <= p.id))
      ),
      'total_personas', (
        select count(*)::int
        from public.personas p3
        where p3.tanda_id = t.id
      ),
      'pagos', coalesce((
        select jsonb_agg(jsonb_build_object(
          'ronda', g.ronda,
          'estado', g.estado,
          'referencia', g.referencia,
          'reportado_at', g.reportado_at
        ) order by g.ronda)
        from public.pagos g
        where g.persona_id = p.id
      ), '[]'::jsonb)
    ) as item
    from public.personas p
    join public.tandas t on t.id = p.tanda_id
    where p.usuario_id = v_uid
  ) sub;

  return v_res;
end;
$$;

create or replace function public.reportar_pago(
  p_persona_id uuid,
  p_ronda int,
  p_referencia text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ref text;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  if p_ronda is null or p_ronda < 1 then
    raise exception 'Ronda no válida.';
  end if;
  if not exists (
    select 1 from public.personas
    where id = p_persona_id and usuario_id = v_uid
  ) then
    raise exception 'No tienes permiso para reportar este pago.';
  end if;
  if exists (
    select 1 from public.pagos
    where persona_id = p_persona_id and ronda = p_ronda and estado = 'confirmado'
  ) then
    raise exception 'Este pago ya fue confirmado por el organizador.';
  end if;

  v_ref := nullif(trim(left(regexp_replace(coalesce(p_referencia, ''), '\s+', ' ', 'g'), 60)), '');

  delete from public.pagos
  where persona_id = p_persona_id and ronda = p_ronda and estado = 'reportado';

  insert into public.pagos (persona_id, ronda, estado, referencia, reportado_at)
  values (p_persona_id, p_ronda, 'reportado', v_ref, now());
end;
$$;

create or replace function public.cancelar_reporte_pago(p_persona_id uuid, p_ronda int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  if not exists (
    select 1 from public.personas
    where id = p_persona_id and usuario_id = v_uid
  ) then
    raise exception 'No tienes permiso.';
  end if;

  delete from public.pagos
  where persona_id = p_persona_id and ronda = p_ronda and estado = 'reportado';
end;
$$;

revoke all on function public.buscar_tanda_por_codigo(text) from public, anon;
revoke all on function public.unirse_a_tanda(text, uuid) from public, anon;
revoke all on function public.salirse_de_tanda(uuid) from public, anon;
revoke all on function public.mis_participaciones() from public, anon;
revoke all on function public.reportar_pago(uuid, int, text) from public, anon;
revoke all on function public.cancelar_reporte_pago(uuid, int) from public, anon;

grant execute on function public.buscar_tanda_por_codigo(text) to authenticated;
grant execute on function public.unirse_a_tanda(text, uuid) to authenticated;
grant execute on function public.salirse_de_tanda(uuid) to authenticated;
grant execute on function public.mis_participaciones() to authenticated;
grant execute on function public.reportar_pago(uuid, int, text) to authenticated;
grant execute on function public.cancelar_reporte_pago(uuid, int) to authenticated;
