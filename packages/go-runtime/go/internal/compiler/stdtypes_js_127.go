//go:build js && wasm && go1.27 && !go1.28

package compiler

import (
	_ "embed"
	_ "unsafe"
)

// Yaegi v2 embeds standard library type data only for its desktop and server
// platforms. The compiler runs in a browser, so provide the js/wasm data for
// the Go release used to build the compiler.
//
// Generated in a yaegi v2.0.0 checkout with "js/wasm" added to
// internal/gorelease.Platforms and Go 1.27:
//
//	go run ./cmd/stdexport -out ./stdtypes
//
//go:embed stdtypes_go1_27_js_wasm.gz
var stdtypesJS []byte

//go:linkname stdtypesData github.com/traefik/yaegi/v2/stdtypes.data
var stdtypesData []byte

func init() {
	stdtypesData = stdtypesJS
}
