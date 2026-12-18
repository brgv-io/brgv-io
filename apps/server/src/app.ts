/* brgv.io's server as one Nest application (W-027): a Nest module for each file of the menu, the "who's calling"
   guard in front of every function, nestjs-zod holding arguments and answers to the menu, and one filter that keeps
   every answer in the menu's shape. Before any of that, a call must be addressed to one of the server's own names,
   come from a page that may call it, and be JSON. */
import 'reflect-metadata'
import { Controller, Get, Module, SetMetadata, type DynamicModule, type INestApplication, type LogLevel } from '@nestjs/common'
import { NestFactory, Reflector } from '@nestjs/core'
import express, { type NextFunction, type Request, type Response } from 'express'
import { ZodSerializerInterceptor } from 'nestjs-zod'
import { CALLER_HEADER, menu } from '@brgv/api'
import { PICTURE_MOST } from '@brgv/api/pictures'
import { AnswersFilter } from './answers.ts'
import { ANY_CALLER_METADATA, CallerGuard } from './caller.ts'
import { CORE, type Core } from './core.ts'
import { CALL } from './menu.ts'
import { ElementsModule } from './modules/elements.ts'
import { LibraryModule } from './modules/library.ts'
import { PicturesModule } from './modules/pictures.ts'
import { PlansModule } from './modules/plans.ts'
import { ReferencesModule } from './modules/references.ts'
import { RoundsModule } from './modules/rounds.ts'
import { StatusModule } from './modules/status.ts'
import { StillsModule } from './modules/stills.ts'
import { drawPage } from './stills.ts'
import { VersionsModule } from './modules/versions.ts'
import { WorldsModule } from './modules/worlds.ts'
import { STATUS } from './refusal.ts'

/** Who may reach the server, besides what the network lets through. */
export interface Doors {
  /** The host names a call may be addressed to. */
  readonly hosts: readonly string[]
  /** The browser origins that may call. */
  readonly origins: readonly string[]
}

/** The label the container's health check calls with. Its calls are not written to the log, which they would fill. */
export const HEALTH_CHECK = 'Health check'

/** The most a call's body may hold: one picture at its largest, in base64, and room for a record beside it. */
export const BODY_MOST = Math.ceil(PICTURE_MOST / 3) * 4 + 2 * 1024 * 1024

/** The whole menu as JSON, for Hyperbase's gate and anyone who asks (W-026). */
class MenuController {
  menu() {
    return menu()
  }
}
{
  const proto = MenuController.prototype
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'menu')!
  Get('menu')(proto, 'menu', descriptor)
  SetMetadata(ANY_CALLER_METADATA, true)(proto, 'menu', descriptor)
  Controller()(MenuController)
}

/** The core every module is made from, given to all of them. */
const coreModule = (core: Core): DynamicModule => {
  class CoreModule {}
  return { module: CoreModule, global: true, providers: [{ provide: CORE, useValue: core }], exports: [CORE] }
}

/** The host a call is addressed to, without its port: localhost, 127.0.0.1, ::1, or an address. */
export function hostOf(header: string | undefined): string | undefined {
  if (!header) return undefined
  const host = header.startsWith('[') ? header.slice(1, header.indexOf(']')) : header.split(':')[0]!
  return host.toLowerCase()
}

const refuse = (response: Response, status: number, problem: string) => response.status(status).json({ ok: false, problems: [problem] })

/** The application, ready to listen. `quiet` keeps Nest's own log and the line for each call out, for the tests. */
export async function createApp(core: Core, doors: Doors, { quiet = false }: { readonly quiet?: boolean } = {}): Promise<INestApplication> {
  class AppModule {}
  Module({
    imports: [coreModule(core), WorldsModule, ReferencesModule, RoundsModule, VersionsModule, LibraryModule, ElementsModule, PlansModule, StillsModule, PicturesModule, StatusModule],
    controllers: [MenuController],
  })(AppModule)

  const app = await NestFactory.create(AppModule, { bodyParser: false, logger: quiet ? false : (['log', 'warn', 'error'] satisfies LogLevel[]) })
  const http = app.getHttpAdapter().getInstance() as express.Express
  http.disable('x-powered-by')

  // Only calls addressed to the server's own names are answered: a page that points its own name at this Mac (DNS
  // rebinding) gets nothing.
  app.use((request: Request, response: Response, next: NextFunction) => {
    const host = hostOf(request.headers.host)
    if (!host || !doors.hosts.includes(host)) return refuse(response, STATUS.wrongHost, `This server does not answer calls addressed to ${host ?? 'no host'}.`)
    next()
  })

  // The lab's drawing page, for the still renderer to open: its built files, and nothing else.
  app.use('/draw', drawPage(core.stills.folder))

  // Browsers may call only from the lab's own pages. The caller's header is not one a page can send without asking
  // first, so a page from anywhere else cannot call at all.
  app.enableCors({ origin: [...doors.origins], methods: ['GET', 'POST'], allowedHeaders: ['content-type', CALLER_HEADER], maxAge: 600 })

  // Every body is read as JSON, whatever it says it is.
  const json = express.json({ limit: BODY_MOST, type: () => true })
  app.use((request: Request, response: Response, next: NextFunction) => {
    json(request, response, (error?: { type?: string; message?: string }) => {
      if (!error) return next()
      if (error.type === 'entity.too.large') return refuse(response, STATUS.tooLarge, `The call is larger than the server takes: at most ${Math.floor(BODY_MOST / 1024 / 1024)} MB.`)
      return refuse(response, STATUS.badArgs, `The call's body is not JSON the server can read: ${error.message ?? 'it could not be parsed'}.`)
    })
  })

  // One line for each call: what was called, by whom, how it went and how long it took. Never what it carried.
  if (!quiet) app.use((request: Request & Record<symbol, unknown>, response: Response, next: NextFunction) => {
    const start = performance.now()
    response.on('finish', () => {
      const label = (request[CALL] as { label?: string } | undefined)?.label
      if (label === HEALTH_CHECK && response.statusCode === 200) return
      console.log(`${request.method} ${request.path} ${response.statusCode} ${Math.round(performance.now() - start)} ms${label ? ` ${JSON.stringify(label)}` : ''}`)
    })
    next()
  })

  app.useGlobalGuards(new CallerGuard())
  app.useGlobalInterceptors(new ZodSerializerInterceptor(app.get(Reflector)))
  app.useGlobalFilters(new AnswersFilter())
  return app
}
