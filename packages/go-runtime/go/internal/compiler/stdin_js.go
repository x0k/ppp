//go:build js && wasm

package compiler

import (
	"io"
	"sync"
	"syscall/js"
)

var (
	stdinReader            io.Reader
	installStdinBridgeOnce sync.Once
	pendingLineEnd         bool
	skipNextEmpty          bool
)

// setStdin makes stdin the input of fd 0 (os.Stdin) for interpreted programs.
// On js/wasm, syscall reads are implemented by calling globalThis.fs, which
// wasm_exec.js stubs out with ENOSYS. Install a bridge once and update the
// current reader for each compiler instance.
func setStdin(stdin io.Reader) {
	stdinReader = stdin
	installStdinBridgeOnce.Do(installStdinBridge)
}

// prepareStdin prepares the bridge for a new program run. Line input mode
// appends an empty EOF chunk after every line; if the previous run stopped
// right after reading a line, skip that leftover chunk on the next run.
func prepareStdin() {
	if pendingLineEnd {
		skipNextEmpty = true
	}
	pendingLineEnd = false
}

func readStdin(buf []byte) (int, error) {
	for {
		n, err := stdinReader.Read(buf)
		if n == 0 && skipNextEmpty {
			skipNextEmpty = false
			continue
		}
		if n > 0 {
			skipNextEmpty = false
			pendingLineEnd = buf[n-1] == '\n'
		} else {
			pendingLineEnd = false
		}
		return n, err
	}
}

func installStdinBridge() {
	fs := js.Global().Get("fs")
	originalRead := fs.Get("read")
	fs.Set("read", js.FuncOf(func(this js.Value, args []js.Value) any {
		if len(args) < 6 {
			return nil
		}
		if args[0].Int() != 0 {
			callArgs := make([]any, len(args))
			for i := range args {
				callArgs[i] = args[i]
			}
			return originalRead.Invoke(callArgs...)
		}
		buffer := args[1]
		offset := args[2].Int()
		length := args[3].Int()
		callback := args[5]
		if length <= 0 {
			callback.Invoke(js.Null(), 0)
			return nil
		}
		buf := make([]byte, length)
		n, err := readStdin(buf)
		if n > 0 {
			dst := buffer
			if offset != 0 || length != buffer.Get("length").Int() {
				dst = buffer.Call("subarray", offset, offset+n)
			}
			js.CopyBytesToJS(dst, buf[:n])
		}
		if n == 0 && err != nil && err != io.EOF {
			jsErr := js.Global().Get("Error").New(err.Error())
			jsErr.Set("code", "EIO")
			callback.Invoke(jsErr)
			return nil
		}
		callback.Invoke(js.Null(), n)
		return nil
	}))
}
