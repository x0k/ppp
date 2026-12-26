package compiler

import (
	"go/scanner"
	"go/token"
	"strings"
)

// stripPackageQualifier removes the package name qualifier from references
// such as solution.Payment. Yaegi v2 sessions evaluate all declarations in a
// single package and expose them unqualified, while users of the compiler
// address declarations by the package name of the source they prepared
// (for example, the test runner evaluates solution.Payment).
func stripPackageQualifier(code, pkg string) string {
	if pkg == "" {
		return code
	}
	fset := token.NewFileSet()
	file := fset.AddFile("", fset.Base(), len(code))
	type scannedToken struct {
		tok token.Token
		lit string
		off int
	}
	var tokens []scannedToken
	var scanErr bool
	var s scanner.Scanner
	s.Init(file, []byte(code), func(token.Position, string) {
		scanErr = true
	}, 0)
	for {
		pos, tok, lit := s.Scan()
		if tok == token.EOF {
			break
		}
		tokens = append(tokens, scannedToken{
			tok: tok,
			lit: lit,
			off: file.Offset(pos),
		})
	}
	if scanErr {
		return code
	}
	var out strings.Builder
	last := 0
	for i, item := range tokens {
		if item.tok != token.IDENT || item.lit != pkg {
			continue
		}
		if i+1 >= len(tokens) || tokens[i+1].tok != token.PERIOD {
			continue
		}
		if i > 0 && (tokens[i-1].tok == token.PERIOD || tokens[i-1].tok == token.PACKAGE) {
			continue
		}
		if item.off < last {
			continue
		}
		out.WriteString(code[last:item.off])
		// The scanner does not report literal text for punctuation, but
		// the period is always one byte.
		last = tokens[i+1].off + 1
	}
	if last == 0 {
		return code
	}
	out.WriteString(code[last:])
	return out.String()
}
