package compiler

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"go/types"
	"path"
	"strconv"
	"strings"

	"github.com/traefik/yaegi/v2/stdtypes"
)

// importUsePrefix returns declarations that reference imports whose local name
// differs from the last element of the import path.
//
// A Yaegi v2 session re-emits all imports of previous inputs in every
// subsequent input. go/types reports unused aliased imports as
// `"path" imported as name and not used`; Yaegi only suppresses the
// unaliased `"path" imported and not used` message, so evaluating a snippet
// that does not itself use such an import would fail. Referencing the imports
// in a dummy function (for the declarations step of Session.Eval) and a
// blank variable (for its statements step) keeps them used.
func importUsePrefix(src string) (string, error) {
	file, err := parser.ParseFile(
		token.NewFileSet(),
		"source",
		src,
		parser.ImportsOnly,
	)
	if err != nil {
		return "", err
	}
	if len(file.Imports) == 0 {
		return "", nil
	}
	var universe *stdtypes.Universe
	var uses []string
	for _, spec := range file.Imports {
		importPath, err := strconv.Unquote(spec.Path.Value)
		if err != nil {
			return "", err
		}
		name := ""
		if spec.Name != nil {
			name = spec.Name.Name
		} else {
			if universe == nil {
				if universe, err = stdtypes.Load(); err != nil {
					return "", err
				}
			}
			pkg, err := universe.Import(importPath)
			if err != nil {
				// Let the session report imports it cannot resolve.
				continue
			}
			name = pkg.Name()
		}
		if name == "_" || name == "." || name == path.Base(importPath) {
			continue
		}
		if universe == nil {
			if universe, err = stdtypes.Load(); err != nil {
				return "", err
			}
		}
		if use, ok := importUse(universe, name, importPath); ok {
			uses = append(uses, use)
		}
	}
	if len(uses) == 0 {
		return "", nil
	}
	var b strings.Builder
	for i, use := range uses {
		fmt.Fprintf(&b, "func _yaegi_import_use_%d() { %s }\n%s\n", i, use, use)
	}
	return b.String(), nil
}

// importUse returns a declaration that references the imported package using
// name. The declaration is valid both at package scope and inside a function.
func importUse(universe *stdtypes.Universe, name, importPath string) (string, bool) {
	pkg, err := universe.Import(importPath)
	if err != nil {
		return "", false
	}
	for _, symbol := range pkg.Scope().Names() {
		if !ast.IsExported(symbol) {
			continue
		}
		switch obj := pkg.Scope().Lookup(symbol).(type) {
		case *types.TypeName:
			if isGenericTypeName(obj) {
				continue
			}
			// Use an expression rather than "var _ pkg.Type": a top-level
			// statement declaration without an initializer is removed when
			// Session.Eval hoists top-level variables.
			return fmt.Sprintf("var _ = (*%s.%s)(nil)", name, symbol), true
		case *types.Func:
			if sig, ok := obj.Type().(*types.Signature); ok &&
				sig.TypeParams().Len() > 0 {
				continue
			}
			return fmt.Sprintf("var _ = %s.%s", name, symbol), true
		case *types.Const, *types.Var:
			return fmt.Sprintf("var _ = %s.%s", name, symbol), true
		}
	}
	// Packages that only export generic declarations need an instantiation.
	if format, ok := genericImportUses[importPath]; ok {
		return fmt.Sprintf(format, name), true
	}
	return "", false
}

func isGenericTypeName(obj *types.TypeName) bool {
	if alias, ok := obj.Type().(*types.Alias); ok {
		if alias.TypeParams().Len() > 0 {
			return true
		}
	}
	named, ok := types.Unalias(obj.Type()).(*types.Named)
	return ok && named.TypeParams().Len() > 0
}

var genericImportUses = map[string]string{
	"slices":        "var _ = %s.Clone[[]int, int]",
	"maps":          "var _ = %s.Clone[map[int]int, int, int]",
	"iter":          "var _ = %s.Pull[int]",
	"unique":        "var _ = %s.Make[int]",
	"weak":          "var _ = %s.Make[int]",
	"crypto/hkdf":   "var _ = %s.Extract[interface { Write(p []byte) (int, error); Sum(b []byte) []byte; Reset(); Size() int; BlockSize() int }]",
	"crypto/pbkdf2": "var _ = %s.Key[interface { Write(p []byte) (int, error); Sum(b []byte) []byte; Reset(); Size() int; BlockSize() int }]",
}
