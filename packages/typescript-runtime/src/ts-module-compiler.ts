import { API, ScriptTarget } from 'typescript/sync';
import { instantiateWasm, WasmTransport } from 'typescript/wasm';

export class TsModuleCompiler {
	private constructor(private readonly api: API) {}

	static async create(compilerModule: WebAssembly.Module) {
		const instance = await instantiateWasm(compilerModule);
		const transport = new WasmTransport({
			instance,
			cwd: '/',
			useCaseSensitiveFileNames: true
		});
		return new TsModuleCompiler(new API({ transport }));
	}

	compile(code: string): string {
		return this.api.transpileModule(code, {
			compilerOptions: {
				target: ScriptTarget.ES2022,
				strict: true,
				strictBindCallApply: true,
				strictFunctionTypes: true
			}
		}).outputText;
	}
}
