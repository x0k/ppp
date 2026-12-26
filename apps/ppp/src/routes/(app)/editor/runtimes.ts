import type { EmptyOptions } from 'libs/compiler';
import { makeRemoteCompilerFactory, type RemoteCompilerFactory } from 'libs/compiler/actor';

import { Language } from '#lib/language.ts';
import PhpWorker from '#lib/runtime/php/worker.ts?worker';
import TsWorker from '#lib/runtime/ts/worker.ts?worker';
import PythonWorker from '#lib/runtime/python/worker.ts?worker';
import JsWorker from '#lib/runtime/js/worker.ts?worker';
import GoWorker from '#lib/runtime/go/worker.ts?worker';
import RustWorker from '#lib/runtime/rust/worker.ts?worker';
import GleamWorker from '#lib/runtime/gleam/worker.ts?worker';
import JavaWorker from '#lib/runtime/java/worker.ts?worker';
import RubyWorker from '#lib/runtime/ruby/worker.ts?worker';
import DotnetWorker from '#lib/runtime/dotnet/worker.ts?worker';
import ZigWorker from '#lib/runtime/zig/worker.ts?worker';
import CppWorker from '#lib/runtime/cpp/worker.ts?worker';
import LuaWorker from '#lib/runtime/lua/worker.ts?worker';

import phpProgram from './_program.php?raw';
import tsProgram from './_program.ts?raw';
import pythonProgram from './_program.py?raw';
import jsProgram from './_program.js?raw';
import goProgram from './_program.go?raw';
import rustProgram from './_program.rs?raw';
import gleamProgram from './_program.gleam?raw';
import javaProgram from './_program.java?raw';
import csProgram from './_program.cs?raw';
import rubyProgram from './_program.rb?raw';
import zigProgram from './_program.zig?raw';
import cppProgram from './_program.cpp?raw';
import luaProgram from './_program.lua?raw';

interface Runtime {
	initialValue: string;
	compilerOptions?: EmptyOptions;
	compilerFactory: RemoteCompilerFactory<EmptyOptions>;
}

export const RUNTIMES: Record<Language, Runtime> = {
	[Language.JavaScript]: {
		initialValue: jsProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(JsWorker)
	},
	[Language.TypeScript]: {
		initialValue: tsProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(TsWorker)
	},
	[Language.Python]: {
		initialValue: pythonProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(PythonWorker)
	},
	[Language.PHP]: {
		initialValue: phpProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(PhpWorker)
	},
	[Language.Go]: {
		initialValue: goProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(GoWorker)
	},
	[Language.Rust]: {
		initialValue: rustProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(RustWorker)
	},
	[Language.Gleam]: {
		initialValue: gleamProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(GleamWorker)
	},
	[Language.CSharp]: {
		initialValue: csProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(DotnetWorker)
	},
	[Language.Java]: {
		initialValue: javaProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(JavaWorker)
	},
	[Language.Ruby]: {
		initialValue: rubyProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(RubyWorker)
	},
	[Language.Zig]: {
		initialValue: zigProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(ZigWorker)
	},
	[Language.Cpp]: {
		initialValue: cppProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(CppWorker)
	},
	[Language.Lua]: {
		initialValue: luaProgram,
		compilerOptions: {},
		compilerFactory: makeRemoteCompilerFactory<EmptyOptions>(LuaWorker)
	}
};
