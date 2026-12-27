export const RUST_TEST_HARNESS_CODE = String.raw`
#[allow(dead_code)]
mod ppp_test_harness {
    #[derive(Debug, Clone, Copy)]
    pub enum Value {
        Null,
        Bool(bool),
        Int(i64),
        Float(f64),
        Str(&'static str),
        Array(&'static [Value]),
        Object(&'static [(&'static str, Value)]),
    }

    pub fn fail(message: &str) -> ! {
        panic!("Test harness error: {}", message);
    }

    pub fn normalize_name(value: &str) -> String {
        let mut result = String::new();
        for character in value.chars() {
            if character.is_alphanumeric() {
                for lower in character.to_lowercase() {
                    result.push(lower);
                }
            }
        }
        result
    }

    pub fn encode_string(value: &str) -> String {
        let mut result = String::from("\"");
        for character in value.chars() {
            match character {
                '"' => result.push_str("\\\""),
                '\\' => result.push_str("\\\\"),
                '\u{8}' => result.push_str("\\b"),
                '\u{c}' => result.push_str("\\f"),
                '\n' => result.push_str("\\n"),
                '\r' => result.push_str("\\r"),
                '\t' => result.push_str("\\t"),
                character if (character as u32) < 0x20 => {
                    use std::fmt::Write as _;
                    let _ = write!(result, "\\u{:04x}", character as u32);
                }
                character => result.push(character),
            }
        }
        result.push('"');
        result
    }

    pub trait Encode {
        fn encode(&self) -> String;
    }

    impl Encode for () {
        fn encode(&self) -> String {
            String::from("null")
        }
    }

    impl Encode for bool {
        fn encode(&self) -> String {
            if *self {
                String::from("true")
            } else {
                String::from("false")
            }
        }
    }

    impl Encode for str {
        fn encode(&self) -> String {
            encode_string(self)
        }
    }

    impl Encode for String {
        fn encode(&self) -> String {
            encode_string(self.as_str())
        }
    }

    impl<T: Encode + ?Sized> Encode for &T {
        fn encode(&self) -> String {
            (**self).encode()
        }
    }

    macro_rules! impl_encode_integer {
        ($($ty:ty),*) => {
            $(impl Encode for $ty {
                fn encode(&self) -> String {
                    self.to_string()
                }
            })*
        };
    }

    impl_encode_integer!(i8, i16, i32, i64, isize, u8, u16, u32, u64, usize);

    impl Encode for f64 {
        fn encode(&self) -> String {
            if !self.is_finite() {
                fail("Non-finite numeric result");
            }
            let mut text = format!("{}", self);
            if !text.contains('.') && !text.contains('e') && !text.contains('E') {
                text.push_str(".0");
            }
            text
        }
    }

    impl Encode for f32 {
        fn encode(&self) -> String {
            Encode::encode(&(*self as f64))
        }
    }

    impl<T: Encode> Encode for [T] {
        fn encode(&self) -> String {
            let mut result = String::from("[");
            for (index, item) in self.iter().enumerate() {
                if index > 0 {
                    result.push(',');
                }
                result.push_str(&item.encode());
            }
            result.push(']');
            result
        }
    }

    impl<T: Encode> Encode for Vec<T> {
        fn encode(&self) -> String {
            self.as_slice().encode()
        }
    }

    impl<T: Encode> Encode for Option<T> {
        fn encode(&self) -> String {
            match *self {
                Some(ref value) => value.encode(),
                None => String::from("null"),
            }
        }
    }

    impl<T: Encode> Encode for std::collections::HashMap<String, T> {
        fn encode(&self) -> String {
            let mut result = String::from("{");
            for (index, (key, value)) in self.iter().enumerate() {
                if index > 0 {
                    result.push(',');
                }
                result.push_str(&encode_string(key));
                result.push(':');
                result.push_str(&value.encode());
            }
            result.push('}');
            result
        }
    }

    impl<T: Encode> Encode for std::collections::BTreeMap<String, T> {
        fn encode(&self) -> String {
            let mut result = String::from("{");
            for (index, (key, value)) in self.iter().enumerate() {
                if index > 0 {
                    result.push(',');
                }
                result.push_str(&encode_string(key));
                result.push(':');
                result.push_str(&value.encode());
            }
            result.push('}');
            result
        }
    }

    pub trait FromValue: Sized {
        fn from_value(value: &Value) -> Self;
    }

    impl FromValue for bool {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Bool(result) => result,
                _ => fail("Expected boolean argument"),
            }
        }
    }

    impl FromValue for char {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Str(text) => {
                    let mut characters = text.chars();
                    let result = match characters.next() {
                        Some(character) => character,
                        None => fail("Expected single character argument"),
                    };
                    if characters.next().is_some() {
                        fail("Expected single character argument");
                    }
                    result
                }
                _ => fail("Expected string argument"),
            }
        }
    }

    impl FromValue for String {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Str(text) => String::from(text),
                _ => fail("Expected string argument"),
            }
        }
    }

    impl FromValue for () {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Null => (),
                _ => fail("Expected null argument"),
            }
        }
    }

    macro_rules! impl_from_integer {
        ($($ty:ty),*) => {
            $(impl FromValue for $ty {
                fn from_value(value: &Value) -> Self {
                    match *value {
                        Value::Int(number) => {
                            match <$ty as std::convert::TryFrom<i64>>::try_from(number) {
                                Ok(result) => result,
                                Err(_) => fail("Integer argument out of range"),
                            }
                        }
                        _ => fail("Expected integer argument"),
                    }
                }
            })*
        };
    }

    impl_from_integer!(i8, i16, i32, i64, isize, u8, u16, u32, u64, usize);

    impl FromValue for f64 {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Int(number) => number as f64,
                Value::Float(number) => number,
                _ => fail("Expected number argument"),
            }
        }
    }

    impl FromValue for f32 {
        fn from_value(value: &Value) -> Self {
            <f64 as FromValue>::from_value(value) as f32
        }
    }

    impl<T: FromValue> FromValue for Vec<T> {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Array(items) => items.iter().map(T::from_value).collect(),
                _ => fail("Expected array argument"),
            }
        }
    }

    impl<T: FromValue> FromValue for Option<T> {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Null => None,
                _ => Some(T::from_value(value)),
            }
        }
    }

    impl<T: FromValue> FromValue for std::collections::HashMap<String, T> {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Object(entries) => {
                    let mut result = std::collections::HashMap::new();
                    for (key, item) in entries.iter() {
                        result.insert(String::from(*key), T::from_value(item));
                    }
                    result
                }
                _ => fail("Expected object argument"),
            }
        }
    }

    impl<T: FromValue> FromValue for std::collections::BTreeMap<String, T> {
        fn from_value(value: &Value) -> Self {
            match *value {
                Value::Object(entries) => {
                    let mut result = std::collections::BTreeMap::new();
                    for (key, item) in entries.iter() {
                        result.insert(String::from(*key), T::from_value(item));
                    }
                    result
                }
                _ => fail("Expected object argument"),
            }
        }
    }

    pub trait TestFn {
        fn invoke(&self, arguments: &[Value]) -> String;
    }

    macro_rules! impl_test_fn {
        ($($name:ident),*) => {
            impl<$($name: FromValue,)* O: Encode> TestFn for fn($($name),*) -> O {
                #[allow(unused_mut, unused_variables, unused_assignments)]
                fn invoke(&self, arguments: &[Value]) -> String {
                    let expected = 0usize $(+ { let _ = stringify!($name); 1usize })*;
                    if arguments.len() != expected {
                        fail("Unexpected number of arguments");
                    }
                    let mut index = 0usize;
                    let result = (*self)($({
                        let value = &arguments[index];
                        index += 1;
                        <$name as FromValue>::from_value(value)
                    }),*);
                    result.encode()
                }
            }
        };
    }

    impl_test_fn!();
    impl_test_fn!(A);
    impl_test_fn!(A, B);
    impl_test_fn!(A, B, C);
    impl_test_fn!(A, B, C, D);
    impl_test_fn!(A, B, C, D, E);
    impl_test_fn!(A, B, C, D, E, F);
    impl_test_fn!(A, B, C, D, E, F, G);
    impl_test_fn!(A, B, C, D, E, F, G, H);

    pub fn execute<F: TestFn>(function: F, arguments: &[Value]) -> String {
        function.invoke(arguments)
    }
}
`;

