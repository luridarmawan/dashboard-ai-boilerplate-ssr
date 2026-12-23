import { writeAudit } from '@core/auth';
import { errorResponses, fail, OkSchema, ok } from '@core/contracts';
import { inArray, schema, unsafeAcrossTenants } from '@core/db';
import { modules } from '@core/module-kit/registry';
import { GLOBAL } from '@core/settings';
import { Elysia, t } from 'elysia';
import { moduleCatalog } from '../module-catalog.ts';
import { notify } from '../notifications.ts';
import { type AuthState, clientIp } from '../plugins/auth.ts';
import { requestContext } from '../plugins/request-context.ts';
import { permission, tenantContext } from '../plugins/tenancy.ts';
import { emit, getBus, moduleState } from '../services.ts';

/**
 * Installed modules and their per-tenant state (PRD G-8; Appendix A `module`), plus what the
 * admin UI needs to judge them (G-14): source & version, what each contributes (counted by
 * `modules:sync`, never guessed here), and load/run health — the last status of every job the
 * module declared (from `scheduler_jobs`, cluster-wide) and the hooks that threw on THIS
 * instance (kept in memory by the event bus; other instances log the same to their own log).
 */
const Localized = t.Object({ id: t.String(), en: t.String() });
const Contributes = t.Object({
  tables: t.Integer(),
  permissions: t.Integer(),
  menu: t.Integer(),
  config: t.Integer(),
  api: t.Boolean(),
  pages: t.Integer(),
  publicRoutes: t.Integer(),
  csrfExempt: t.Integer(),
  widgets: t.Integer(),
  hooks: t.Array(t.String()),
  jobs: t.Array(t.String()),
  tools: t.Array(t.String()),
  mqtt: t.Array(t.String()),
  passwords: t.Array(t.String()),
  themes: t.Integer(),
  layouts: t.Integer(),
  iconSets: t.Integer(),
});
const JobHealth = t.Object({
  name: t.String(),
  lastStatus: t.Nullable(t.String()),
  lastRunAt: t.Nullable(t.String()),
  lastError: t.Nullable(t.String()),
});
const HookFailureView = t.Object({
  event: t.String(),
  error: t.String(),
  at: t.String(),
  requestId: t.Nullable(t.String()),
});
const ModuleView = t.Object({
  name: t.String(),
  ns: t.String(),
  version: t.String(),
  source: t.String(),
  path: t.String(),
  description: t.Nullable(Localized),
  contributes: Contributes,
  globalEnabled: t.Boolean(),
  tenantEnabled: t.Nullable(t.Boolean()),
  effective: t.Boolean(),
  health: t.Object({
    /** ok | failed | unknown — failed when any job failed last or a hook threw recently. */
    status: t.String(),
    jobs: t.Array(JobHealth),
    hookFailures: t.Array(HookFailureView),
  }),
});

function actor(auth: AuthState | null): AuthState {
  if (!auth) throw new Error('guard missing');
  return auth;
}

const CatalogEntryView = t.Object({
  name: t.String(),
  version: t.String(),
  description: t.Nullable(Localized),
  repo: t.String(),
  ref: t.String(),
  path: t.Nullable(t.String()),
  bundled: t.Boolean(),
  homepage: t.Nullable(t.String()),
  engines: t.Object({ core: t.String() }),
  tags: t.Array(t.String()),
  /** installed | update | available | incompatible */
  status: t.String(),
  installedVersion: t.Nullable(t.String()),
  installCommand: t.Nullable(t.String()),
});

