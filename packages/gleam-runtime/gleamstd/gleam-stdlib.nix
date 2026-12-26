{ pkgs-unstable, pkgs }:

pkgs.stdenv.mkDerivation {
  name = "gleam-stdlib";
  src = ./.;

  nativeBuildInputs = [
    pkgs-unstable.gleam
    pkgs.nodejs_24
    pkgs.cacert
  ];

  # Gleam's HTTP client has no built-in CA roots; without this, `gleam deps
  # download` fails in the sandbox with an opaque "builder error".
  SSL_CERT_FILE = "${pkgs.cacert}/etc/ssl/certs/ca-certificates.crt";

  outputHashMode = "recursive";
  outputHashAlgo = "sha256";
  outputHash = "sha256-EBbbx/DWNouLPKBlzGhDrE6tR8bXKhVXz+nf5FEaKCk=";

  buildPhase = ''
    set -euo pipefail
    export HOME=$(pwd)
    gleam deps download
    gleam build
    gleam run
  '';

  installPhase = ''
    set -euo pipefail
    mkdir -p $out
    cp -r dist/* $out/
  '';
}
