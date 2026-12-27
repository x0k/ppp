import type { UiSchemaRoot } from '@sjsf/form';
import * as v from 'valibot';

import { optionsSchema as cppOptionsSchema, type CppOptions } from 'cpp-runtime/options';
import { optionsSchema as csharpOptionsSchema, type DotnetOptions } from 'dotnet-runtime/options';
import { optionsSchema as gleamOptionsSchema, type GleamOptions } from 'gleam-runtime/options';
import { optionsSchema as goOptionsSchema, type GoOptions } from 'go-runtime/options';
import { optionsSchema as javaOptionsSchema, type JavaOptions } from 'java-runtime/options';
import { optionsSchema as jsOptionsSchema, type JsOptions } from 'javascript-runtime/options';
import { optionsSchema as luaOptionsSchema, type LuaOptions } from 'lua-runtime/options';
import { optionsSchema as phpOptionsSchema, type PhpOptions } from 'php-runtime/options';
import { optionsSchema as pythonOptionsSchema, type PythonOptions } from 'python-runtime/options';
import { optionsSchema as rubyOptionsSchema, type RubyOptions } from 'ruby-runtime/options';
import { optionsSchema as rustOptionsSchema, type RustOptions } from 'rust-runtime/options';
import { optionsSchema as tsOptionsSchema, type TsOptions } from 'typescript-runtime/options';
import { optionsSchema as zigOptionsSchema, type ZigOptions } from 'zig-runtime/options';

import { Language } from '#lib/language.ts';
import { m } from '#lib/paraglide/messages.js';
import type { SyncStorage } from '#lib/sync-storage.svelte.ts';

export type CompilerOptionsByLanguage = {
	[Language.JavaScript]: JsOptions;
	[Language.TypeScript]: TsOptions;
	[Language.Python]: PythonOptions;
	[Language.PHP]: PhpOptions;
	[Language.Go]: GoOptions;
	[Language.Rust]: RustOptions;
	[Language.Gleam]: GleamOptions;
	[Language.CSharp]: DotnetOptions;
	[Language.Java]: JavaOptions;
	[Language.Ruby]: RubyOptions;
	[Language.Zig]: ZigOptions;
	[Language.Cpp]: CppOptions;
	[Language.Lua]: LuaOptions;
};

export type CompilerOptions = CompilerOptionsByLanguage[Language];

