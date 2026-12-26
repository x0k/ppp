import { expect, test } from '@playwright/test';

import { collectPageErrors } from './helpers';

const csharpCode = `using System;
using System.Diagnostics;
using System.Reflection;
using Microsoft.Extensions.Primitives;

public class Program
{
  public static unsafe void Main()
  {
    int value = 7;
    int* pointer = &value;
    Console.WriteLine(new StringValues("Hello, World! unsafe=" + *pointer));

    int max = int.MaxValue;
    try
    {
      int next = max + 1;
      Console.WriteLine("overflow=" + (next < 0 ? "wrapped" : "normal"));
    }
    catch (OverflowException)
    {
      Console.WriteLine("overflow=caught");
    }

    var attribute = typeof(Program).Assembly.GetCustomAttribute<DebuggableAttribute>();
    Console.WriteLine("debuggable=" + (attribute?.IsJITOptimizerDisabled.ToString() ?? "null"));

    string text = null;
    Console.WriteLine("nullable=" + (text ?? "null"));
  }
}
`;

const typescriptCode = `(Reflect as any).metadata = (key: string) => {
  (globalThis as any).hasMetadata =
    key === 'design:type' || key === 'design:paramtypes' || key === 'design:returntype';
  return () => {};
};

function decorate(_target: unknown, _key: string, descriptor: PropertyDescriptor) {
  const original = descriptor.value;
  descriptor.value = function (this: unknown, ...args: unknown[]) {
    return original.apply(this, args) + ' decorators';
  };
  return descriptor;
}

class Base {
  set value(v: number) {
    (globalThis as any).fieldSetter = v;
  }
}

class Derived extends Base {
  value = 42;
}

new Derived();
console.log('setter=' + ((globalThis as any).fieldSetter ?? 'none'));

class Greeter {
  @decorate
  greet() {
    return 'Hello';
  }
}

console.log(new Greeter().greet(), 'metadata=' + Boolean((globalThis as any).hasMetadata));
`;

const javascriptCode = `console.log(this === globalThis ? 'classic-script' : 'module-code');`;

const pythonCode = `import sys
print(f"optimize={sys.flags.optimize} debug={__debug__} dev={sys.flags.dev_mode}")`;

const phpCode = `<?php
echo ini_get('memory_limit') . ' display=' . (ini_get('display_errors') ? 'on' : 'off') . ' report=' . (error_reporting() === 0 ? 'off' : 'on') . PHP_EOL;`;

const rubyCode = `puts "encoding=#{Encoding.default_external} verbose=#{$VERBOSE}"
`;

const zigCode = `const std = @import("std");
const builtin = @import("builtin");

const mode_name = if (builtin.mode == .debug)
    "Debug"
else if (builtin.mode == .safe)
    "ReleaseSafe"
else if (builtin.mode == .fast)
    "ReleaseFast"
else
    "ReleaseSmall";

const message = if (builtin.strip_debug_info)
    "mode=" ++ mode_name ++ " strip=true\\n"
else
    "mode=" ++ mode_name ++ " strip=false\\n";

pub fn main(init: std.process.Init) !void {
    try std.Io.File.stdout().writeStreamingAll(init.io, message);
}
`;

const javaCode = `class Program {
  public static void main(String[] args) {
    boolean enabled = false;
    assert enabled = true;
    System.out.println("assertions=" + enabled);
  }
}
`;

const gleamCode = `import gleam/io

pub fn main() {
  let unused = 1
  io.println("Hello, World!")
}
`;

const cppCode = `#include <iostream>

int main() {
#ifdef __OPTIMIZE__
  const char* optimization = "on";
#else
  const char* optimization = "off";
#endif
  std::cout << "std=" << __cplusplus << " opt=" << optimization << std::endl;
  return 0;
}
`;

const luaCode = `if io then print("io=present") else print("io=missing") end
if math then print("math=present") else print("math=missing") end`;

const rustCode = `fn main() {
    let leaked = Box::leak(Box::new(42u8));
    println!("leaked {}", leaked);
}
`;

const goCode = `package main

func main() {
	buf := make([]byte, 4<<20)
	sum := 0
	for i := 0; i < 1000000; i++ {
		sum += i
	}
	println("allocated", len(buf), "sum", sum)
}
`;