interface RustToken {
	kind: 'ident' | 'punct';
	value: string;
}

interface RustEnum {
	name: string;
	variants: string[];
}

function skipQuotedString(source: string, start: number): number {
	let index = start + 1;
	while (index < source.length) {
		const character = source[index++];
		if (character === '\\') {
			index++;
		} else if (character === '"') {
			return index;
		}
	}
	return source.length;
}

function rawStringEnd(source: string, start: number): number | null {
	let index = start;
	if (source[index] === 'b' || source[index] === 'c') {
		index++;
	}
	if (source[index] !== 'r') {
		return null;
	}
	index++;
	let hashes = 0;
	while (source[index] === '#') {
		hashes++;
		index++;
	}
	if (source[index] !== '"') {
		return null;
	}
	index++;
	const closing = `"${'#'.repeat(hashes)}`;
	const end = source.indexOf(closing, index);
	return end === -1 ? source.length : end + closing.length;
}

function charLiteralEnd(source: string, start: number): number | null {
	let index = start;
	if (source[index] === 'b' || source[index] === 'c') {
		index++;
	}
	if (source[index] !== "'") {
		return null;
	}
	if (source[index + 1] === '\\') {
		index += 2;
		while (index < source.length && source[index] !== "'") {
			index++;
		}
		return index < source.length ? index + 1 : source.length;
	}
	if (
		index + 2 < source.length &&
		source[index + 1] !== '\n' &&
		source[index + 1] !== '\r' &&
		source[index + 2] === "'"
	) {
		return index + 3;
	}
	return null;
}