export const COMPILER_OPTIONS: {
	[L in Language]: {
		schema: v.GenericSchema<unknown, CompilerOptionsByLanguage[L]>;
		uiSchema: () => UiSchemaRoot;
	};
} = {
	[Language.JavaScript]: {
		schema: jsOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			sourceType: {
				'ui:options': {
					title: m.js_source_type(),
					description: m.js_source_type_description(),
					enumNames: [m.js_source_type_module(), m.js_source_type_script()],
					clearable: false
				}
			}
		})
	},
	[Language.TypeScript]: {
		schema: tsOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			target: {
				'ui:options': {
					title: m.ts_target(),
					description: m.ts_target_description(),
					enumNames: [
						'ES2015',
						'ES2016',
						'ES2017',
						'ES2018',
						'ES2019',
						'ES2020',
						'ES2021',
						'ES2022',
						'ES2023',
						'ES2024',
						'ES2025',
						'ES2026',
						'ESNext'
					],
					clearable: false
				}
			},
			experimentalDecorators: {
				'ui:options': {
					title: m.experimental_decorators(),
					description: m.experimental_decorators_description()
				}
			},
			emitDecoratorMetadata: {
				'ui:options': {
					title: m.emit_decorator_metadata(),
					description: m.emit_decorator_metadata_description()
				}
			}
		})
	},
	[Language.Python]: {
		schema: pythonOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			optimization: {
				'ui:options': {
					title: m.python_optimization(),
					description: m.python_optimization_description(),
					enumNames: [
						m.python_optimization_none(),
						m.python_optimization_o(),
						m.python_optimization_oo()
					],
					clearable: false
				}
			},
			devMode: {
				'ui:options': {
					title: m.python_dev_mode(),
					description: m.python_dev_mode_description()
				}
			}
		})
	},
	[Language.PHP]: {
		schema: phpOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			memoryLimit: {
				'ui:options': {
					title: m.php_memory_limit(),
					description: m.php_memory_limit_description(),
					enumNames: [
						m.php_memory_limit_128m(),
						m.php_memory_limit_256m(),
						m.php_memory_limit_512m(),
						m.php_memory_limit_1g(),
						m.php_memory_limit_unlimited()
					],
					clearable: false
				}
			},
			displayErrors: {
				'ui:options': {
					title: m.php_display_errors(),
					description: m.php_display_errors_description()
				}
			},
			reportErrors: {
				'ui:options': {
					title: m.php_report_errors(),
					description: m.php_report_errors_description()
				}
			}
		})
	},
	[Language.Go]: {
		schema: goOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			budget: {
				'ui:options': {
					title: m.go_budget(),
					description: m.go_budget_description()
				}
			},
			maxMemoryMb: {
				'ui:options': {
					title: m.go_max_memory_mb(),
					description: m.go_max_memory_mb_description()
				}
			}
		})
	},
	[Language.Rust]: {
		schema: rustOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			ignoreLeaks: {
				'ui:options': {
					title: m.rust_ignore_leaks(),
					description: m.rust_ignore_leaks_description()
				}
			},
			permissiveProvenance: {
				'ui:options': {
					title: m.rust_permissive_provenance(),
					description: m.rust_permissive_provenance_description()
				}
			},
			alignmentCheck: {
				'ui:options': {
					title: m.rust_alignment_check(),
					description: m.rust_alignment_check_description()
				}
			},
			dataRaceDetector: {
				'ui:options': {
					title: m.rust_data_race_detector(),
					description: m.rust_data_race_detector_description()
				}
			},
			stackedBorrows: {
				'ui:options': {
					title: m.rust_stacked_borrows(),
					description: m.rust_stacked_borrows_description()
				}
			},
			validation: {
				'ui:options': {
					title: m.rust_validation(),
					description: m.rust_validation_description()
				}
			}
		})
	},
	[Language.Gleam]: {
		schema: gleamOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			warnings: {
				'ui:options': {
					title: m.gleam_warnings(),
					description: m.gleam_warnings_description()
				}
			},
			debugPanics: {
				'ui:options': {
					title: m.gleam_debug_panics(),
					description: m.gleam_debug_panics_description()
				}
			}
		})
	},
	[Language.CSharp]: {
		schema: csharpOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			libs: {
				'ui:options': {
					title: m.csharp_libs(),
					description: m.csharp_libs_description(),
					enumNames: [m.csharp_libs_minimal(), m.csharp_libs_all()],
					clearable: false
				}
			},
			optimization: {
				'ui:options': {
					title: m.csharp_optimization(),
					description: m.csharp_optimization_description(),
					enumNames: [m.csharp_optimization_debug(), m.csharp_optimization_release()],
					clearable: false
				}
			},
			allowUnsafe: {
				'ui:options': {
					title: m.csharp_allow_unsafe(),
					description: m.csharp_allow_unsafe_description()
				}
			},
			checkOverflow: {
				'ui:options': {
					title: m.csharp_check_overflow(),
					description: m.csharp_check_overflow_description()
				}
			},
			nullable: {
				'ui:options': {
					title: m.csharp_nullable(),
					description: m.csharp_nullable_description(),
					enumNames: [
						m.csharp_nullable_disable(),
						m.csharp_nullable_enable(),
						m.csharp_nullable_warnings(),
						m.csharp_nullable_annotations()
					],
					clearable: false
				}
			},
			warningsAsErrors: {
				'ui:options': {
					title: m.csharp_warnings_as_errors(),
					description: m.csharp_warnings_as_errors_description()
				}
			}
		})
	},
	[Language.Java]: {
		schema: javaOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			enableAssertions: {
				'ui:options': {
					title: m.java_enable_assertions(),
					description: m.java_enable_assertions_description()
				}
			},
			enableSystemAssertions: {
				'ui:options': {
					title: m.java_enable_system_assertions(),
					description: m.java_enable_system_assertions_description()
				}
			},
			intMode: {
				'ui:options': {
					title: m.java_int_mode(),
					description: m.java_int_mode_description()
				}
			}
		})
	},
	[Language.Ruby]: {
		schema: rubyOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			encoding: {
				'ui:options': {
					title: m.ruby_encoding(),
					description: m.ruby_encoding_description(),
					enumNames: [m.ruby_encoding_utf8(), m.ruby_encoding_ascii_8bit()],
					clearable: false
				}
			},
			warnings: {
				'ui:options': {
					title: m.ruby_warnings(),
					description: m.ruby_warnings_description()
				}
			}
		})
	},
	[Language.Zig]: {
		schema: zigOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			optimization: {
				'ui:options': {
					title: m.zig_optimization(),
					description: m.zig_optimization_description(),
					enumNames: [
						m.zig_optimization_debug(),
						m.zig_optimization_release_safe(),
						m.zig_optimization_release_fast(),
						m.zig_optimization_release_small()
					],
					clearable: false
				}
			},
			strip: {
				'ui:options': {
					title: m.zig_strip(),
					description: m.zig_strip_description()
				}
			}
		})
	},
	[Language.Cpp]: {
		schema: cppOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			standard: {
				'ui:options': {
					title: m.cpp_standard(),
					description: m.cpp_standard_description(),
					enumNames: [m.cpp_standard_cpp17(), m.cpp_standard_cpp20(), m.cpp_standard_cpp23()],
					clearable: false
				}
			},
			optimization: {
				'ui:options': {
					title: m.cpp_optimization(),
					description: m.cpp_optimization_description(),
					enumNames: [
						m.cpp_optimization_o0(),
						m.cpp_optimization_o1(),
						m.cpp_optimization_o2(),
						m.cpp_optimization_o3(),
						m.cpp_optimization_os(),
						m.cpp_optimization_oz()
					],
					clearable: false
				}
			}
		})
	},
	[Language.Lua]: {
		schema: luaOptionsSchema,
		uiSchema: (): UiSchemaRoot => ({
			openStandardLibs: {
				'ui:options': {
					title: m.lua_open_standard_libs(),
					description: m.lua_open_standard_libs_description()
				}
			},
			enableProxy: {
				'ui:options': {
					title: m.lua_enable_proxy(),
					description: m.lua_enable_proxy_description()
				}
			},
			traceAllocations: {
				'ui:options': {
					title: m.lua_trace_allocations(),
					description: m.lua_trace_allocations_description()
				}
			},
			functionTimeout: {
				'ui:options': {
					title: m.lua_function_timeout(),
					description: m.lua_function_timeout_description()
				}
			}
		})
	}
};

export function parseCompilerOptions<L extends Language>(
	language: L,
	value: unknown
): CompilerOptionsByLanguage[L] {
	return v.parse(COMPILER_OPTIONS[language].schema, value);
}

export function defaultCompilerOptions<L extends Language>(
	language: L
): CompilerOptionsByLanguage[L] {
	return parseCompilerOptions(language, {});
}

export function createCompilerOptionsStorage<L extends Language>(
	storage: Storage,
	key: string,
	language: L
): SyncStorage<CompilerOptionsByLanguage[L]> {
	return {
		load(): CompilerOptionsByLanguage[L] {
			const stored = storage.getItem(key);
			if (stored === null) {
				return defaultCompilerOptions(language);
			}
			try {
				return parseCompilerOptions(language, JSON.parse(stored));
			} catch {
				return defaultCompilerOptions(language);
			}
		},
		save(data: CompilerOptionsByLanguage[L]): void {
			storage.setItem(key, JSON.stringify(data));
		},
		clear(): void {
			storage.removeItem(key);
		}
	};
}