test('saves JavaScript source type compiler option from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-javascript', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('javascript'));
		},
		{ code: javascriptCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('JavaScript');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('module-code', {
		timeout: 60_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const sourceType = page.locator('select[name=root_sourceType]');
	await expect(sourceType.locator('option:checked')).toHaveText('module');
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-javascript')))
		.toBe(JSON.stringify({ sourceType: 'module' }));

	await sourceType.selectOption({ label: 'script' });
	expect(
		await page.evaluate(() => localStorage.getItem('editor-compiler-options-javascript'))
	).toBe(JSON.stringify({ sourceType: 'module' }));
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-javascript')))
		.toBe(JSON.stringify({ sourceType: 'script' }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('classic-script', {
		timeout: 60_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Python compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-python', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('python'));
		},
		{ code: pythonCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Python');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('optimize=0 debug=True dev=False', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const optimization = page.locator('select[name=root_optimization]');
	const devMode = page.locator('input[name=root_devMode]');
	await expect(optimization.locator('option:checked')).toHaveText('none');
	await expect(devMode).not.toBeChecked();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-python')))
		.toBe(JSON.stringify({ optimization: 'none', devMode: false }));

	await optimization.selectOption({ label: 'O' });
	await devMode.check();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-python'))).toBe(
		JSON.stringify({ optimization: 'none', devMode: false })
	);
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-python')))
		.toBe(JSON.stringify({ optimization: 'O', devMode: true }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('optimize=1 debug=False dev=True', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors.filter((error) => !error.includes('DeprecationWarning'))).toEqual([]);
});

test('saves PHP compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-php', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('php'));
		},
		{ code: phpCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('PHP');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('256M display=on report=on', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const memoryLimit = page.locator('select[name=root_memoryLimit]');
	const displayErrors = page.locator('input[name=root_displayErrors]');
	const reportErrors = page.locator('input[name=root_reportErrors]');
	await expect(memoryLimit.locator('option:checked')).toHaveText('256M');
	await expect(displayErrors).toBeChecked();
	await expect(reportErrors).toBeChecked();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-php')))
		.toBe(JSON.stringify({ memoryLimit: '256M', displayErrors: true, reportErrors: true }));

	await memoryLimit.selectOption({ label: '512M' });
	await displayErrors.uncheck();
	await reportErrors.uncheck();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-php'))).toBe(
		JSON.stringify({ memoryLimit: '256M', displayErrors: true, reportErrors: true })
	);
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-php')))
		.toBe(JSON.stringify({ memoryLimit: '512M', displayErrors: false, reportErrors: false }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('512M display=off report=off', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Go compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-go', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('go'));
		},
		{ code: goCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Go');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('allocated 4194304 sum 499999500000', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const budget = page.locator('input[name=root_budget]');
	const maxMemoryMb = page.locator('input[name=root_maxMemoryMb]');
	await expect(budget).toHaveValue('0');
	await expect(maxMemoryMb).toHaveValue('0');
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-go')))
		.toBe(JSON.stringify({ budget: 0, maxMemoryMb: 0 }));

	await maxMemoryMb.fill('1');
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-go'))).toBe(
		JSON.stringify({ budget: 0, maxMemoryMb: 0 })
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(maxMemoryMb).toHaveValue('0');
	await maxMemoryMb.fill('1');
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-go')))
		.toBe(JSON.stringify({ budget: 0, maxMemoryMb: 1 }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText(/memory quota/i, {
		timeout: 60_000
	});

	await page.getByRole('tab', { name: /settings/i }).click();
	await maxMemoryMb.fill('0');
	await budget.fill('100000');
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-go')))
		.toBe(JSON.stringify({ budget: 100000, maxMemoryMb: 0 }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText(/execution budget exhausted/i, {
		timeout: 60_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('[ERROR]', { timeout: 10_000 });
});

test('saves Rust Miri compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-rust', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('rust'));
		},
		{ code: rustCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Rust');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('leaked 42', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const ignoreLeaks = page.locator('input[name=root_ignoreLeaks]');
	const permissiveProvenance = page.locator('input[name=root_permissiveProvenance]');
	const alignmentCheck = page.locator('input[name=root_alignmentCheck]');
	const dataRaceDetector = page.locator('input[name=root_dataRaceDetector]');
	const stackedBorrows = page.locator('input[name=root_stackedBorrows]');
	const validation = page.locator('input[name=root_validation]');
	await expect(ignoreLeaks).toBeChecked();
	await expect(permissiveProvenance).toBeChecked();
	await expect(alignmentCheck).not.toBeChecked();
	await expect(dataRaceDetector).not.toBeChecked();
	await expect(stackedBorrows).not.toBeChecked();
	await expect(validation).not.toBeChecked();
	const defaults = {
		ignoreLeaks: true,
		permissiveProvenance: true,
		alignmentCheck: false,
		dataRaceDetector: false,
		stackedBorrows: false,
		validation: false
	};
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-rust')))
		.toBe(JSON.stringify(defaults));

	await ignoreLeaks.uncheck();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-rust'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(ignoreLeaks).toBeChecked();
	await ignoreLeaks.uncheck();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-rust')))
		.toBe(JSON.stringify({ ...defaults, ignoreLeaks: false }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText(/leaked memory/i, {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('[ERROR]', { timeout: 10_000 });
});

test('saves Gleam compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-gleam', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('gleam'));
		},
		{ code: gleamCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Gleam');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText(/never used/i);
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const warnings = page.locator('input[name=root_warnings]');
	const debugPanics = page.locator('input[name=root_debugPanics]');
	await expect(warnings).toBeChecked();
	await expect(debugPanics).not.toBeChecked();
	const defaults = { warnings: true, debugPanics: false };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-gleam')))
		.toBe(JSON.stringify(defaults));

	await warnings.uncheck();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-gleam'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(warnings).toBeChecked();
	await warnings.uncheck();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-gleam')))
		.toBe(JSON.stringify({ ...defaults, warnings: false }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World!', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText(/never used/i);
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Java compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-java', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('java'));
		},
		{ code: javaCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Java');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('assertions=false', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const enableAssertions = page.locator('input[name=root_enableAssertions]');
	const enableSystemAssertions = page.locator('input[name=root_enableSystemAssertions]');
	const intMode = page.locator('input[name=root_intMode]');
	await expect(enableAssertions).not.toBeChecked();
	await expect(enableSystemAssertions).not.toBeChecked();
	await expect(intMode).not.toBeChecked();
	const defaults = { enableAssertions: false, enableSystemAssertions: false, intMode: false };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-java')))
		.toBe(JSON.stringify(defaults));

	await enableAssertions.check();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-java'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(enableAssertions).not.toBeChecked();
	await enableAssertions.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-java')))
		.toBe(JSON.stringify({ ...defaults, enableAssertions: true }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('assertions=true', {
		timeout: 120_000
	});

	await page.getByRole('tab', { name: /settings/i }).click();
	await enableAssertions.uncheck();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-java')))
		.toBe(JSON.stringify(defaults));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('assertions=false', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Ruby compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-ruby', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('ruby'));
		},
		{ code: rubyCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Ruby');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('encoding=UTF-8 verbose=false', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const encoding = page.locator('select[name=root_encoding]');
	const warnings = page.locator('input[name=root_warnings]');
	await expect(encoding.locator('option:checked')).toHaveText('UTF-8');
	await expect(warnings).not.toBeChecked();
	const defaults = { encoding: 'UTF-8', warnings: false };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-ruby')))
		.toBe(JSON.stringify(defaults));

	await encoding.selectOption({ label: 'ASCII-8BIT' });
	await warnings.check();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-ruby'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(encoding.locator('option:checked')).toHaveText('UTF-8');
	await expect(warnings).not.toBeChecked();
	await encoding.selectOption({ label: 'ASCII-8BIT' });
	await warnings.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-ruby')))
		.toBe(JSON.stringify({ encoding: 'ASCII-8BIT', warnings: true }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('encoding=ASCII-8BIT verbose=true', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Zig compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-zig', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('zig'));
		},
		{ code: zigCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Zig');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('mode=Debug strip=false', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const optimization = page.locator('select[name=root_optimization]');
	const strip = page.locator('input[name=root_strip]');
	await expect(optimization.locator('option:checked')).toHaveText('Debug');
	await expect(strip).not.toBeChecked();
	const defaults = { optimization: 'Debug', strip: false };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-zig')))
		.toBe(JSON.stringify(defaults));

	await optimization.selectOption({ label: 'ReleaseFast' });
	await strip.check();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-zig'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(optimization.locator('option:checked')).toHaveText('Debug');
	await expect(strip).not.toBeChecked();
	await optimization.selectOption({ label: 'ReleaseFast' });
	await strip.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-zig')))
		.toBe(JSON.stringify({ optimization: 'ReleaseFast', strip: true }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('mode=ReleaseFast strip=true', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves C++ compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-cpp', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('cpp'));
		},
		{ code: cppCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('C++');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('std=202002 opt=off', {
		timeout: 120_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const standard = page.locator('select[name=root_standard]');
	const optimization = page.locator('select[name=root_optimization]');
	await expect(standard.locator('option:checked')).toHaveText('C++20');
	await expect(optimization.locator('option:checked')).toHaveText('O0');
	const defaults = { standard: 'c++20', optimization: 'O0' };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-cpp')))
		.toBe(JSON.stringify(defaults));

	await standard.selectOption({ label: 'C++23' });
	await optimization.selectOption({ label: 'O2' });
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-cpp'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(standard.locator('option:checked')).toHaveText('C++20');
	await expect(optimization.locator('option:checked')).toHaveText('O0');
	await standard.selectOption({ label: 'C++23' });
	await optimization.selectOption({ label: 'O2' });
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-cpp')))
		.toBe(JSON.stringify({ standard: 'c++23', optimization: 'O2' }));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('std=202302 opt=on', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves Lua compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-lua', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('lua'));
		},
		{ code: luaCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('Lua');

	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('io=present', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('math=present');
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const openStandardLibs = page.locator('input[name=root_openStandardLibs]');
	const enableProxy = page.locator('input[name=root_enableProxy]');
	const traceAllocations = page.locator('input[name=root_traceAllocations]');
	const functionTimeout = page.locator('input[name=root_functionTimeout]');
	await expect(openStandardLibs).toBeChecked();
	await expect(enableProxy).toBeChecked();
	await expect(traceAllocations).not.toBeChecked();
	await expect(functionTimeout).toHaveValue('0');
	const defaults = {
		openStandardLibs: true,
		enableProxy: true,
		traceAllocations: false,
		functionTimeout: 0
	};
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-lua')))
		.toBe(JSON.stringify(defaults));

	await openStandardLibs.uncheck();
	await enableProxy.uncheck();
	await traceAllocations.check();
	await functionTimeout.fill('500');
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-lua'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(openStandardLibs).toBeChecked();
	await expect(enableProxy).toBeChecked();
	await expect(traceAllocations).not.toBeChecked();
	await expect(functionTimeout).toHaveValue('0');
	await openStandardLibs.uncheck();
	await enableProxy.uncheck();
	await traceAllocations.check();
	await functionTimeout.fill('500');
	await page.getByRole('button', { name: /^save$/i }).click();
	const saved = {
		openStandardLibs: false,
		enableProxy: false,
		traceAllocations: true,
		functionTimeout: 500
	};
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-lua')))
		.toBe(JSON.stringify(saved));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('io=missing', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('math=missing');
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});

test('saves C# compiler options from settings', async ({ page }) => {
	test.setTimeout(300_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-csharp', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('csharp'));
		},
		{ code: csharpCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('CSharp');

	// The default minimal assembly set does not include Microsoft.Extensions,
	// and unsafe code is disabled by default.
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Compilation failed', {
		timeout: 60_000
	});
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const libs = page.locator('select[name=root_libs]');
	const optimization = page.locator('select[name=root_optimization]');
	const allowUnsafe = page.locator('input[name=root_allowUnsafe]');
	const checkOverflow = page.locator('input[name=root_checkOverflow]');
	const nullable = page.locator('select[name=root_nullable]');
	const warningsAsErrors = page.locator('input[name=root_warningsAsErrors]');
	await expect(libs.locator('option:checked')).toHaveText('minimal');
	await expect(optimization.locator('option:checked')).toHaveText('debug');
	await expect(allowUnsafe).not.toBeChecked();
	await expect(checkOverflow).not.toBeChecked();
	await expect(nullable.locator('option:checked')).toHaveText('disable');
	await expect(warningsAsErrors).not.toBeChecked();
	const defaults = {
		libs: 'minimal',
		optimization: 'debug',
		allowUnsafe: false,
		checkOverflow: false,
		nullable: 'disable',
		warningsAsErrors: false
	};
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-csharp')))
		.toBe(JSON.stringify(defaults));

	await libs.selectOption({ label: 'all' });
	await allowUnsafe.check();
	expect(await page.evaluate(() => localStorage.getItem('editor-compiler-options-csharp'))).toBe(
		JSON.stringify(defaults)
	);
	await page.getByRole('button', { name: /^reset$/i }).click();
	await expect(libs.locator('option:checked')).toHaveText('minimal');
	await expect(allowUnsafe).not.toBeChecked();

	await libs.selectOption({ label: 'all' });
	await allowUnsafe.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	const allLibs = { ...defaults, libs: 'all', allowUnsafe: true };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-csharp')))
		.toBe(JSON.stringify(allLibs));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello, World! unsafe=7', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('overflow=wrapped');
	await expect(page.locator('.xterm-rows')).toContainText('debuggable=True');
	await expect(page.locator('.xterm-rows')).toContainText('nullable=null');
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');

	await page.getByRole('tab', { name: /settings/i }).click();
	await optimization.selectOption({ label: 'release' });
	await checkOverflow.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	const release = { ...allLibs, optimization: 'release', checkOverflow: true };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-csharp')))
		.toBe(JSON.stringify(release));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('overflow=caught', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('debuggable=False');
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);

	await page.getByRole('tab', { name: /settings/i }).click();
	await nullable.selectOption({ label: 'enable' });
	await warningsAsErrors.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	const nullableErrors = { ...release, nullable: 'enable', warningsAsErrors: true };
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-csharp')))
		.toBe(JSON.stringify(nullableErrors));

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('CS8600', { timeout: 120_000 });
	await expect(page.locator('.xterm-rows')).toContainText('Compilation failed');
});

test('saves TypeScript compiler options from settings', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectPageErrors(page);
	await page.addInitScript(
		({ code }) => {
			sessionStorage.setItem('editor-content-typescript', JSON.stringify(code));
			localStorage.setItem('editor-lang', JSON.stringify('typescript'));
		},
		{ code: typescriptCode }
	);
	await page.goto('/editor');
	await expect(page.locator('.monaco-editor')).toBeVisible();
	await expect(page.locator('details.dropdown summary')).toContainText('TypeScript');

	// Legacy decorators fail when experimental decorators are disabled.
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('[ERROR]', { timeout: 60_000 });
	errors.length = 0;

	await page.getByRole('tab', { name: /settings/i }).click();
	const target = page.locator('select[name=root_target]');
	const experimentalDecorators = page.locator('input[name=root_experimentalDecorators]');
	const emitDecoratorMetadata = page.locator('input[name=root_emitDecoratorMetadata]');
	await expect(target.locator('option:checked')).toHaveText('ES2022');
	await expect(experimentalDecorators).not.toBeChecked();
	await expect(emitDecoratorMetadata).not.toBeChecked();
	const defaults = {
		target: 'ES2022',
		experimentalDecorators: false,
		emitDecoratorMetadata: false
	};
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-typescript')))
		.toBe(JSON.stringify(defaults));

	await target.selectOption({ label: 'ES2015' });
	await experimentalDecorators.check();
	expect(
		await page.evaluate(() => localStorage.getItem('editor-compiler-options-typescript'))
	).toBe(JSON.stringify(defaults));
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-typescript')))
		.toBe(
			JSON.stringify({
				target: 'ES2015',
				experimentalDecorators: true,
				emitDecoratorMetadata: false
			})
		);

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('Hello decorators', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).toContainText('setter=42');
	await expect(page.locator('.xterm-rows')).toContainText('metadata=false');

	await page.getByRole('tab', { name: /settings/i }).click();
	await emitDecoratorMetadata.check();
	await page.getByRole('button', { name: /^save$/i }).click();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem('editor-compiler-options-typescript')))
		.toBe(
			JSON.stringify({
				target: 'ES2015',
				experimentalDecorators: true,
				emitDecoratorMetadata: true
			})
		);

	await page.getByRole('tab', { name: /output/i }).click();
	await page.getByRole('button', { name: /Run/i }).click();
	await expect(page.locator('.xterm-rows')).toContainText('metadata=true', {
		timeout: 120_000
	});
	await expect(page.locator('.xterm-rows')).not.toContainText('[ERROR]');
	expect(errors).toEqual([]);
});
