package compiler

import (
	"context"
	"errors"
	"go/ast"
	"go/parser"
	"go/token"
	"io"
	"reflect"

	"github.com/traefik/yaegi/v2/vm"
)

var ErrProgramNotCompiled = errors.New("program not compiled")

var anyType = reflect.TypeOf((*any)(nil)).Elem()

// Source is a single file of a program to compile.
type Source struct {
	Filename string
	Code     string
}

type Compiler struct {
	session *vm.Session
}

func New(
	stdin io.Reader,
	stdout io.Writer,
	stderr io.Writer,
	budget int64,
	maxMemoryMb int64,
) (*Compiler, error) {
	// yaegi v2 does not expose a way to replace the standard input of the
	// interpreter yet. Keep the parameter to preserve the compiler API.
	_ = stdin
	session, err := vm.NewSession(vm.Options{
		Stdout:    stdout,
		Stderr:    stderr,
		PrintOut:  stdout,
		Cancel:    true,
		Budget:    budget,
		MaxMemory: maxMemoryMb << 20,
	})
	if err != nil {
		return nil, err
	}
	return &Compiler{
		session: session,
	}, nil
}

func (c *Compiler) Compile(ctx context.Context, sources []Source) (*Program, error) {
	src, err := mergeSources(sources)
	if err != nil {
		return nil, err
	}
	if _, err := c.session.Eval(ctx, src); err != nil {
		return nil, err
	}
	prefix, err := importUsePrefix(src)
	if err != nil {
		return nil, err
	}
	pkgName, hasMain := sourceInfo(src)
	return &Program{
		session:     c.session,
		packageName: pkgName,
		prefix:      prefix,
		compiled:    true,
		hasMain:     hasMain,
	}, nil
}

func (c *Compiler) Prepare(ctx context.Context, sources []Source) (*Program, error) {
	src, err := mergeSources(sources)
	if err != nil {
		return nil, err
	}
	if _, err := c.session.Eval(ctx, src); err != nil {
		return nil, err
	}
	prefix, err := importUsePrefix(src)
	if err != nil {
		return nil, err
	}
	pkgName, hasMain := sourceInfo(src)
	if hasMain {
		// Session.Eval does not run main automatically for a main package
		// like interp.Compile did.
		if _, err := c.session.Eval(ctx, prefix+"main()"); err != nil {
			return nil, err
		}
	}
	return &Program{
		session:     c.session,
		packageName: pkgName,
		prefix:      prefix,
	}, nil
}

// sourceInfo returns the package name of the merged source and whether it
// declares a main function. The source has already been accepted by the
// session, so parse errors are ignored.
func sourceInfo(src string) (pkgName string, hasMain bool) {
	file, err := parser.ParseFile(
		token.NewFileSet(),
		"",
		src,
		parser.SkipObjectResolution,
	)
	if err != nil {
		return "", false
	}
	if file.Name.Name != "main" {
		return file.Name.Name, false
	}
	for _, decl := range file.Decls {
		funcDecl, ok := decl.(*ast.FuncDecl)
		if ok && funcDecl.Recv == nil && funcDecl.Name.Name == "main" {
			return "main", true
		}
	}
	return "main", false
}

type Program struct {
	session     *vm.Session
	packageName string
	prefix      string
	compiled    bool
	hasMain     bool
}

func (p *Program) Exec(ctx context.Context) error {
	if !p.compiled {
		return ErrProgramNotCompiled
	}
	if !p.hasMain {
		return nil
	}
	_, err := p.session.Eval(ctx, p.prefix+"main()")
	return err
}

func (p *Program) Eval(ctx context.Context, code string) (reflect.Value, error) {
	code = stripPackageQualifier(code, p.packageName)
	results, err := p.session.Eval(ctx, p.prefix+code)
	if err != nil {
		return reflect.Value{}, err
	}
	if len(results) == 0 {
		return reflect.Zero(anyType), nil
	}
	value, err := results[0].Interface()
	if err != nil {
		return reflect.Value{}, err
	}
	if value == nil {
		return reflect.Zero(anyType), nil
	}
	return reflect.ValueOf(value), nil
}
