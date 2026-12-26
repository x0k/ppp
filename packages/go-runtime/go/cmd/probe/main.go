package main

import (
	"context"
	"fmt"

	"github.com/traefik/yaegi/v2/vm"
)

const src = `package foo
func Test() string {
	return "123"
}`

func main() {
	s, err := vm.NewSession(vm.Options{})
	if err != nil {
		panic(err)
	}

	if _, err := s.Eval(context.Background(), src); err != nil {
		panic(err)
	}

	res, err := s.Eval(context.Background(), "Test()")
	if err != nil {
		panic(err)
	}
	if len(res) != 1 {
		panic(fmt.Sprintf("expected 1 result, got %d", len(res)))
	}
	v, err := res[0].Interface()
	if err != nil {
		panic(err)
	}
	str, ok := v.(string)
	if !ok {
		panic("not a string")
	}
	fmt.Println(str)
}