export const moduleDomain = new Elysia({ name: 'module', prefix: '/module', tags: ['module'] })
  .use(requestContext)
  .use(tenantContext)
  // ---- catalog (G-16): browse what can be installed; installing stays a build-time command ----
  .get(
    '/catalog',
    async ({ auth }) => {
      actor(auth);
      return ok(await moduleCatalog());
    },
    {
      beforeHandle: permission('module.manage'),
      response: {
        200: OkSchema(
          t.Object({
            source: t.String(),
            url: t.Nullable(t.String()),
            fetchedAt: t.String(),
            coreVersion: t.Nullable(t.String()),
            error: t.Nullable(t.String()),
            entries: t.Array(CatalogEntryView),
          }),
        ),
        ...errorResponses,
      },
      detail: {
        summary: 'Module catalog',
        description: 'Catalog entries with their install status and install command.',
      },
    },
  )
  .get(
    '/enabled',
    async ({ tenantState }) => {
      // Anonymous allowed: the web shell needs it to hide menus/widgets/themes of disabled modules (G-8).
      const enabled = await moduleState.enabledFor(tenantState?.clientId ?? null);
      return ok(
        modules.filter((m) => enabled.has(m.name)).map((m) => ({ name: m.name, ns: m.ns })),
      );
    },
    {
      response: {
        200: OkSchema(t.Array(t.Object({ name: t.String(), ns: t.String() }))),
        ...errorResponses,
      },
      detail: {
        summary: 'List enabled modules',
        description:
          'Names and namespaces of modules enabled for the active tenant. No session needed.',
      },
    },
  )
  .get(
    '/',
    async ({ auth, tenantState }) => {
      actor(auth);
      const states = await moduleState.listFor(tenantState?.clientId ?? null);
      const jobNames = modules.flatMap((m) => [...m.contributes.jobs]);
      const jobRows = jobNames.length
        ? await unsafeAcrossTenants()
            .select({
              name: schema.schedulerJobs.name,
              lastStatus: schema.schedulerJobs.last_status,
              lastRunAt: schema.schedulerJobs.last_run_at,
              lastError: schema.schedulerJobs.last_error,
            })
            .from(schema.schedulerJobs)
            .where(inArray(schema.schedulerJobs.name, jobNames))
        : [];
      const bus = getBus();
      return ok(
        modules.map((m) => {
          const s = states.find((x) => x.module === m.name);
          const jobs = m.contributes.jobs.map((name) => {
            const row = jobRows.find((r) => r.name === name);
            return {
              name,
              lastStatus: row?.lastStatus ?? null,
              lastRunAt: row?.lastRunAt?.toISOString() ?? null,
              lastError: row?.lastError ?? null,
            };
          });
          const hookFailures = (bus?.failures(m.name) ?? []).slice(0, 10).map((f) => ({
            event: f.event,
            error: f.error,
            at: f.at.toISOString(),
            requestId: f.requestId,
          }));
          const failed = jobs.some((j) => j.lastStatus === 'failed') || hookFailures.length > 0;
          const known = jobs.some((j) => j.lastStatus !== null) || hookFailures.length > 0;
          return {
            name: m.name,
            ns: m.ns,
            version: m.version,
            source: m.source,
            path: m.path,
            description: m.description,
            contributes: {
              ...m.contributes,
              hooks: [...m.contributes.hooks],
              jobs: [...m.contributes.jobs],
              mqtt: [...m.contributes.mqtt],
              passwords: [...m.contributes.passwords],
              tools: [...m.contributes.tools],
            },
            globalEnabled: s?.globalEnabled ?? true,
            tenantEnabled: s?.tenantEnabled ?? null,
            effective: s?.effective ?? true,
            health: { status: failed ? 'failed' : known ? 'ok' : 'unknown', jobs, hookFailures },
          };
        }),
      );
    },
    {
      beforeHandle: permission('module.read'),
      response: { 200: OkSchema(t.Array(ModuleView)), ...errorResponses },
      detail: {
        summary: 'List installed modules',
        description: 'Source, version, contributions, global/tenant state and health.',
      },
    },
  )
  .put(
    '/:id/enabled',
    async ({ auth, params, body, set, request, server, requestId, tenantState }) => {
      const a = actor(auth);
      const mod = modules.find((m) => m.name === params.id || m.ns === params.id);
      if (!mod) {
        set.status = 404;
        return fail('not_found', 'Modul tidak terpasang', requestId);
      }
      const clientId = body.scope === 'global' ? null : (tenantState?.clientId ?? null);
      if (body.scope === 'global' && !a.user.is_superadmin) {
        set.status = 403;
        return fail(
          'forbidden',
          'Hanya superadmin yang boleh mengubah status modul global',
          requestId,
        );
      }
      if (body.enabled === null) {
        if (!clientId) {
          set.status = 422;
          return fail(
            'validation_failed',
            'Lingkup global tidak punya penimpaan untuk dihapus',
            requestId,
          );
        }
        await moduleState.clearOverride(clientId, mod.name);
      } else {
        await moduleState.setEnabled(clientId, mod.name, body.enabled, a.user.id);
      }
      await writeAudit(unsafeAcrossTenants(), {
        clientId,
        actorId: a.user.id,
        action: 'module.toggle',
        resource: 'module',
        resourceId: mod.name,
        ip: clientIp(request, server),
        requestId,
        after: { enabled: body.enabled, scope: clientId ?? GLOBAL },
      });
      if (clientId) {
        emit(
          'module.toggled',
          { module: mod.name, clientId, enabled: body.enabled ?? true },
          { requestId },
        );
        await notify({
          clientId,
          permission: 'module.manage',
          excludeUserIds: [a.user.id],
          type: 'module.toggled',
          title:
            body.enabled === null
              ? `Modul ${mod.name} kembali mengikuti state global`
              : `Modul ${mod.name} ${body.enabled ? 'diaktifkan' : 'dinonaktifkan'}`,
          body: `Oleh ${a.user.name}.`,
          link: '/modules',
        });
      }
      const states = await moduleState.listFor(clientId);
      return ok(
        states.find((s) => s.module === mod.name) ?? {
          module: mod.name,
          globalEnabled: true,
          tenantEnabled: null,
          effective: true,
        },
      );
    },
    {
      beforeHandle: permission('module.manage'),
      params: t.Object({ id: t.String({ maxLength: 64 }) }),
      body: t.Object({
        /** null removes the tenant override (falls back to global). */
        enabled: t.Nullable(t.Boolean()),
        scope: t.Optional(t.Union([t.Literal('tenant'), t.Literal('global')])),
      }),
      response: {
        200: OkSchema(
          t.Object({
            module: t.String(),
            globalEnabled: t.Boolean(),
            tenantEnabled: t.Nullable(t.Boolean()),
            effective: t.Boolean(),
          }),
        ),
        ...errorResponses,
      },
      detail: {
        summary: 'Enable or disable a module',
        description: 'For the tenant or globally. Its menu, routes, widgets and themes follow.',
      },
    },
  );
