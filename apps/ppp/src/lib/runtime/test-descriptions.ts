import type { Component } from 'svelte';

import { Language } from '#lib/language.ts';

import JsDescription from './javascript/description.svelte';
import TsDescription from './typescript/description.svelte';
import PhpDescription from './php/description.svelte';
import PyDescription from './python/description.svelte';
import GoDescription from './go/description.svelte';
import RustDescription from './rust/description.svelte';
import GleamDescription from './gleam/description.svelte';
import DotnetDescription from './dotnet/test-description.svelte';
import JavaDescription from './java/test-description.svelte';
import RubyDescription from './ruby/description.svelte';
import ZigDescription from './zig/description.svelte';
import CppDescription from './cpp/description.svelte';
import LuaDescription from './lua/description.svelte';

export const DESCRIPTIONS: Record<Language, Component> = {
	[Language.JavaScript]: JsDescription,
	[Language.TypeScript]: TsDescription,
	[Language.PHP]: PhpDescription,
	[Language.Python]: PyDescription,
	[Language.Go]: GoDescription,
	[Language.Rust]: RustDescription,
	[Language.Gleam]: GleamDescription,
	[Language.CSharp]: DotnetDescription,
	[Language.Java]: JavaDescription,
	[Language.Ruby]: RubyDescription,
	[Language.Zig]: ZigDescription,
	[Language.Cpp]: CppDescription,
	[Language.Lua]: LuaDescription
};
