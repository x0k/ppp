//go:build wasm && js

package app_compiler

import (
	"context"
	"errors"
	"syscall/js"

	js_adapters "github.com/x0k/ppp/internal/adapters/js"
	"github.com/x0k/ppp/internal/compiler"
	js_compiler "github.com/x0k/ppp/internal/compiler/js"
	"github.com/x0k/vert"
)

func jsSources(v js.Value) ([]compiler.Source, error) {
	if !v.InstanceOf(js.Global().Get("Array")) {
		return nil, errors.New("Expected an array of files")
	}
	sources := make([]compiler.Source, v.Length())
	for i := range sources {
		item := v.Index(i)
		sources[i] = compiler.Source{
			Filename: item.Get("filename").String(),
			Code:     item.Get("content").String(),
		}
	}
	return sources, nil
}

func New(jsConfig js.Value) js_adapters.Result {
	var cfg CompilerConfig
	if err := vert.Assign(jsConfig, &cfg); err != nil {
		return js_adapters.Err(err)
	}

	if cfg.Logger.Console == nil || cfg.Logger.Console.IsNull() || cfg.Logger.Console.IsUndefined() {
		cfg.Logger.Console = &js_adapters.Console
	}

	// log := logger.New(
	// 	slog.New(
	// 		js_adapters.NewConsoleLoggerHandler(
	// 			slog.Level(cfg.Logger.Level),
	// 			*cfg.Logger.Console,
	// 		),
	// 	),
	// )

	root := js_adapters.ObjectConstructor.New()

	root.Set("createEvaluator", js_adapters.Async(func(args []js.Value) js_adapters.Promise {
		if len(args) < 2 {
			return js_adapters.ResolveErr(errors.New("Not enough arguments, expected 2"))
		}
		ctx, cancel := js_adapters.WithAbortSignal(context.Background(), args[0])
		defer cancel()

		compiler, err := compiler.New(
			js_adapters.NewReader(*cfg.Stdin.Read),
			js_adapters.NewWriter(*cfg.Stdout.Write),
			js_adapters.NewWriter(*cfg.Stderr.Write),
			cfg.Budget,
			cfg.MaxMemoryMb,
		)
		if err != nil {
			return js_adapters.ResolveErr(err)
		}
		sources, err := jsSources(args[1])
		if err != nil {
			return js_adapters.ResolveErr(err)
		}
		return js_adapters.Resolve(js_compiler.New(compiler).CreateEvaluator(ctx, sources))
	}))

	root.Set("createExecutor", js_adapters.Async(func(args []js.Value) js_adapters.Promise {
		if len(args) < 2 {
			return js_adapters.ResolveErr(errors.New("Not enough arguments, expected 2"))
		}
		ctx, cancel := js_adapters.WithAbortSignal(context.Background(), args[0])
		defer cancel()

		compiler, err := compiler.New(
			js_adapters.NewReader(*cfg.Stdin.Read),
			js_adapters.NewWriter(*cfg.Stdout.Write),
			js_adapters.NewWriter(*cfg.Stderr.Write),
			cfg.Budget,
			cfg.MaxMemoryMb,
		)
		if err != nil {
			return js_adapters.ResolveErr(err)
		}
		sources, err := jsSources(args[1])
		if err != nil {
			return js_adapters.ResolveErr(err)
		}
		return js_adapters.Resolve(js_compiler.New(compiler).CreateExecuter(ctx, sources))
	}))

	return js_adapters.Ok(root)
}
