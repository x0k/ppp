//go:build !(js && wasm)

package compiler

import "io"

// setStdin is a no-op outside js/wasm, where os.Stdin already uses the host
// standard input.
func setStdin(io.Reader) {}

func prepareStdin() {}
