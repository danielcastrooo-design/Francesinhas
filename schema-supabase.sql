-- App de francesinhas: contas, avaliações por critério, favoritas e Top da comunidade.
-- Colar no SQL Editor do Supabase e executar uma vez.

-- 1. Perfis (um por conta). O nome público NÃO usa o email.
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 40),
  criado_em timestamptz not null default now()
);

-- 2. Casas: só o identificador do Google Places (place_id).
-- Nome, morada e coordenadas vêm do Google na hora de mostrar (os termos da Google
-- limitam durante quanto tempo se podem guardar esses dados).
create table public.casas (
  id text primary key check (char_length(id) between 10 and 200),
  criado_em timestamptz not null default now()
);

-- 3. Avaliações: uma por pessoa e por casa, de 1 a 5 em passos de 0,5.
create table public.avaliacoes (
  id bigint generated always as identity primary key,
  casa_id text not null references public.casas (id) on delete cascade,
  utilizador_id uuid not null references public.perfis (id) on delete cascade,
  molho numeric(2,1) not null check (molho between 1 and 5 and molho * 2 = trunc(molho * 2)),
  carne numeric(2,1) not null check (carne between 1 and 5 and carne * 2 = trunc(carne * 2)),
  queijo numeric(2,1) not null check (queijo between 1 and 5 and queijo * 2 = trunc(queijo * 2)),
  pao numeric(2,1) not null check (pao between 1 and 5 and pao * 2 = trunc(pao * 2)),
  custo_beneficio numeric(2,1) not null check (custo_beneficio between 1 and 5 and custo_beneficio * 2 = trunc(custo_beneficio * 2)),
  comentario text check (char_length(comentario) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (casa_id, utilizador_id)
);
create index avaliacoes_casa_idx on public.avaliacoes (casa_id);

-- 4. Favoritas
create table public.favoritas (
  utilizador_id uuid not null references public.perfis (id) on delete cascade,
  casa_id text not null references public.casas (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (utilizador_id, casa_id)
);

-- 5. Top da comunidade. A pontuação pesa o número de votos: uma casa com um só 5 não
-- ultrapassa uma com muitos votos bons (3 votos "fantasma" com nota 3,5).
create view public.top_casas with (security_invoker = on) as
select
  a.casa_id,
  count(*)::int as n,
  round(avg(a.molho), 2) as molho,
  round(avg(a.carne), 2) as carne,
  round(avg(a.queijo), 2) as queijo,
  round(avg(a.pao), 2) as pao,
  round(avg(a.custo_beneficio), 2) as custo_beneficio,
  round(avg((a.molho + a.carne + a.queijo + a.pao + a.custo_beneficio) / 5.0), 2) as media,
  round((count(*) * avg((a.molho + a.carne + a.queijo + a.pao + a.custo_beneficio) / 5.0) + 3 * 3.5) / (count(*) + 3), 2) as pontuacao
from public.avaliacoes a
group by a.casa_id;

-- 6. Criar o perfil automaticamente quando alguém cria conta.
create function public.novo_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome) values (new.id, 'Provador ' || substr(new.id::text, 1, 4));
  return new;
end $$;

create trigger ao_criar_utilizador after insert on auth.users
for each row execute function public.novo_perfil();

-- 7. Atualizar a data de edição das avaliações.
create function public.toca_atualizado() returns trigger
language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

create trigger avaliacoes_atualizado before update on public.avaliacoes
for each row execute function public.toca_atualizado();

-- 8. Segurança (RLS): todos leem avaliações e perfis; cada pessoa só escreve o que é seu.
alter table public.perfis enable row level security;
alter table public.casas enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.favoritas enable row level security;

create policy "perfis visiveis" on public.perfis for select using (true);
create policy "editar o proprio perfil" on public.perfis for update
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "casas visiveis" on public.casas for select using (true);
create policy "registar casas" on public.casas for insert to authenticated with check (true);

create policy "avaliacoes visiveis" on public.avaliacoes for select using (true);
create policy "avaliar como o proprio" on public.avaliacoes for insert to authenticated
  with check ((select auth.uid()) = utilizador_id);
create policy "editar a propria avaliacao" on public.avaliacoes for update to authenticated
  using ((select auth.uid()) = utilizador_id) with check ((select auth.uid()) = utilizador_id);
create policy "apagar a propria avaliacao" on public.avaliacoes for delete to authenticated
  using ((select auth.uid()) = utilizador_id);

create policy "ver as proprias favoritas" on public.favoritas for select to authenticated
  using ((select auth.uid()) = utilizador_id);
create policy "gerir as proprias favoritas" on public.favoritas for all to authenticated
  using ((select auth.uid()) = utilizador_id) with check ((select auth.uid()) = utilizador_id);

-- Exemplos de consultas:
--   Top geral:   select * from public.top_casas order by pontuacao desc limit 20;
--   Top molho:   select casa_id, round((n * molho + 3 * 3.5) / (n + 3), 2) as pontuacao
--                from public.top_casas order by pontuacao desc limit 20;
