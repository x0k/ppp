export function createGoTestHarnessCode(packageName: string): string {
	return `package ${packageName}

import (
\t_pppjson "encoding/json"
\t_pppreflect "reflect"
\t_pppstrings "strings"
)

func _ppp_execute(function any, argumentsJSON string) string {
\tfn := _pppreflect.ValueOf(function)
\tif fn.Kind() != _pppreflect.Func {
\t\tpanic("Target is not a function")
\t}
\tvar parsed any
\tdecoder := _pppjson.NewDecoder(_pppstrings.NewReader(argumentsJSON))
\tdecoder.UseNumber()
\tif err := decoder.Decode(&parsed); err != nil {
\t\tpanic(err)
\t}
\targuments, ok := parsed.([]any)
\tif !ok {
\t\tpanic("Expected JSON arguments to be an array")
\t}
\tfnType := fn.Type()
\tif fnType.IsVariadic() {
\t\tpanic("Variadic functions are not supported")
\t}
\tif len(arguments) != fnType.NumIn() {
\t\tpanic("Unexpected number of arguments")
\t}
\tcallArguments := make([]_pppreflect.Value, len(arguments))
\tfor index, argument := range arguments {
\t\tencoded, err := _pppjson.Marshal(argument)
\t\tif err != nil {
\t\t\tpanic(err)
\t\t}
\t\ttarget := _pppreflect.New(fnType.In(index))
\t\tif err := _pppjson.Unmarshal(encoded, target.Interface()); err != nil {
\t\t\tpanic(err)
\t\t}
\t\tcallArguments[index] = target.Elem()
\t}
\tresults := fn.Call(callArguments)
\tif len(results) != 1 {
\t\tpanic("Expected exactly one return value")
\t}
\tencoded, err := _pppjson.Marshal(results[0].Interface())
\tif err != nil {
\t\tpanic(err)
\t}
\treturn string(encoded)
}
`;
}

export function createGoTestHarnessCall(functionName: string, args: unknown[]): string {
	return `_ppp_execute(${functionName}, ${JSON.stringify(JSON.stringify(args))})`;
}