function tokenizeRust(source: string): RustToken[] {
	const tokens: RustToken[] = [];
	let index = 0;
	while (index < source.length) {
		const character = source[index];
		if (character === '/' && source[index + 1] === '/') {
			index += 2;
			while (index < source.length && source[index] !== '\n') {
				index++;
			}
			continue;
		}
		if (character === '/' && source[index + 1] === '*') {
			let depth = 1;
			index += 2;
			while (index < source.length && depth > 0) {
				if (source[index] === '/' && source[index + 1] === '*') {
					depth++;
					index += 2;
				} else if (source[index] === '*' && source[index + 1] === '/') {
					depth--;
					index += 2;
				} else {
					index++;
				}
			}
			continue;
		}
		const rawEnd = rawStringEnd(source, index);
		if (rawEnd !== null) {
			index = rawEnd;
			continue;
		}
		if (character === '"') {
			index = skipQuotedString(source, index);
			continue;
		}
		const charEnd = charLiteralEnd(source, index);
		if (charEnd !== null) {
			index = charEnd;
			continue;
		}
		if (/[A-Za-z_]/.test(character)) {
			const start = index++;
			while (index < source.length && /[A-Za-z0-9_]/.test(source[index])) {
				index++;
			}
			tokens.push({ kind: 'ident', value: source.slice(start, index) });
			continue;
		}
		if (/\s/.test(character)) {
			index++;
			continue;
		}
		tokens.push({ kind: 'punct', value: character });
		index++;
	}
	return tokens;
}

function matchingBrace(tokens: RustToken[], openIndex: number): number {
	let depth = 0;
	for (let index = openIndex; index < tokens.length; index++) {
		const value = tokens[index].value;
		if (value === '{') {
			depth++;
		} else if (value === '}') {
			depth--;
			if (depth === 0) {
				return index;
			}
		}
	}
	return tokens.length;
}

function parseTopLevelEnums(source: string): RustEnum[] {
	const tokens = tokenizeRust(source);
	const enums: RustEnum[] = [];
	let depth = 0;
	for (let index = 0; index < tokens.length; index++) {
		const token = tokens[index];
		if (token.kind === 'punct') {
			if (token.value === '{') {
				depth++;
			} else if (token.value === '}') {
				depth = Math.max(0, depth - 1);
			}
			continue;
		}
		if (depth !== 0 || token.value !== 'enum') {
			continue;
		}
		const name = tokens[index + 1];
		const open = tokens[index + 2];
		if (name?.kind !== 'ident' || open?.value !== '{') {
			continue;
		}
		const close = matchingBrace(tokens, index + 2);
		const variants: string[] = [];
		let valid = true;
		let cursor = index + 3;
		while (cursor < close) {
			while (cursor < close && tokens[cursor].value === '#') {
				cursor++;
				if (tokens[cursor]?.value === '!') {
					cursor++;
				}
				if (tokens[cursor]?.value === '[') {
					let brackets = 1;
					cursor++;
					while (cursor < close && brackets > 0) {
						if (tokens[cursor].value === '[') {
							brackets++;
						} else if (tokens[cursor].value === ']') {
							brackets--;
						}
						cursor++;
					}
				}
			}
			if (tokens[cursor]?.value === ',') {
				cursor++;
				continue;
			}
			if (cursor >= close || tokens[cursor].kind !== 'ident') {
				valid = false;
				break;
			}
			const variant = tokens[cursor].value;
			cursor++;
			if (tokens[cursor]?.value === ',' || tokens[cursor]?.value === '}') {
				variants.push(variant);
				cursor++;
				continue;
			}
			valid = false;
			break;
		}
		if (valid && variants.length > 0) {
			enums.push({ name: name.value, variants });
		}
		index = close;
	}
	return enums;
}

