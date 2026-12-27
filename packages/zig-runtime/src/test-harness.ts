export const ZIG_TEST_HARNESS_CODE = String.raw`
const _ppp_test_harness = struct {
    const _std = @import("std");

    const Value = union(enum) {
        null,
        boolean: bool,
        integer: i64,
        float: f64,
        string: []const u8,
        array: []const Value,
        object: []const Entry,
    };

    const Entry = struct {
        key: []const u8,
        value: Value,
    };

    fn fail(comptime message: []const u8) noreturn {
        @panic(message);
    }

    fn normalizeEquals(left: []const u8, right: []const u8) bool {
        var left_index: usize = 0;
        var right_index: usize = 0;
        while (true) {
            while (left_index < left.len and !_std.ascii.isAlphanumeric(left[left_index])) {
                left_index += 1;
            }
            while (right_index < right.len and !_std.ascii.isAlphanumeric(right[right_index])) {
                right_index += 1;
            }
            if (left_index >= left.len or right_index >= right.len) {
                return left_index >= left.len and right_index >= right.len;
            }
            if (_std.ascii.toLower(left[left_index]) != _std.ascii.toLower(right[right_index])) {
                return false;
            }
            left_index += 1;
            right_index += 1;
        }
    }

    fn convert(comptime T: type, allocator: _std.mem.Allocator, value: Value) T {
        switch (@typeInfo(T)) {
            .void => {
                switch (value) {
                    .null => return,
                    else => fail("Expected null argument"),
                }
            },
            .bool => {
                switch (value) {
                    .boolean => |boolean| return boolean,
                    else => fail("Expected boolean argument"),
                }
            },
            .int => {
                const number = switch (value) {
                    .integer => |integer| integer,
                    else => fail("Expected integer argument"),
                };
                return _std.math.cast(T, number) orelse fail("Integer argument out of range");
            },
            .float => {
                const number: f64 = switch (value) {
                    .integer => |integer| @floatFromInt(integer),
                    .float => |float| float,
                    else => fail("Expected number argument"),
                };
                return @floatCast(number);
            },
            .@"enum" => |enum_info| {
                switch (value) {
                    .string => |text| {
                        inline for (enum_info.field_names) |field_name| {
                            if (normalizeEquals(text, field_name)) {
                                return @field(T, field_name);
                            }
                        }
                        fail("Invalid enum variant argument");
                    },
                    .integer => |number| {
                        return _std.enums.fromInt(T, number) orelse fail("Invalid enum discriminant");
                    },
                    else => fail("Expected enum string or integer argument"),
                }
            },
            .optional => |optional_info| {
                switch (value) {
                    .null => return null,
                    else => return convert(optional_info.child, allocator, value),
                }
            },
            .pointer => |pointer_info| {
                if (pointer_info.size == .slice) {
                    if (pointer_info.child == u8) {
                        switch (value) {
                            .string => |text| {
                                if (pointer_info.attrs.@"const") {
                                    return text;
                                }
                                return allocator.dupe(u8, text) catch fail("Out of memory");
                            },
                            else => {},
                        }
                    }
                    switch (value) {
                        .array => |items| {
                            const result = allocator.alloc(pointer_info.child, items.len) catch fail("Out of memory");
                            for (items, 0..) |item, index| {
                                result[index] = convert(pointer_info.child, allocator, item);
                            }
                            return result;
                        },
                        else => fail("Expected array argument"),
                    }
                }
                @compileError("Unsupported pointer test argument type: " ++ @typeName(T));
            },
            .array => |array_info| {
                switch (value) {
                    .array => |items| {
                        if (items.len != array_info.len) {
                            fail("Unexpected array argument length");
                        }
                        var result: T = undefined;
                        inline for (0..array_info.len) |index| {
                            result[index] = convert(array_info.child, allocator, items[index]);
                        }
                        return result;
                    },
                    else => fail("Expected array argument"),
                }
            },
            .@"struct" => |struct_info| {
                if (struct_info.is_tuple) {
                    switch (value) {
                        .array => |items| {
                            if (items.len != struct_info.field_types.len) {
                                fail("Unexpected tuple argument length");
                            }
                            var result: T = undefined;
                            inline for (struct_info.field_names, struct_info.field_types, 0..) |field_name, field_type, index| {
                                @field(result, field_name) = convert(field_type, allocator, items[index]);
                            }
                            return result;
                        },
                        else => fail("Expected array argument"),
                    }
                }
                switch (value) {
                    .object => |entries| {
                        var result: T = undefined;
                        inline for (struct_info.field_names, struct_info.field_types) |field_name, field_type| {
                            var found = false;
                            for (entries) |entry| {
                                if (_std.mem.eql(u8, entry.key, field_name)) {
                                    @field(result, field_name) = convert(field_type, allocator, entry.value);
                                    found = true;
                                    break;
                                }
                            }
                            if (!found) {
                                fail("Missing object field argument");
                            }
                        }
                        return result;
                    },
                    else => fail("Expected object argument"),
                }
            },
            else => @compileError("Unsupported test argument type: " ++ @typeName(T)),
        }
    }

    fn stringifyResult(comptime T: type, allocator: _std.mem.Allocator, value: T) ![]u8 {
        if (T == void) {
            return allocator.dupe(u8, "null");
        } else {
            return _std.json.Stringify.valueAlloc(allocator, value, .{});
        }
    }

    fn execute(comptime target: anytype, allocator: _std.mem.Allocator, arguments: []const Value) @typeInfo(@TypeOf(target)).@"fn".return_type.? {
        const T = @TypeOf(target);
        const info = @typeInfo(T).@"fn";
        if (info.param_types.len != arguments.len) {
            fail("Unexpected number of arguments");
        }
        const Args = _std.meta.ArgsTuple(T);
        var tuple: Args = undefined;
        inline for (info.param_types, 0..) |param_type, index| {
            const P = param_type orelse @compileError("Cannot test function with generic parameters");
            tuple[index] = convert(P, allocator, arguments[index]);
        }
        return @call(.auto, target, tuple);
    }

    fn writeFailure(io: _std.Io, output_path: []const u8, message: []const u8) void {
        _std.Io.Dir.writeFile(_std.Io.Dir.cwd(), io, .{
            .sub_path = output_path,
            .data = message,
        }) catch {};
    }

    fn run(comptime target: anytype, arguments: []const Value, output_path: []const u8) void {
        var arena = _std.heap.ArenaAllocator.init(_std.heap.page_allocator);
        defer arena.deinit();
        const allocator = arena.allocator();
        const io = _std.Io.Threaded.global_single_threaded.io();
        const Return = @typeInfo(@TypeOf(target)).@"fn".return_type orelse @compileError("Test function must have a return type");
        const result = execute(target, allocator, arguments);
        const output = stringifyResult(Return, allocator, result) catch |err| {
            writeFailure(io, output_path, @errorName(err));
            return;
        };
        _std.Io.Dir.writeFile(_std.Io.Dir.cwd(), io, .{
            .sub_path = output_path,
            .data = output,
        }) catch |err| {
            writeFailure(io, output_path, @errorName(err));
        };
    }
};
`;

