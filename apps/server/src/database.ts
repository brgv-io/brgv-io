/* The database: plain Postgres, which only this server touches (W-009). Tables for what is listed and searched
   (worlds, rounds, versions, elements in progress, the builds of them Bhargav approved, plans); each round's record is one JSON document inside it (W-019). Nothing is deleted, only
   archived (W-017): the database itself refuses a delete, and refuses to change what a round or a version holds. */
import pg from 'pg'

/** What a query runs on: the pool, or one transaction's connection. */
export interface Queries {
  query<Row extends pg.QueryResultRow = Record<string, unknown>>(text: string, values?: readonly unknown[]): Promise<pg.QueryResult<Row>>
}

export class Database implements Queries {
  readonly #pool: pg.Pool

  constructor(url: string) {
    this.#pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 })
    // A connection that drops while idle is not a failed call: the pool makes a new one for the next.
    this.#pool.on('error', error => console.error(`The database dropped an idle connection: ${error.message}`))
  }

  query<Row extends pg.QueryResultRow = Record<string, unknown>>(text: string, values?: readonly unknown[]) {
    return this.#pool.query<Row>(text, values as unknown[])
  }

  /** Runs `work` in one transaction: all of it is saved, or none. */
  async transaction<T>(work: (q: Queries) => Promise<T>): Promise<T> {
    const client = await this.#pool.connect()
    try {
      await client.query('begin')
      const done = await work(client)
      await client.query('commit')
      return done
    } catch (error) {
      await client.query('rollback').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  close() {
    return this.#pool.end()
  }
}

/** Whether an error means the database cannot be reached, rather than a call gone wrong. */
export function isDatabaseDown(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code === 'string' && (['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ECONNRESET', 'EHOSTUNREACH'].includes(code) || code.startsWith('08') || code === '57P01' || code === '57P03')) return true
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' && /Connection terminated|timeout exceeded when trying to connect/i.test(message)
}

/** Waits for the database to answer, for at most `seconds`: in its container it starts beside the server. */
export async function reach(database: Database, seconds = 60): Promise<void> {
  const until = Date.now() + seconds * 1000
  for (;;) {
    try {
      await database.query('select 1')
      return
    } catch (error) {
      if (!isDatabaseDown(error) || Date.now() > until) throw error
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }
}

/** The database's shape, one step per change, in order. A step is never edited once it has run anywhere: a change
 * is a new step. */
export const MIGRATIONS: readonly { readonly says: string; readonly sql: string }[] = [
  {
    says: 'Worlds with their Briefs, rounds with their records, and world versions. Nothing is deleted.',
    sql: `
      create table worlds (
        id text primary key,
        name text not null,
        description text not null,
        refs text[] not null default '{}',
        revision integer not null check (revision >= 1),
        brief_saved_at timestamptz not null,
        made_at timestamptz not null,
        changed_at timestamptz not null,
        archived_at timestamptz
      );

      create table rounds (
        id uuid primary key,
        seq bigint generated always as identity unique,
        world text not null references worlds (id),
        name text not null,
        step text not null,
        saved_by text not null,
        saved_at timestamptz not null,
        from_round uuid references rounds (id),
        uses jsonb not null,
        still text,
        check_numbers jsonb,
        format integer not null,
        record jsonb not null
      );
      create index rounds_newest on rounds (world, seq desc);

      create table versions (
        world text not null references worlds (id),
        number integer not null check (number >= 1),
        round uuid not null references rounds (id),
        made_at timestamptz not null,
        shipping text not null check (shipping in ('not shipped', 'shipping', 'shipped')),
        pull_request text,
        primary key (world, number)
      );

      create function brgv_nothing_is_deleted() returns trigger language plpgsql as $$
      begin
        raise exception 'Nothing is deleted from %: a world is archived, and rounds and versions stay (W-017).', tg_table_name;
      end $$;
      create trigger worlds_kept before delete or truncate on worlds for each statement execute function brgv_nothing_is_deleted();
      create trigger rounds_kept before delete or truncate on rounds for each statement execute function brgv_nothing_is_deleted();
      create trigger versions_kept before delete or truncate on versions for each statement execute function brgv_nothing_is_deleted();

      create function brgv_world_keeps_its_id() returns trigger language plpgsql as $$
      begin
        if new.id <> old.id or new.made_at <> old.made_at then
          raise exception 'A world keeps its id and when it was made.';
        end if;
        return new;
      end $$;
      create trigger worlds_id_kept before update on worlds for each row execute function brgv_world_keeps_its_id();

      create function brgv_round_holds() returns trigger language plpgsql as $$
      begin
        if (new.id, new.seq, new.world, new.step, new.saved_by, new.saved_at, new.from_round, new.uses, new.check_numbers, new.format, new.record)
          is distinct from (old.id, old.seq, old.world, old.step, old.saved_by, old.saved_at, old.from_round, old.uses, old.check_numbers, old.format, old.record)
          or (old.still is not null and new.still is distinct from old.still) then
          raise exception 'What a round holds never changes: only its name, and its still once, when it is drawn.';
        end if;
        return new;
      end $$;
      create trigger rounds_hold before update on rounds for each row execute function brgv_round_holds();

      create function brgv_version_holds() returns trigger language plpgsql as $$
      begin
        if (new.world, new.number, new.round, new.made_at) is distinct from (old.world, old.number, old.round, old.made_at) then
          raise exception 'A world version never changes: only where it stands on its way to git.';
        end if;
        return new;
      end $$;
      create trigger versions_hold before update on versions for each row execute function brgv_version_holds();
    `,
  },
  {
    says: 'Stills: each picture the renderer drew, under what it was drawn from, so the same is drawn once. Nothing is deleted.',
    sql: `
      create table stills (
        key text primary key,
        drawing text not null,
        picture text not null,
        numbers jsonb not null,
        drawn_at timestamptz not null
      );
      create trigger stills_kept before delete or truncate on stills for each statement execute function brgv_nothing_is_deleted();
    `,
  },
  {
    says: 'Elements in progress: each with its name, its one line, and the latest code and controls sent for it. Nothing is deleted.',
    sql: `
      create table elements (
        id text primary key,
        seq bigint generated always as identity unique,
        name text not null,
        says text not null,
        registered_by text not null,
        registered_at timestamptz not null,
        build integer not null default 0 check (build >= 0),
        code text not null default '',
        -- json, not jsonb: the controls keep the order they were sent in, which is the order they are shown in.
        controls json not null default '{}',
        pushed_by text,
        changed_at timestamptz not null,
        archived_at timestamptz
      );
      create trigger elements_kept before delete or truncate on elements for each statement execute function brgv_nothing_is_deleted();

      create function brgv_element_keeps_its_id() returns trigger language plpgsql as $$
      begin
        if (new.id, new.seq, new.registered_by, new.registered_at) is distinct from (old.id, old.seq, old.registered_by, old.registered_at) or new.build < old.build then
          raise exception 'An element keeps its id, who registered it and when, and its build only goes up.';
        end if;
        return new;
      end $$;
      create trigger elements_id_kept before update on elements for each row execute function brgv_element_keeps_its_id();
    `,
  },
  {
    says: "Saved versions of elements: an element at one set of control values, in one look, under a name. Nothing is deleted.",
    sql: `
      create table element_saves (
        -- The element's id: one of the kit's, which the database does not hold, or one in progress.
        element text not null,
        id text not null,
        seq bigint generated always as identity unique,
        name text not null,
        -- json, not jsonb: the values keep the order of the controls they were saved from.
        settings json not null,
        look json not null,
        saved_by text not null,
        saved_at timestamptz not null,
        archived_at timestamptz,
        primary key (element, id)
      );
      create trigger element_saves_kept before delete or truncate on element_saves for each statement execute function brgv_nothing_is_deleted();
    `,
  },
  {
    says: "Plans: a world's plans, numbered as they are registered, each whole and never changed but for Bhargav's yes. Nothing is deleted.",
    sql: `
      create table plans (
        world text not null references worlds (id),
        number integer not null check (number >= 1),
        -- json, not jsonb: the elements, the places and what was assumed keep the order they were sent in.
        plan json not null,
        registered_by text not null,
        registered_at timestamptz not null,
        approved_at timestamptz,
        primary key (world, number)
      );
      create trigger plans_kept before delete or truncate on plans for each statement execute function brgv_nothing_is_deleted();

      create function brgv_plan_is_kept_whole() returns trigger language plpgsql as $$
      begin
        if (new.world, new.number, new.plan::text, new.registered_by, new.registered_at) is distinct from (old.world, old.number, old.plan::text, old.registered_by, old.registered_at)
          or (old.approved_at is not null and new.approved_at is distinct from old.approved_at) then
          raise exception 'A plan never changes: it is approved once, and a change is a new plan.';
        end if;
        return new;
      end $$;
      create trigger plans_kept_whole before update on plans for each row execute function brgv_plan_is_kept_whole();
    `,
  },
  {
    says: "Element approvals: each build of an element Bhargav approved, with its code and controls as they were, and who approved it and when. Only ever added to: nothing is changed or deleted.",
    sql: `
      create table element_approvals (
        element text not null references elements (id),
        build integer not null check (build >= 1),
        seq bigint generated always as identity unique,
        code text not null check (code <> ''),
        -- json, not jsonb: the controls keep the order they were sent in, which is the order they are shown in.
        controls json not null,
        approved_by text not null,
        approved_at timestamptz not null,
        primary key (element, build)
      );
      create trigger element_approvals_kept before delete or truncate on element_approvals for each statement execute function brgv_nothing_is_deleted();

      create function brgv_approval_never_changes() returns trigger language plpgsql as $$
      begin
        raise exception 'An approval never changes: a newer build is approved in its own row (W-047).';
      end $$;
      create trigger element_approvals_hold before update on element_approvals for each row execute function brgv_approval_never_changes();
    `,
  },
]

/** Brings the database's shape up to date, one step at a time, each in its own transaction. Safe to run on every
 * start, and from two servers at once: a lock lets one do it. */
export async function migrate(database: Database): Promise<number> {
  return database.transaction(async q => {
    await q.query('select pg_advisory_xact_lock(4242)')
    await q.query('create table if not exists migrations (step integer primary key, says text not null, ran_at timestamptz not null default now())')
    const ran = new Set((await q.query<{ step: number }>('select step from migrations')).rows.map(row => row.step))
    let count = 0
    for (const [at, migration] of MIGRATIONS.entries()) {
      const step = at + 1
      if (ran.has(step)) continue
      await q.query(migration.sql)
      await q.query('insert into migrations (step, says) values ($1, $2)', [step, migration.says])
      count++
    }
    return count
  })
}
