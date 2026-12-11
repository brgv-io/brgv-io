/* How a module of the menu becomes a Nest module (W-026, W-027). For each function of a menu file the server builds
   one route, from the menu itself: POST at the function's route, its arguments held to its own Zod schema through
   nestjs-zod's validation pipe, its answer held to its own answer schema through nestjs-zod's serializer, and its
   callers held by the "who's calling" guard. So a route, an argument or an answer cannot drift from the menu.

   The repository runs TypeScript on Node with no build step, and Node does not run decorators. Nest's decorators are
   plain functions, so they are called here as functions on the classes this builds. That is all `@Post()` does. */
import 'reflect-metadata'
import { Body, Controller, HttpCode, Inject, Module, Post, Req, Res, SetMetadata, type PipeTransform, type ArgumentMetadata } from '@nestjs/common'
import { ZodSerializerDto, ZodValidationPipe } from 'nestjs-zod'
import { routeOf, type AnswerOf, type Caller, type Fn, type Module as MenuModule } from '@brgv/api'
import { CORE, type Core } from './core.ts'
import { Refused } from './refusal.ts'

/** Who is calling, as the guard read it: the label as given (trimmed), and whether that is the owner or an agent. */
export interface Call {
  readonly label: string
  readonly caller: Caller
}

/** Where the guard leaves the function called and who is calling, on the request. */
export const FUNCTION = Symbol('function')
export const CALL = Symbol('call')
/** The metadata on each route's handler that names its function. */
export const FUNCTION_METADATA = 'brgv:function'

/** What a function's service method gives when it worked. A refusal is thrown, as a `Refused`. */
export type Worked<F extends Fn> = Extract<AnswerOf<F>, { ok: true }>

/** A service for one menu file: a method for each of its functions, named as the function is, taking the function's
 * arguments as its schema reads them and who is calling, and giving what it gives when it worked. The menu's types do
 * not carry the names as literals, so `menuModule` checks, when the server starts, that every function has one. */
export type Service = object

/** A function's arguments, held to its schema by nestjs-zod. A call with no body gives no arguments, as the menu's
 * own parseArgs reads it. A failure is turned into the menu's sentences by the answers filter. */
class ArgsPipe implements PipeTransform {
  readonly #zod: PipeTransform
  constructor(f: Fn) {
    this.#zod = new ZodValidationPipe(f.args)
  }
  transform(value: unknown, metadata: ArgumentMetadata) {
    return this.#zod.transform(value === undefined ? {} : value, metadata)
  }
}

interface Answering {
  status(code: number): unknown
}

/** The service, once it is known to have a method for every function of its menu file. */
function withEveryFunction(module: MenuModule, functions: readonly Fn[], service: Service): Service {
  const missing = functions.filter(f => typeof (service as Record<string, unknown>)[f.name] !== 'function').map(f => f.name)
  if (missing.length) throw new Error(`The ${module} module has no method for ${missing.join(', ')}: every function on the menu needs one.`)
  return service
}

const titled = (name: string) => name[0]!.toUpperCase() + name.slice(1)

/** The Nest module for one menu file: its controller, built from the functions, and its service, made from the
 * server's core. */
export function menuModule(module: MenuModule, functions: readonly Fn[], service: (core: Core) => Service) {
  const SERVICE = Symbol(`${module} service`)

  class MenuController {
    readonly service: Record<string, (args: unknown, call: Call) => Promise<unknown>>
    constructor(service: Record<string, (args: unknown, call: Call) => Promise<unknown>>) {
      this.service = service
    }
  }
  Object.defineProperty(MenuController, 'name', { value: `${titled(module)}Controller` })

  for (const f of functions) {
    const key = f.name
    async function answer(this: MenuController, args: unknown, request: Record<symbol, unknown>, response: Answering) {
      try {
        return await this.service[key]!(args, request[CALL] as Call)
      } catch (error) {
        if (!(error instanceof Refused)) throw error
        // A refusal is an answer like any other: it goes out through the serializer, held to the function's answer.
        response.status(error.status)
        return error.body
      }
    }
    Object.defineProperty(MenuController.prototype, key, { value: answer, writable: true, configurable: true })
    const proto = MenuController.prototype
    const descriptor = Object.getOwnPropertyDescriptor(proto, key)!
    Post(routeOf(f))(proto, key, descriptor)
    HttpCode(200)(proto, key, descriptor)
    SetMetadata(FUNCTION_METADATA, f)(proto, key, descriptor)
    ZodSerializerDto(f.answer)(proto, key, descriptor)
    Body(new ArgsPipe(f))(proto, key, 0)
    Req()(proto, key, 1)
    Res({ passthrough: true })(proto, key, 2)
  }
  Inject(SERVICE)(MenuController, undefined as never, 0)
  Controller()(MenuController)

  class MenuNestModule {}
  Object.defineProperty(MenuNestModule, 'name', { value: `${titled(module)}Module` })
  Module({
    controllers: [MenuController],
    providers: [{ provide: SERVICE, useFactory: (core: Core) => withEveryFunction(module, functions, service(core)), inject: [CORE] }],
  })(MenuNestModule)
  return MenuNestModule
}
