export const PYTHON_TEST_HARNESS_CODE = `import enum as _ppp_enum
import inspect as _ppp_inspect
import json as _ppp_json

def _ppp_normalize_name(value):
    return "".join(character for character in str(value) if character.isalnum()).lower()

def _ppp_convert_argument(value, annotation):
    if isinstance(annotation, type) and issubclass(annotation, _ppp_enum.Enum):
        if isinstance(value, annotation):
            return value
        if isinstance(value, str):
            normalized = _ppp_normalize_name(value)
            for member in annotation:
                if (
                    _ppp_normalize_name(member.name) == normalized
                    or _ppp_normalize_name(member.value) == normalized
                ):
                    return member
            raise ValueError(
                "Unknown " + annotation.__name__ + " value: " + value
            )
        if isinstance(value, (int, float)):
            for member in annotation:
                if member.value == value:
                    return member
            if isinstance(value, int) and 0 <= value < len(annotation):
                return list(annotation)[value]
            raise ValueError(
                "Unknown " + annotation.__name__ + " value: " + str(value)
            )
        raise TypeError(
            "Cannot convert "
            + type(value).__name__
            + " to "
            + annotation.__name__
        )
    return value

def _ppp_json_default(value):
    if isinstance(value, _ppp_enum.Enum):
        return value.value
    if isinstance(value, (set, frozenset)):
        return list(value)
    if isinstance(value, bytes):
        return value.decode("utf-8")
    raise TypeError(
        "Object of type " + type(value).__name__ + " is not JSON serializable"
    )

def _ppp_execute(function_name, arguments_json):
    arguments = _ppp_json.loads(arguments_json)
    if not isinstance(arguments, list):
        raise ValueError("Expected JSON arguments to be an array")
    target = globals().get(function_name)
    if target is None:
        raise AttributeError("Function not found: " + function_name)
    if not callable(target):
        raise TypeError("Not callable: " + function_name)
    try:
        parameters = list(_ppp_inspect.signature(target).parameters.values())
    except (TypeError, ValueError):
        parameters = []
    try:
        annotations = _ppp_inspect.get_annotations(target, eval_str=True)
    except Exception:
        annotations = getattr(target, "__annotations__", {})
    converted = []
    for index, value in enumerate(arguments):
        if index < len(parameters):
            annotation = annotations.get(parameters[index].name)
        else:
            annotation = None
        converted.append(_ppp_convert_argument(value, annotation))
    return _ppp_json.dumps(
        target(*converted),
        default=_ppp_json_default,
        ensure_ascii=False
    )
`;

export function createPythonTestHarnessCall(functionName: string, args: unknown[]): string {
	return `_ppp_execute(${JSON.stringify(functionName)}, ${JSON.stringify(JSON.stringify(args))})`;
}