function rustStringLiteral(value: string): string {
	let result = '"';
	for (const character of value) {
		const codePoint = character.codePointAt(0)!;
		switch (character) {
			case '\\':
				result += '\\\\';
				break;
			case '"':
				result += '\\"';
				break;
			case '\n':
				result += '\\n';
				break;
			case '\r':
				result += '\\r';
				break;
			case '\t':
				result += '\\t';
				break;
			default:
				if (codePoint < 0x20 || codePoint === 0x7f) {
					result += `\\u{${codePoint.toString(16)}}`;
				} else if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
					result += '\\u{fffd}';
				} else {
					result += character;
				}
		}
	}
	return `${result}"`;
}

function rustFloatLiteral(value: number): string {
	if (!Number.isFinite(value)) {
		throw new Error(`Cannot pass non-finite number ${value} to Rust test function`);
	}
	const text = String(value).replace('e+', 'e');
	return /[.eE]/.test(text) ? text : `${text}.0`;
}

function rustValue(value: unknown): string {
	if (value === null || value === undefined) {
		return 'ppp_test_harness::Value::Null';
	}
	switch (typeof value) {
		case 'boolean':
			return `ppp_test_harness::Value::Bool(${value ? 'true' : 'false'})`;
		case 'number':
			if (Number.isSafeInteger(value)) {
				return `ppp_test_harness::Value::Int(${value === 0 ? '0' : String(value)})`;
			}
			return `ppp_test_harness::Value::Float(${rustFloatLiteral(value)})`;
		case 'bigint':
			if (value >= -9223372036854775808n && value <= 9223372036854775807n) {
				return `ppp_test_harness::Value::Int(${value.toString()})`;
			}
			throw new Error(`BigInt argument ${value} is out of range for Rust i64`);
		case 'string':
			return `ppp_test_harness::Value::Str(${rustStringLiteral(value)})`;
		case 'object': {
			if (Array.isArray(value)) {
				return `ppp_test_harness::Value::Array(&[${value.map(rustValue).join(', ')}])`;
			}
			const prototype = Object.getPrototypeOf(value);
			if (prototype !== Object.prototype && prototype !== null) {
				throw new Error('Unsupported Rust test argument object');
			}
			const entries = Object.entries(value);
			return `ppp_test_harness::Value::Object(&[${entries
				.map(([key, item]) => `(${rustStringLiteral(key)}, ${rustValue(item)})`)
				.join(', ')}])`;
		}
		default:
			throw new Error(`Unsupported Rust test argument type: ${typeof value}`);
	}
}

function normalizeName(value: string): string {
	return value.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
}

function rustEnumImplementations(enums: RustEnum[]): string {
	return enums
		.map(({ name, variants }) => {
			const stringArms = variants
				.map(
					(variant) =>
						`            if normalized == ${rustStringLiteral(normalizeName(variant))} { return ${name}::${variant}; }`
				)
				.join('\n');
			const intArms = variants
				.map((variant, index) => `                    ${index} => ${name}::${variant},`)
				.join('\n');
			const encodeArms = variants
				.map(
					(variant) =>
						`            ${name}::${variant} => ppp_test_harness::encode_string(${rustStringLiteral(variant)}),`
				)
				.join('\n');
			return `impl ppp_test_harness::FromValue for ${name} {
    fn from_value(value: &ppp_test_harness::Value) -> Self {
        match *value {
            ppp_test_harness::Value::Str(text) => {
                let normalized = ppp_test_harness::normalize_name(text);
${stringArms}
                ppp_test_harness::fail("Invalid ${name} variant");
            }
            ppp_test_harness::Value::Int(number) => match number {
${intArms}
                _ => ppp_test_harness::fail("Invalid ${name} discriminant"),
            },
            _ => ppp_test_harness::fail("Expected ${name} string or integer"),
        }
    }
}

impl ppp_test_harness::Encode for ${name} {
    fn encode(&self) -> String {
        match *self {
${encodeArms}
        }
    }
}`;
		})
		.join('\n\n');
}

export function createRustTestHarness(
	source: string,
	functionName: string,
	args: unknown[],
	outputPath: string
): string {
	const enumImplementations = rustEnumImplementations(parseTopLevelEnums(source));
	const argumentValues = args.map(rustValue).join(', ');
	const parameterTypes = args.map(() => '_').join(', ');
	return `${source}

${enumImplementations ? `${enumImplementations}\n\n` : ''}${RUST_TEST_HARNESS_CODE}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let arguments: &[ppp_test_harness::Value] = &[${argumentValues}];
    let function: fn(${parameterTypes}) -> _ = ${functionName};
    let output_content = ppp_test_harness::execute(function, arguments);
    let mut output_file = std::fs::File::create(${rustStringLiteral(outputPath)})?;
    std::io::Write::write_all(&mut output_file, output_content.as_bytes())?;
    Ok(())
}
`;
}
