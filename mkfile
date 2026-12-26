#!/usr/bin/env bash

set -xe

d:
  pnpm run dev

c:
  pnpm run check $@

b:
  pnpm run build $@

p:
  pnpm run preview

fmt:
  pnpm run format

artifacts: */artifacts

libs/:
  pushd packages/libs
  b:
    pnpm run build
  t:
    pnpm run test
  popd

compiler/:
  pushd packages/compiler
  b:
    pnpm run build
  popd

testing/:
  pushd packages/testing
  b:
    pnpm run build
  popd

js/:
  pushd packages/javascript-runtime
  b:
    pnpm run build
  popd

ts/:
  pushd packages/typescript-runtime
  b:
    pnpm run build
  popd

php/:
  pushd packages/php-runtime
  b:
    pnpm run build
  popd

python/:
  pushd packages/python-runtime
  b:
    pnpm run build
  popd

go/:
  pushd packages/go-runtime
  b:
    pnpm run build
  popd

gleam/:
  pushd packages/gleam-runtime
  b:
    pnpm run build
  popd

dotnet/:
  pushd packages/dotnet-runtime
  b:
    pnpm run build
  popd

ruby/:
  pushd packages/ruby-runtime
  b:
    pnpm run build
  popd

zig/:
  pushd packages/zig-runtime
  b:
    pnpm run build
  popd

rust/:
  pushd packages/rust-runtime
  b:
    pnpm run build
  popd

java/:
  pushd packages/java-runtime
  b:
    pnpm run build
  c:
    pnpm run check
  popd

app/:
  pushd apps/ppp
  c:
    pnpm run check
  d:
    pnpm run dev
  b:
    pnpm run build
  p:
    pnpm run preview
  popd