function zigStringLiteral(value: string): string {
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
					result += `\\x${codePoint.toString(16).padStart(2, '0')}`;
				} else if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
					result += '\ufffd';
				} else {
					result += character;
				}
		}
	}
	return `${result}"`;
}

function zigFloatLiteral(value: number): string {
	if (!Number.isFinite(value)) {
		throw new Error(`Cannot pass non-finite number ${value} to Zig test function`);
	}
	const text = String(value).replace('e+', 'e');
	return /[.eE]/.test(text) ? text : `${text}.0`;
}

function zigValue(value: unknown): string {
	if (value === null || value === undefined) {
		return '.null';
	}
	switch (typeof value) {
		case 'boolean':
			return `.{ .boolean = ${value ? 'true' : 'false'} }`;
		case 'number':
			if (Number.isSafeInteger(value)) {
				return `.{ .integer = ${value === 0 ? '0' : String(value)} }`;
			}
			return `.{ .float = ${zigFloatLiteral(value)} }`;
		case 'bigint':
			if (value >= -9223372036854775808n && value <= 9223372036854775807n) {
				return `.{ .integer = ${value.toString()} }`;
			}
			throw new Error(`BigInt argument ${value} is out of range for Zig i64`);
		case 'string':
			return `.{ .string = ${zigStringLiteral(value)} }`;
		case 'object': {
			if (Array.isArray(value)) {
				return `.{ .array = &[_]_ppp_test_harness.Value{ ${value.map(zigValue).join(', ')} } }`;
			}
			const prototype = Object.getPrototypeOf(value);
			if (prototype !== Object.prototype && prototype !== null) {
				throw new Error('Unsupported Zig test argument object');
			}
			const entries = Object.entries(value)
				.map(([key, item]) => `.{ .key = ${zigStringLiteral(key)}, .value = ${zigValue(item)} }`)
				.join(', ');
			return `.{ .object = &[_]_ppp_test_harness.Entry{ ${entries} } }`;
		}
		default:
			throw new Error(`Unsupported Zig test argument type: ${typeof value}`);
	}
}

export function createZigTestHarness(
	source: string,
	functionName: string,
	args: unknown[],
	outputPath: string
): string {
	const argumentValues = args.map(zigValue).join(', ');
	return `${source}

${ZIG_TEST_HARNESS_CODE}

export fn _start() void {
    _ppp_test_harness.run(
        ${functionName},
        &[_]_ppp_test_harness.Value{ ${argumentValues} },
        ${zigStringLiteral(outputPath)}
    );
}
`;
}
