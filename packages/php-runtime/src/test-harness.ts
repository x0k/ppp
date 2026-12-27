export const PHP_TEST_HARNESS_CODE = `function _ppp_normalize_name(string $value): string
{
    return strtolower(preg_replace('/[^A-Za-z0-9]/', '', $value));
}

function _ppp_convert_enum(string $enumName, mixed $value): UnitEnum
{
    if ($value instanceof $enumName) {
        return $value;
    }
    $cases = $enumName::cases();
    if (is_string($value)) {
        $normalized = _ppp_normalize_name($value);
        foreach ($cases as $case) {
            if (_ppp_normalize_name($case->name) === $normalized) {
                return $case;
            }
            if (
                $case instanceof BackedEnum
                && is_string($case->value)
                && _ppp_normalize_name($case->value) === $normalized
            ) {
                return $case;
            }
        }
        throw new InvalidArgumentException(
            'Unknown ' . $enumName . ' value: ' . $value
        );
    }
    if (is_int($value) || is_float($value)) {
        foreach ($cases as $case) {
            if ($case instanceof BackedEnum && $case->value == $value) {
                return $case;
            }
        }
        if (is_int($value) && $value >= 0 && $value < count($cases)) {
            return $cases[$value];
        }
        throw new InvalidArgumentException(
            'Unknown ' . $enumName . ' value: ' . $value
        );
    }
    throw new InvalidArgumentException(
        'Cannot convert ' . get_debug_type($value) . ' to ' . $enumName
    );
}

function _ppp_convert_argument(mixed $value, ?ReflectionType $type): mixed
{
    if ($value === null) {
        return null;
    }
    if ($type instanceof ReflectionNamedType) {
        $name = $type->getName();
        if (enum_exists($name)) {
            return _ppp_convert_enum($name, $value);
        }
    }
    return $value;
}

function _ppp_normalize_result(mixed $value): mixed
{
    if ($value instanceof BackedEnum) {
        return $value->value;
    }
    if ($value instanceof UnitEnum) {
        return $value->name;
    }
    if (is_array($value)) {
        foreach ($value as $key => $item) {
            $value[$key] = _ppp_normalize_result($item);
        }
    }
    return $value;
}

function _ppp_execute(string $function_name, string $arguments_json): string
{
    $arguments = json_decode($arguments_json, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($arguments) || !array_is_list($arguments)) {
        throw new InvalidArgumentException('Expected JSON arguments to be an array');
    }
    if (!function_exists($function_name)) {
        throw new InvalidArgumentException('Function not found: ' . $function_name);
    }
    $function = new ReflectionFunction($function_name);
    $parameters = $function->getParameters();
    $converted = [];
    foreach ($arguments as $index => $value) {
        $type = isset($parameters[$index]) ? $parameters[$index]->getType() : null;
        $converted[] = _ppp_convert_argument($value, $type);
    }
    $result = $function->invokeArgs($converted);
    return json_encode(_ppp_normalize_result($result), JSON_THROW_ON_ERROR);
}
`;

function phpString(value: string): string {
	return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

export function createPhpTestHarnessCall(functionName: string, args: unknown[]): string {
	return `_ppp_execute(${phpString(functionName)}, ${phpString(JSON.stringify(args))})`;
}
